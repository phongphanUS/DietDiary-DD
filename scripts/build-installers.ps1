$ErrorActionPreference = 'Stop'
$taskProjectRoot = Split-Path $PSScriptRoot -Parent
Push-Location -LiteralPath $taskProjectRoot
try {
    Write-Output 'Building the Windows installer...'
    & npm.cmd run windows:exe
    $taskWindowsExit = $LASTEXITCODE
    Write-Output 'Building the Android APK...'
    & npm.cmd run android:apk
    $taskAndroidExit = $LASTEXITCODE
    Write-Output "Windows build exit: $taskWindowsExit; Android build exit: $taskAndroidExit"
    if ($taskWindowsExit -ne 0 -or $taskAndroidExit -ne 0) {
        Write-Output 'A build failed. No release was published. Read the errors above.'
        exit 1
    }
    & npm.cmd run updates:prepare
    if ($LASTEXITCODE -ne 0) { throw 'Installers built, but signed release preparation failed.' }
    Write-Output 'Installers and signed release files are ready under artifacts. Nothing has been published.'
} finally { Pop-Location }
