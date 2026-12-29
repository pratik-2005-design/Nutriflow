# Restart the locally provisioned demo without modifying schema or data.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
function Test-LocalPort([int]$Port) {
  $socket = New-Object Net.Sockets.TcpClient
  try { $socket.Connect('127.0.0.1',$Port); return $true }
  catch { return $false }
  finally { $socket.Dispose() }
}
function Wait-LocalPort([int]$Port, $Service, [string]$Log) {
  for ($i=0; $i -lt 60; $i++) {
    if ($Service.HasExited) { throw "Service on port $Port exited. See $PSScriptRoot\.tools\$Log" }
    if (Test-LocalPort $Port) { return }
    Start-Sleep -Seconds 1
  }
  throw "Port $Port did not open. Check the .tools log files."
}
if (!(Test-Path .tools/pass)) { throw 'See README.md for first-time setup.' }
$mysql = (Resolve-Path .tools/mysql-*/bin/mysqld.exe).Path
$java = (Resolve-Path .tools/jdk*/bin/java.exe).Path
$data = (Resolve-Path -LiteralPath "$PSScriptRoot\.tools\data").Path
if (!(Test-LocalPort 33307)) {
  $mysqlProcess=Start-Process -FilePath $mysql -WindowStyle Hidden -ArgumentList @('--no-defaults',('--datadir="{0}"' -f $data),'--bind-address=127.0.0.1','--port=33307','--mysqlx=OFF','--console') -RedirectStandardError .tools/mysql-demo.log -PassThru
  Write-Host "Started MySQL PID $($mysqlProcess.Id)"
  Wait-LocalPort 33307 $mysqlProcess 'mysql-demo.log'
}
if (!(Test-LocalPort 8080)) {
  $oldUrl=$env:DB_URL
  $oldPassword=$env:DB_PASSWORD
  $oldUser=$env:DB_USERNAME
  try {
    $env:DB_URL='jdbc:mysql://127.0.0.1:33307/fitness_diet_db'
    $env:DB_USERNAME='nutriflow'
    $env:DB_PASSWORD=Get-Content .tools/pass
    $server=Start-Process -FilePath $java -WindowStyle Hidden -WorkingDirectory $PSScriptRoot -ArgumentList '-jar backend/target/dietmanager-1.0.0.jar' -RedirectStandardOutput .tools/spring-demo.log -RedirectStandardError .tools/spring-error.log -PassThru
    Write-Host "Started Spring PID $($server.Id)"
    Wait-LocalPort 8080 $server 'spring-demo.log'
  } finally {
    $env:DB_PASSWORD=$oldPassword
    $env:DB_URL=$oldUrl
    $env:DB_USERNAME=$oldUser
  }
}
if (!(Test-LocalPort 5173)) {
  $vite=Start-Process -FilePath node.exe -WindowStyle Hidden -WorkingDirectory "$PSScriptRoot\frontend" -ArgumentList 'node_modules/vite/bin/vite.js' -RedirectStandardOutput .tools/vite-demo.log -RedirectStandardError .tools/vite-error.log -PassThru
  Write-Host "Started Vite PID $($vite.Id)"
  Wait-LocalPort 5173 $vite 'vite-error.log'
}
Write-Host "NutriFlow sign-in is available at http://127.0.0.1:5173/"
