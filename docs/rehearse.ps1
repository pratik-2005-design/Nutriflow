param([string]$Base = 'http://127.0.0.1:5173/api', [string]$MySql, [int]$Port = 3306)
$ErrorActionPreference = 'Stop'
$day = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTime]::UtcNow, 'India Standard Time').ToString('yyyy-MM-dd')
Invoke-RestMethod "$Base/login" -SessionVariable session -Method Post -ContentType application/json -Body '{"name":"Ananya Rao","password":"01"}' | Out-Null
function Read-Total {
  $summary = Invoke-RestMethod -WebSession $session "$Base/clients/1/daily-summary?date=$day"
  if ($MySql) {
    $observed = & $MySql -h 127.0.0.1 -P $Port -u nutriflow -N -B fitness_diet_db -e "select coalesce(sum(calories),0) from meal_logs where client_id=1 and meal_date='$day'"
    if ($LASTEXITCODE -ne 0 -or [long]$observed -ne $summary.calories) { throw 'SQL mismatch' }
  }
  Write-Host "$($summary.entries) foods, $($summary.calories) kcal"
  return $summary.calories
}
$before = Read-Total
$food = @{foodName='NutriFlow rehearsal';quantity='1 cup';calories=250;entryType='MANUAL';isVerified=$true}
$body = @{requestId=[guid]::NewGuid().ToString();clientId=1;mealDate=$day;mealType='Lunch';items=@($food)}
$created = Invoke-RestMethod -WebSession $session "$Base/meal-logs/batch" -Method Post -ContentType application/json -Body ($body | ConvertTo-Json -Depth 4)
$url = "$Base/meal-logs/$($created.ids[0])"
try {
  if ((Read-Total) -ne ($before+250)) { throw 'Insert mismatch' }
  $item = Invoke-RestMethod -WebSession $session $url
  $item.calories = 300
  $saved = Invoke-RestMethod -WebSession $session $url -Method Put -ContentType application/json -Body ($item | ConvertTo-Json)
  if ($saved.logId -ne $item.logId -or (Read-Total) -ne ($before+300)) { throw 'Update mismatch' }
} finally {
  Invoke-RestMethod -WebSession $session $url -Method Delete | Out-Null
}
if ((Read-Total) -ne $before) { throw 'Delete mismatch' }
