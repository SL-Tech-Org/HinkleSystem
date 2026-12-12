# Run from HinkleSystem in Windows PowerShell. This launcher does not delete databases.
$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path
if (!(Test-Path '.\gradlew.bat') -or !(Test-Path '.\frontend\package-lock.json')) {
    throw 'Open PowerShell in the HinkleSystem repository root and try again.'
}
$front = Join-Path $root 'frontend'
$api = 'http://localhost:8080/api/services'
$customer = 'http://localhost:4200'
$employee = 'http://localhost:4201'

function Test-HinklePage($url, $json = $false) {
    try {
        $r = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 3 -ErrorAction Stop
        return ($r.StatusCode -eq 200 -and (!$json -or $r.Headers['Content-Type'] -match 'application/json'))
    } catch {
        $script:lastProbe = $_.Exception.Message
        return $false
    }
}

function Start-HinkleWindow($folder, $command) {
    Start-Process -FilePath 'cmd.exe' -WorkingDirectory $folder -ArgumentList "/d /c $command || pause" -PassThru
}

function Wait-HinklePage($url, $process, $label, $json = $false, $log = $null) {
    $script:lastProbe = 'No valid HTTP response yet.'
    $end = (Get-Date).AddMinutes(5)
    while ((Get-Date) -lt $end) {
        if (Test-HinklePage $url $json) { return }
        if ($process.HasExited) {
            if (Test-HinklePage $url $json) { return }
            break
        }
        if ($log -and (Test-Path -LiteralPath $log)) {
            $recent = Get-Content -LiteralPath $log -Tail 30 -ErrorAction SilentlyContinue
            if ($recent -match 'Application run failed|APPLICATION FAILED TO START|BUILD FAILED') {
                Start-Sleep -Seconds 2
                break
            }
        }
        Start-Sleep -Seconds 2
    }
    if ($log) {
        Write-Host "Backend log: $log" -ForegroundColor Yellow
        if (Test-Path -LiteralPath $log) {
            $lines = Get-Content -LiteralPath $log -Tail 350
            $summary = $lines | Where-Object {
                $_ -match 'Caused by:|^ERROR|^FAILURE|^> |^\* What went wrong|^Execution failed|^Description:|^Action:|[Mm]igration checksum|[Aa]pplied migration|^-> |FATAL:|Port .*in use|^Database:|^.*\.java:\d+: error:'
            }
            Write-Host '--- Backend diagnostics ---' -ForegroundColor Yellow
            if ($summary) { $summary | Select-Object -Last 15 | ForEach-Object { Write-Host $_ } }
            $lines | Where-Object { $_ -notmatch '^\s+at ' } | Select-Object -Last 12 | ForEach-Object { Write-Host $_ }
            Write-Host '--- End diagnostics ---' -ForegroundColor Yellow
        }
    }
    throw "$label did not respond at $url. Last check: $script:lastProbe"
}

function Get-HinkleValue($query) {
    $value = docker compose exec -T db psql -X -U hinkle -d hinkle -At -v ON_ERROR_STOP=1 -c $query
    if ($LASTEXITCODE -ne 0) { throw 'Could not inspect the local PostgreSQL database.' }
    return ([string]$value).Trim()
}

function Test-HinkleDocker {
    try {
        docker info --format '{{.ServerVersion}}' *> $null
        return ($LASTEXITCODE -eq 0)
    } catch { return $false }
}

foreach ($tool in 'docker','java','node','npm.cmd') {
    if (!(Get-Command $tool -ErrorAction SilentlyContinue)) { throw "$tool is missing from PATH." }
}
if (!(Test-HinkleDocker)) {
    Write-Host 'Waiting for Docker Desktop...'
    $desktop = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
    if (Test-Path $desktop) { Start-Process -FilePath $desktop }
    $limit = (Get-Date).AddMinutes(2)
    while (!(Test-HinkleDocker)) {
        if ((Get-Date) -gt $limit) { throw 'Docker Desktop is unavailable. Start it and retry.' }
        Start-Sleep -Seconds 3
    }
}
Write-Host 'Starting PostgreSQL and the French-English translator. First setup downloads language models...'
docker compose up -d --wait --wait-timeout 900 db translator
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL startup failed. Check Docker Desktop and the project .env file.' }

