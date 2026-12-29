param(
  [string]$DbUrl = 'jdbc:mysql://127.0.0.1:3306/fitness_diet_db',
  [string]$DbUsername = 'nutriflow',
  [string]$DbHost = '127.0.0.1',
  [int]$DbPort = 3306
)

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function Test-LocalPort([string]$TargetHost, [int]$Port) {
  $client = New-Object Net.Sockets.TcpClient
  try {
    $ar = $client.BeginConnect($TargetHost, $Port, $null, $null)
    if ($ar.AsyncWaitHandle.WaitOne(2000, $false) -and $client.Connected) {
      $client.EndConnect($ar)
      return $true
    }
    return $false
  } catch {
    return $false
  } finally {
    $client.Dispose()
  }
}

if (-not (Test-LocalPort $DbHost $DbPort)) {
  throw "MySQL is not reachable at ${DbHost}:${DbPort}. Start your external MySQL service and verify fitness_diet_db exists, then rerun this script."
}

$javaCmd = Get-Command java -ErrorAction SilentlyContinue
$portableJava = Get-ChildItem -Path (Join-Path $PSScriptRoot '.tools') -Filter 'java.exe' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
$javaExe = if ($portableJava) { $portableJava.FullName } elseif ($javaCmd) { $javaCmd.Source } else { throw 'Java 21 not found. Install JDK 21 and set JAVA_HOME.' }

$jarPath = Join-Path $PSScriptRoot 'backend\target\dietmanager-1.0.0.jar'
if (-not (Test-Path $jarPath)) {
  throw "Backend jar not found at $jarPath. Run '.\mvnw.cmd package -DskipTests' inside backend/ first."
}

$securePassword = Read-Host -AsSecureString "Password for MySQL user '$DbUsername'"
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
$oldUrl = $env:DB_URL
$oldUser = $env:DB_USERNAME
$oldPass = $env:DB_PASSWORD
$oldGeminiKey = $env:GEMINI_API_KEY
$oldGeminiModel = $env:GEMINI_MODEL

try {
  $env:DB_URL = $DbUrl
  $env:DB_USERNAME = $DbUsername
  $env:DB_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)

  $envFile = Join-Path $PSScriptRoot '.env.local'
  if (Test-Path $envFile) {
    foreach ($line in Get-Content $envFile) {
      if ($line -match '^\s*(GEMINI_API_KEY|GEMINI_MODEL)\s*=\s*(.+?)\s*$') {
        [Environment]::SetEnvironmentVariable($matches[1], $matches[2].Trim('"', "'"), 'Process')
      }
    }
  }

  Write-Host "Starting Spring Boot connected to $DbUrl as '$DbUsername'..."
  if ($env:GEMINI_API_KEY -and $env:GEMINI_MODEL) {
    Write-Host "Gemini enabled with model '$env:GEMINI_MODEL'."
  }
  & $javaExe -jar $jarPath
} finally {
  if ($bstr -ne [IntPtr]::Zero) {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
  $env:DB_URL = $oldUrl
  $env:DB_USERNAME = $oldUser
  $env:DB_PASSWORD = $oldPass
  $env:GEMINI_API_KEY = $oldGeminiKey
  $env:GEMINI_MODEL = $oldGeminiModel
}
