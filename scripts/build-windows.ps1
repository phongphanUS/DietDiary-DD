$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
function Get-ArchiveHash([string]$FilePath) {
    $stream = [System.IO.File]::OpenRead($FilePath)
    $algorithm = [System.Security.Cryptography.SHA256]::Create()
    try { return ([System.BitConverter]::ToString($algorithm.ComputeHash($stream))).Replace('-', '').ToLowerInvariant() }
    finally { $stream.Dispose(); $algorithm.Dispose() }
}
Push-Location $projectRoot
try {
    $package = Get-Content package.json -Raw | ConvertFrom-Json
    $electronVersion = $package.devDependencies.electron
    if ($electronVersion -notmatch '^\d+\.\d+\.\d+$') { throw 'Pin an exact stable Electron version first.' }
    $installed = Get-Content node_modules/electron/package.json -Raw | ConvertFrom-Json
    if ($installed.version -ne $electronVersion) { throw 'Run npm.cmd ci before building Windows.' }
    $filename = "electron-v$electronVersion-win32-x64.zip"
    $checksums = Get-Content node_modules/electron/checksums.json -Raw | ConvertFrom-Json
    $expected = $checksums.$filename
    if ($expected -notmatch '^[a-f0-9]{64}$') { throw 'Official Electron package checksum missing.' }
    $toolsDirectory = Join-Path $projectRoot 'artifacts/windows-tools'
    New-Item -ItemType Directory -Force $toolsDirectory | Out-Null
    $archive = Join-Path $toolsDirectory $filename
    $valid = (Test-Path -LiteralPath $archive) -and ((Get-ArchiveHash $archive) -eq $expected)
    if (-not $valid) {
        # Resume only this versioned official artifact; a checksum mismatch never runs.
        & curl.exe -fL --retry 2 --connect-timeout 15 --max-time 600 --continue-at - --silent --show-error "https://github.com/electron/electron/releases/download/v$electronVersion/$filename" -o $archive
        if ($LASTEXITCODE -ne 0) { throw 'Electron download failed. Rerun to resume.' }
        if ((Get-ArchiveHash $archive) -ne $expected) { throw 'Electron SHA256 mismatch; remove only the invalid archive before retrying.' }
    }
    $electronDirectory = Join-Path $toolsDirectory "electron-$electronVersion"
    # Verify the absolute generated target before replacing this runtime cache.
    $electronDirectory = [System.IO.Path]::GetFullPath($electronDirectory)
    if ([System.IO.Path]::GetDirectoryName($electronDirectory) -ne [System.IO.Path]::GetFullPath($toolsDirectory)) { throw 'Invalid runtime directory.' }
    if (Test-Path -LiteralPath $electronDirectory) { Remove-Item -LiteralPath $electronDirectory -Recurse -Force }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::ExtractToDirectory($archive, $electronDirectory)
    Write-Output "Electron $electronVersion archive verified. Building DietDiary Windows."
    & npm.cmd run windows:prepare
    if ($LASTEXITCODE -ne 0) { throw 'Windows assets build failed.' }
    & .\node_modules\.bin\electron-builder.cmd --config electron-builder.config.cjs --win nsis --x64 --publish never "--config.electronDist=$electronDirectory"
    if ($LASTEXITCODE -ne 0) { throw 'Windows installer build failed.' }
    & node scripts/verify-windows.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Windows package verification failed.' }
    $version = $package.version
    $setup = Join-Path $projectRoot "artifacts/windows/DietDiary-$version-Windows-x64-Setup.exe"
    if (-not (Test-Path -LiteralPath $setup)) { throw 'Installer not found.' }
    $hash = Get-ArchiveHash $setup
    [System.IO.File]::WriteAllText("$setup.sha256", "$hash  $([System.IO.Path]::GetFileName($setup))`n", [System.Text.UTF8Encoding]::new($false))
    Write-Output "Created $setup"
    Write-Output "SHA256 $hash"
} finally { Pop-Location }