if (!(Test-HinklePage $api $true)) {
    if (Get-NetTCPConnection -State Listen -LocalPort 8080 -ErrorAction SilentlyContinue) {
        throw 'Port 8080 is occupied but /api/services is unavailable. Check the existing backend terminal.'
    }
    $db = 'hinkle'
    $history = Get-HinkleValue "SELECT to_regclass('public.flyway_schema_history') IS NOT NULL"
    # Recognize the specific old V3/V4 history from this checkout. Never edit Flyway metadata.
    if ($history -eq 't') {
        $legacy = Get-HinkleValue "SELECT EXISTS (SELECT 1 FROM flyway_schema_history WHERE success AND (version='4' OR (version='3' AND checksum=471245085)))"
        if ($legacy -eq 't') {
            $db = 'hinkle_slh47'
            $exists = Get-HinkleValue "SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname='hinkle_slh47')"
            if ($exists -eq 'f') {
                Write-Host 'Old migration history detected. Creating hinkle_slh47 once. Original database retained.'
                docker compose exec -T db createdb -U hinkle hinkle_slh47
                if ($LASTEXITCODE -ne 0) { throw 'Unable to create the separate development database.' }
            }
        }
    }
    Write-Host "Starting Spring Boot with database $db. Waiting for /api/services..."
    # Only the child process needs these settings. Avoid passing nested --args through cmd.exe.
    $logPath = Join-Path $env:TEMP ("Hinkle-backend-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.log')
    $oldProfile = $env:SPRING_PROFILES_ACTIVE
    $oldUrl = $env:SPRING_DATASOURCE_URL
    $oldLog = $env:HINKLE_LAUNCH_LOG
    $oldSqlInit = $env:SPRING_SQL_INIT_MODE
    try {
        $fixturePath = Join-Path $root 'src/main/resources/data-local.sql'
        if ((Test-Path $fixturePath) -and
                (Get-Content $fixturePath -Raw) -match '\)\s*WHERE service.service_id IN') {
            Write-Host 'Skipping the malformed local demo-data initializer for this run. Existing records are retained.' -ForegroundColor Yellow
            $env:SPRING_SQL_INIT_MODE = 'never'
        }
        $env:SPRING_PROFILES_ACTIVE = 'local'
        $env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:5433/$db"
        $env:HINKLE_LAUNCH_LOG = $logPath
        $launch = '-NoProfile -Command "& .\gradlew.bat clean bootRun --console=plain 2>&1 | Tee-Object -FilePath $env:HINKLE_LAUNCH_LOG"'
        $backend = Start-Process -FilePath 'powershell.exe' -WorkingDirectory $root -ArgumentList $launch -PassThru
    } finally {
        $env:SPRING_PROFILES_ACTIVE = $oldProfile
        $env:SPRING_DATASOURCE_URL = $oldUrl
        $env:HINKLE_LAUNCH_LOG = $oldLog
        $env:SPRING_SQL_INIT_MODE = $oldSqlInit
    }
    Wait-HinklePage $api $backend 'Spring Boot' $true $logPath
}
Write-Host 'API ready on port 8080.'
$needCustomer = !(Test-HinklePage $customer)
$needEmployee = !(Test-HinklePage $employee)
if ($needCustomer -or $needEmployee) {
    Push-Location $front
    try {
        $stamp = 'node_modules/.hinkle-lock-hash'
        $hash = (Get-FileHash 'package-lock.json').Hash
        if (!(Test-Path 'node_modules/.bin/ng.cmd') -or ((Test-Path $stamp) -and (Get-Content $stamp -Raw).Trim() -ne $hash)) {
            if (!$needCustomer -or !$needEmployee) { throw 'Close the running Angular server before updating dependencies, then rerun.' }
            Write-Host 'Installing dependencies for this lockfile...'
            npm.cmd ci
            if ($LASTEXITCODE -ne 0) { throw 'npm ci failed. See the error above.' }
        }
        Set-Content -Path $stamp -Value $hash
        npm.cmd run build:shared
        if ($LASTEXITCODE -ne 0) { throw 'Angular shared library build failed.' }
    } finally { Pop-Location }
    if ($needCustomer) { $c = Start-HinkleWindow $front 'title Hinkle-Customer && call npm.cmd run start:customer' }
    if ($needEmployee) { $e = Start-HinkleWindow $front 'title Hinkle-Staff && call npm.cmd run start:employee' }
    if ($needCustomer) { Wait-HinklePage $customer $c 'Customer app' }
    if ($needEmployee) { Wait-HinklePage $employee $e 'Staff app' }
}
if (!(Test-HinklePage "$customer/api/services" $true)) {
    throw 'Customer proxy cannot reach /api/services. Check the Spring Boot and customer terminals.'
}
Write-Host "Hinkle is ready. Customer $customer  Staff $employee" -ForegroundColor Green
Start-Process $customer
Start-Process $employee
