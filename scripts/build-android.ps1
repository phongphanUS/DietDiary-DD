param([switch]$SkipWebBuild)
$ErrorActionPreference = 'Stop'
$taskProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $taskProjectRoot
Copy-Item -LiteralPath (Join-Path $taskProjectRoot 'updates/config.json') -Destination (Join-Path $taskProjectRoot 'android/app/src/main/assets/update-config.json') -Force
$taskPortableJdk = Get-ChildItem -LiteralPath (Join-Path $taskProjectRoot 'artifacts/android-tools/jdk') -Directory -ErrorAction SilentlyContinue | Select-Object -First 1
if ($taskPortableJdk) { $env:JAVA_HOME = $taskPortableJdk.FullName }
if (-not $env:JAVA_HOME -or -not (Test-Path -LiteralPath (Join-Path $env:JAVA_HOME 'bin/java.exe'))) {
  throw 'Java 21 chưa có. Cấu hình JAVA_HOME hoặc dùng bộ portable trong artifacts/android-tools/jdk.'
}
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = Join-Path $taskProjectRoot 'artifacts/android-sdk' }
if (-not (Test-Path -LiteralPath (Join-Path $env:ANDROID_HOME 'platforms/android-36/android.jar'))) {
  throw 'Android SDK 36 chưa có. Cấu hình ANDROID_HOME hoặc dùng artifacts/android-sdk.'
}
$env:GRADLE_USER_HOME = Join-Path $taskProjectRoot 'artifacts/gradle-cache'
$env:ANDROID_USER_HOME = Join-Path $taskProjectRoot 'artifacts/android-user'
New-Item -ItemType Directory -Path $env:ANDROID_USER_HOME -Force | Out-Null
$taskSdkProperty = $env:ANDROID_HOME.Replace('\', '/')
Set-Content -LiteralPath (Join-Path $taskProjectRoot 'android/local.properties') -Value ('sdk.dir=' + $taskSdkProperty) -Encoding ascii
if (-not $SkipWebBuild) {
  & npm.cmd run build
  if ($LASTEXITCODE -ne 0) { throw 'Web build thất bại.' }
}
& (Join-Path $taskProjectRoot 'node_modules/.bin/cap.cmd') sync android
if ($LASTEXITCODE -ne 0) { throw 'Capacitor sync thất bại.' }
Push-Location -LiteralPath (Join-Path $taskProjectRoot 'android')
try {
  & .\gradlew.bat assembleDebug --console=plain --no-daemon --no-watch-fs --max-workers=1
  if ($LASTEXITCODE -ne 0) { throw 'Gradle build thất bại.' }
} finally { Pop-Location }
$taskApkSource = Join-Path $taskProjectRoot 'android/app/build/outputs/apk/debug/app-debug.apk'
$taskOutput = Join-Path $taskProjectRoot 'artifacts/android'
New-Item -ItemType Directory -Path $taskOutput -Force | Out-Null
$taskGradleConfig = Get-Content -LiteralPath (Join-Path $taskProjectRoot 'android/app/build.gradle') -Raw
if ($taskGradleConfig -notmatch 'versionName\s+"([0-9]+\.[0-9]+\.[0-9]+)"') { throw 'Không đọc được versionName Android.' }
$taskPackageName = 'DietDiary-' + $Matches[1] + '.apk'
$taskPackage = Join-Path $taskOutput $taskPackageName
Copy-Item -LiteralPath $taskApkSource -Destination $taskPackage -Force
& (Join-Path $env:ANDROID_HOME 'build-tools/36.0.0/apksigner.bat') verify --verbose $taskPackage
if ($LASTEXITCODE -ne 0) { throw 'APK signature verification failed.' }
$taskHasher = [System.Security.Cryptography.SHA256]::Create()
$taskApkStream = [System.IO.File]::OpenRead($taskPackage)
try { $taskHash = [System.BitConverter]::ToString($taskHasher.ComputeHash($taskApkStream)).Replace('-', '').ToLowerInvariant() }
finally { $taskApkStream.Dispose(); $taskHasher.Dispose() }
Set-Content -LiteralPath ($taskPackage + '.sha256') -Value ($taskHash + '  ' + $taskPackageName) -Encoding ascii
Write-Output ('APK: ' + $taskPackage)
Write-Output ('SHA256: ' + $taskHash)
