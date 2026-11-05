# BIDAAYE - one-time Windows setup
# Started by SETUP-WINDOWS.bat (double-click). Safe to run again: every step is skipped if already done.
#
# What it does:
#   1. Installs Node.js LTS (if missing or older than 22)       - via winget, Windows asks "Yes" once
#   2. Uses your PostgreSQL if installed; otherwise downloads PostgreSQL 16 into .local (via npm)
#   3. Creates the database user "bidaaye" and database "bidaaye"
#   4. npm install, creates server\.env, prisma generate, migrate deploy, migrate diff, seed, tests
# Everything is written to setup-log.txt in the project folder.

$ErrorActionPreference = 'Continue'
$env:PGCLIENTENCODING = 'UTF8'
$Root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$Log = Join-Path $Root 'setup-log.txt'
Set-Location $Root
Set-Content -Path $Log -Value ("BIDAAYE setup log - " + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss')) -Encoding UTF8

function Say([string]$text, [string]$color = 'Gray') {
  Write-Host $text -ForegroundColor $color
  Add-Content -Path $Log -Value $text -Encoding UTF8
}
function Step([string]$text) { Say ''; Say ('==> ' + $text) 'Cyan' }
function Ok([string]$text) { Say ('    OK: ' + $text) 'Green' }
function Fail([string]$text) {
  Say ''
  Say ('FAILED: ' + $text) 'Red'
  Say 'The full log is in setup-log.txt. Send it to Claude to get help.' 'Yellow'
  exit 1
}

# PowerShell 5.1 wraps each stderr line of a native program in an ErrorRecord. Many tools write normal
# progress to stderr, so print the plain text instead of "RemoteException" and "At line:" decoration.
function ConvertTo-PlainText {
  process {
    if ($_ -is [System.Management.Automation.ErrorRecord]) {
      $text = $_.Exception.Message
      if ($text -eq 'System.Management.Automation.RemoteException') { '' } else { $text }
    } else {
      "$_"
    }
  }
}

# Runs a program, shows and logs its output, returns its exit code.
function Run([string]$exe, [string[]]$argList) {
  Add-Content -Path $Log -Value ('$ ' + $exe + ' ' + ($argList -join ' ')) -Encoding UTF8
  & $exe @argList 2>&1 | ConvertTo-PlainText | ForEach-Object {
    $line = $_
    Write-Host $line
    Add-Content -Path $Log -Value $line -Encoding UTF8
  }
  return $LASTEXITCODE
}

function Refresh-Path {
  $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
  $user = [Environment]::GetEnvironmentVariable('Path', 'User')
  $env:Path = $machine + ';' + $user
}

function Find-Psql {
  $cmd = Get-Command psql.exe -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $found = Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\psql.exe' -ErrorAction SilentlyContinue |
    Sort-Object { [int]($_.Directory.Parent.Name -replace '[^0-9]', '') } -Descending |
    Select-Object -First 1
  if ($found) { return $found.FullName }
  return $null
}

function Test-Winget {
  if (-not (Get-Command winget.exe -ErrorAction SilentlyContinue)) {
    Fail ('winget (Windows Package Manager) was not found. Install "App Installer" from the Microsoft Store, then run SETUP-WINDOWS.bat again.')
  }
}

Say 'BIDAAYE portfolio - Windows setup' 'White'
Say ('Project folder: ' + $Root)

# ---------------------------------------------------------------- 1. Node.js
Step 'Checking Node.js'
Refresh-Path
$nodeOk = $false
$node = Get-Command node.exe -ErrorAction SilentlyContinue
if ($node) {
  $ver = (& node.exe -v) -replace '^v', ''
  $major = [int]($ver.Split('.')[0])
  Say ('    Found Node.js ' + $ver)
  if ($major -ge 22) { $nodeOk = $true }
}
if (-not $nodeOk) {
  Test-Winget
  Say '    Installing Node.js LTS. Click "Yes" if Windows asks for permission...' 'Yellow'
  $code = Run 'winget.exe' @('install', '--id', 'OpenJS.NodeJS.LTS', '-e', '--silent', '--accept-source-agreements', '--accept-package-agreements')
  if ($code -ne 0) {
    $code = Run 'winget.exe' @('upgrade', '--id', 'OpenJS.NodeJS.LTS', '-e', '--silent', '--accept-source-agreements', '--accept-package-agreements')
  }
  Refresh-Path
  if (-not (Get-Command node.exe -ErrorAction SilentlyContinue)) {
    Fail 'Node.js did not install. Install it from https://nodejs.org (LTS), then run SETUP-WINDOWS.bat again.'
  }
}
Ok ('Node.js ' + (& node.exe -v) + ', npm ' + (& npm.cmd -v))

# ---------------------------------------------------------------- 2. PostgreSQL
# Uses an existing PostgreSQL install if there is one. Otherwise PostgreSQL 16 is downloaded
# from the npm registry (package @embedded-postgres/windows-x64) into the project's .local folder.
# No installer and no Windows service: START-BIDAAYE.bat starts it when you run the site.
$PgPkg = '@embedded-postgres/windows-x64@16.15.0-beta.19'
$LocalDir = Join-Path $Root '.local'
$LocalPg = Join-Path $LocalDir 'pgsql'
$LocalData = Join-Path $LocalDir 'pgdata'
$LocalPgLog = Join-Path $LocalDir 'postgres.log'
$useLocal = $false
$LocalPort = 5544   # own port, so it never clashes with another PostgreSQL on 5432

function Test-Port([int]$port) {
  try {
    $c = New-Object System.Net.Sockets.TcpClient
    $c.Connect('127.0.0.1', $port)
    $c.Close()
    return $true
  } catch { return $false }
}

Step 'Checking PostgreSQL'
$psql = Find-Psql
if ($psql) {
  Ok ('Found installed PostgreSQL: ' + $psql)
} else {
  $useLocal = $true
  $pgCtl = Join-Path $LocalPg 'bin\pg_ctl.exe'
  if (-not (Test-Path $pgCtl)) {
    # PostgreSQL needs the Microsoft Visual C++ runtime (already present on most PCs)
    if (-not (Test-Path (Join-Path $env:WINDIR 'System32\vcruntime140.dll'))) {
      Test-Winget
      Say '    Installing Microsoft Visual C++ runtime. Click "Yes" if Windows asks...' 'Yellow'
      Run 'winget.exe' @('install', '--id', 'Microsoft.VCRedist.2015+.x64', '-e', '--silent', '--accept-source-agreements', '--accept-package-agreements') | Out-Null
    }
    Say '    Downloading PostgreSQL 16 into the project (.local folder, about 35 MB)...' 'Yellow'
    New-Item -ItemType Directory -Force -Path $LocalDir | Out-Null
    $tmp = Join-Path $LocalDir 'download'
    if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
    New-Item -ItemType Directory -Force -Path $tmp | Out-Null
    if ((Run 'npm.cmd' @('pack', $PgPkg, '--pack-destination', $tmp, '--silent')) -ne 0) { Fail 'Downloading PostgreSQL from npm' }
    $tgz = Get-ChildItem (Join-Path $tmp '*.tgz') | Select-Object -First 1
    if (-not $tgz) { Fail 'PostgreSQL package was not downloaded' }
    if ((Run 'tar.exe' @('-xzf', $tgz.FullName, '-C', $tmp)) -ne 0) { Fail 'Unpacking PostgreSQL' }
    if (Test-Path $LocalPg) { Remove-Item -Recurse -Force $LocalPg }
    Move-Item (Join-Path $tmp 'package\native') $LocalPg
    Remove-Item -Recurse -Force $tmp
    Ok 'PostgreSQL 16 downloaded'
  } else {
    Ok 'Found project PostgreSQL in .local\pgsql'
  }

  if (-not (Test-Path (Join-Path $LocalData 'PG_VERSION'))) {
    Say '    Creating the database storage (.local\pgdata)...'
    $pw = Join-Path $LocalDir 'pw.tmp'
    Set-Content -Path $pw -Value 'bidaaye' -Encoding ASCII -NoNewline
    $initdb = Join-Path $LocalPg 'bin\initdb.exe'
    $code = Run $initdb @('-D', $LocalData, '-U', 'bidaaye', '--pwfile', $pw, '-A', 'scram-sha-256', '-E', 'UTF8', '--no-locale')
    Remove-Item $pw -ErrorAction SilentlyContinue
    if ($code -ne 0) { Fail 'initdb (creating the database storage)' }
    Ok 'Database storage created (user: bidaaye)'
  }

  if (Test-Port $LocalPort) {
    if (Test-Path (Join-Path $LocalData 'postmaster.pid')) { Ok ('Project PostgreSQL is already running on port ' + $LocalPort) }
    else { Fail ('Another program is using port ' + $LocalPort + '. Close it and run SETUP-WINDOWS.bat again.') }
  } else {
    Say '    Starting PostgreSQL (a small minimised window titled postgres will open; leave it)...'
    $postgresExe = Join-Path $LocalPg 'bin\postgres.exe'
    $argLine = '-D "' + $LocalData + '" -p ' + $LocalPort + ' -c listen_addresses=localhost'
    Start-Process -FilePath $postgresExe -ArgumentList $argLine -WindowStyle Minimized -WorkingDirectory $LocalDir
  }
}

$DbPort = 5432
if ($useLocal) { $DbPort = $LocalPort }
$ready = $false
for ($i = 0; $i -lt 40; $i++) {
  if (Test-Port $DbPort) { $ready = $true; break }
  Start-Sleep -Seconds 1
}
if (-not $ready) { Fail ('PostgreSQL did not start on port ' + $DbPort + '. Details may be in the minimised "postgres" window.') }
Start-Sleep -Seconds 2
Ok ('PostgreSQL is running on port ' + $DbPort)

# ---------------------------------------------------------------- 3. Database user + database (installed PostgreSQL only)
if (-not $useLocal) {
  $pgBin = Split-Path -Parent $psql
  Step 'Creating database user and database (bidaaye / bidaaye)'
  $env:PGPASSWORD = 'bidaaye'
  & $psql -h localhost -U bidaaye -d bidaaye -tAc 'select 1' *> $null
  if ($LASTEXITCODE -eq 0) {
    Ok 'Database "bidaaye" already exists and the bidaaye user can log in'
  } else {
    Say '    PostgreSQL was already installed on this computer.' 'Yellow'
    $sec = Read-Host -AsSecureString 'Type the password of the "postgres" user (chosen when PostgreSQL was installed) and press Enter'
    $superPass = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
    $env:PGPASSWORD = $superPass
    $hasRole = (& $psql -h localhost -U postgres -d postgres -tAc "select 1 from pg_roles where rolname='bidaaye'" 2>$null | Out-String).Trim()
    if ($LASTEXITCODE -ne 0) { Fail 'Could not log in to PostgreSQL as "postgres". The password may be wrong. Run SETUP-WINDOWS.bat again and retype it.' }
    if ($hasRole -ne '1') {
      $out = & $psql -h localhost -U postgres -d postgres -c "create user bidaaye with password 'bidaaye' createdb" 2>&1 | ConvertTo-PlainText | Out-String
      if ($LASTEXITCODE -ne 0) { Fail ('Could not create user: ' + $out) }
    } else {
      & $psql -h localhost -U postgres -d postgres -c "alter user bidaaye with password 'bidaaye' createdb" *> $null
    }
    $hasDb = (& $psql -h localhost -U postgres -d postgres -tAc "select 1 from pg_database where datname='bidaaye'" 2>$null | Out-String).Trim()
    if ($hasDb -ne '1') {
      $out = & $psql -h localhost -U postgres -d postgres -c "create database bidaaye owner bidaaye" 2>&1 | ConvertTo-PlainText | Out-String
      if ($LASTEXITCODE -ne 0) { Fail ('Could not create database: ' + $out) }
    }
    Ok 'User "bidaaye" and database "bidaaye" are ready'
  }
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}

# ---------------------------------------------------------------- 4. Project
Step 'Installing project libraries (npm install, 1-5 minutes)'
if ((Run 'npm.cmd' @('install', '--no-fund', '--no-audit')) -ne 0) { Fail 'npm install' }
Ok 'Libraries installed'

if ($useLocal) {
  Step 'Creating database "bidaaye"'
  if ((Run 'node.exe' @((Join-Path $PSScriptRoot 'create-db.cjs'), "$LocalPort")) -ne 0) { Fail 'Creating database bidaaye' }
  Ok 'Database "bidaaye" is ready'
}

Step 'Creating server\.env'
$envFile = Join-Path $Root 'server\.env'
if (Test-Path $envFile) { Ok 'server\.env already exists (left unchanged)' }
else { Copy-Item (Join-Path $Root 'server\.env.example') $envFile; Ok 'Created server\.env from server\.env.example' }
if ($useLocal) {
  # Point the app and the tests at the project PostgreSQL port
  $lines = Get-Content $envFile | Where-Object { $_ -notmatch '^\s*(DATABASE_URL|TEST_DATABASE_URL)\s*=' }
  $lines += ('DATABASE_URL="postgresql://bidaaye:bidaaye@localhost:' + $LocalPort + '/bidaaye?schema=public"')
  $lines += ('TEST_DATABASE_URL="postgresql://bidaaye:bidaaye@localhost:' + $LocalPort + '/bidaaye_test?schema=public"')
  Set-Content -Path $envFile -Value $lines -Encoding ASCII
  Ok ('server\.env uses the project database on port ' + $LocalPort)
}

Set-Location (Join-Path $Root 'server')

Step 'Generating the Prisma client (prisma generate)'
if ((Run 'npx.cmd' @('prisma', 'generate')) -ne 0) { Fail 'prisma generate' }
Ok 'Prisma client generated'

Step 'Creating database tables (prisma migrate deploy)'
if ((Run 'npx.cmd' @('prisma', 'migrate', 'deploy')) -ne 0) { Fail 'prisma migrate deploy' }
Ok 'Migrations applied'

Step 'Checking the tables match the schema (prisma migrate diff)'
$diff = & npx.cmd prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script 2>&1 | ConvertTo-PlainText | Out-String
Add-Content -Path $Log -Value $diff -Encoding UTF8
$sql = ($diff -split "`n" | Where-Object { $_ -match '^\s*(CREATE|ALTER|DROP)\s' })
if ($sql) {
  Say '    WARNING: the database differs from schema.prisma. Details are in setup-log.txt. Send it to Claude.' 'Yellow'
} else {
  Ok 'Database matches schema.prisma exactly'
}

Step 'Adding starting content and the first admin (seed)'
if ((Run 'npm.cmd' @('run', 'db:seed')) -ne 0) { Fail 'seed' }
Ok 'Content added'

Step 'Running the automated tests (npm test)'
if ((Run 'npm.cmd' @('test')) -ne 0) {
  Say '    WARNING: some tests failed. The site may still work. Details are in setup-log.txt.' 'Yellow'
} else {
  Ok 'All tests passed'
}

Set-Location $Root
Say ''
Say '==================================================================' 'Green'
Say ' SETUP COMPLETE' 'Green'
Say ' Double-click START-BIDAAYE.bat to run the website (it also starts the database).' 'Green'
Say ' Site:  http://localhost:5173' 'Green'
Say ' Admin: http://localhost:5173/admin' 'Green'
Say '        email admin@bidaaye.com   password ChangeMe!2026' 'Green'
Say '        (change it in Admin > My account)' 'Green'
Say '==================================================================' 'Green'
exit 0
