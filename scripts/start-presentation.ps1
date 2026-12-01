<#
.SYNOPSIS
Starts the complete ClassCheck presentation stack and prints the public URLs.

.DESCRIPTION
Starts Docker and the local Supabase stack, opens public HTTPS tunnels for the
portal and API, rebuilds the portal and Android APK against those URLs, and
prints a presentation checklist.

Run this before the presentation. The tunnel URLs change every time, so always
use the URL and APK that this script prints.

.PARAMETER ResetDatabase
Wipes and reseeds the local database. Use only for a clean demo, not between
live check-ins.

.PARAMETER SkipApk
Skips the Android build. The existing APK will not match the new portal URL.

.PARAMETER CreateSession
Also opens a session and prints a direct student check-in link.

.PARAMETER Latitude
Classroom latitude used for the geofence. Default is MIU main campus.

.PARAMETER Longitude
Classroom longitude used for the geofence.

.PARAMETER RadiusM
Allowed distance from the classroom, 10-1000 metres.

.PARAMETER MaxAccuracyM
Maximum accepted GPS accuracy, 5-250 metres.

.PARAMETER VenueName
Label written to the demo classroom row.

.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\scripts\start-presentation.ps1

.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\scripts\start-presentation.ps1 -ResetDatabase -CreateSession
#>

[CmdletBinding()]
param(
    [switch]$ResetDatabase,
    [switch]$SkipApk,
    [switch]$CreateSession,
    [double]$Latitude = 8.9872899,
    [double]$Longitude = 7.6725964,
    [int]$RadiusM = 1000,
    [int]$MaxAccuracyM = 100,
    [string]$VenueName = "MIU Main Campus, New Karu"
)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$PackageRoot = Split-Path -Parent $ScriptDir
$RepoRoot = Split-Path -Parent $PackageRoot
$PortalDir = Join-Path $PackageRoot "lecturer-portal"
$BackendDir = Join-Path $PackageRoot "backend"
$AndroidDir = Join-Path $PackageRoot "android-app"
$RunDir = Join-Path $PackageRoot ".run"
$ToolsDir = Join-Path $RepoRoot ".tools"
$Cloudflared = Join-Path $ToolsDir "cloudflared.exe"
$Gradle = Join-Path $ToolsDir "gradle-9.5.1\bin\gradle.bat"
$SdkDir = Join-Path $ToolsDir ".android-sdk"
$DefaultJdk = "C:\Program Files\Amazon Corretto\jdk25.0.4_10"
$PortalPort = 3000
$ApiPort = 55321

$PortalLog = Join-Path $RunDir "portal.log"
$PortalErrLog = Join-Path $RunDir "portal.err.log"
$PortalBuildLog = Join-Path $RunDir "portal-build.log"
$PortalTunnelLog = Join-Path $RunDir "portal-tunnel.log"
$ApiTunnelLog = Join-Path $RunDir "api-tunnel.log"
$ApkBuildLog = Join-Path $RunDir "apk-build.log"
$PidFile = Join-Path $RunDir "presentation-pids.json"

$SupabaseContainers = @(
    "supabase_db_classcheck",
    "supabase_auth_classcheck",
    "supabase_rest_classcheck",
    "supabase_kong_classcheck",
    "supabase_edge_runtime_classcheck"
)

function Write-Step {
    param([string]$Text)
    Write-Host ""
    Write-Host "==> $Text" -ForegroundColor Cyan
}

function Write-Ok {
    param([string]$Text)
    Write-Host "    $Text" -ForegroundColor Green
}

function Write-Warn {
    param([string]$Text)
    Write-Host "    $Text" -ForegroundColor Yellow
}

function Stop-Script {
    param([string]$Message)
    Write-Host ""
    Write-Host "ERROR: $Message" -ForegroundColor Red
    Write-Host ""
    exit 1
}

function Write-TextFile {
    param([string]$Path, [string]$Text)
    [System.IO.File]::WriteAllText($Path, $Text, (New-Object System.Text.UTF8Encoding($false)))
}

function Get-TextFile {
    param([string]$Path)
    return [System.IO.File]::ReadAllText($Path)
}

function Get-EnvValue {
    param([string]$Path, [string]$Key)
    $content = Get-TextFile $Path
    $match = [regex]::Match($content, "(?m)^$([regex]::Escape($Key))=(.*)$")
    if ($match.Success) {
        return $match.Groups[1].Value.Trim()
    }
    return $null
}

function Get-PortOwner {
    param([int]$Port)
    $connection = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($connection) {
        return [int]$connection.OwningProcess
    }
    return $null
}

function Stop-ExpectedProcess {
    param(
        [object]$ProcessId,
        [string[]]$Names,
        [string]$CommandLinePattern
    )

    if (-not $ProcessId) { return }
    $process = Get-CimInstance Win32_Process -Filter "ProcessId = $([int]$ProcessId)" -ErrorAction SilentlyContinue
    if (-not $process) { return }
    if ($Names -and ($Names -notcontains $process.Name)) { return }
    if ($CommandLinePattern -and ($process.CommandLine -notmatch $CommandLinePattern)) { return }
    Stop-Process -Id ([int]$ProcessId) -Force -ErrorAction SilentlyContinue
}

function Wait-ForPort {
    param([int]$Port, [int]$TimeoutSeconds)
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        if (Get-PortOwner $Port) {
            return $true
        }
        Start-Sleep -Milliseconds 500
    }
    return $false
}

function Test-HttpStatus {
    param([string]$Url, [int]$Expected, [int]$TimeoutSeconds = 8)
    try {
        $response = Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec $TimeoutSeconds
        return ($response.StatusCode -eq $Expected)
    } catch {
        $response = $_.Exception.Response
        if ($response) {
            return ([int]$response.StatusCode -eq $Expected)
        }
        return $false
    }
}

function Wait-ForHttpStatus {
    param([string]$Url, [int]$Expected, [int]$TimeoutSeconds)
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        if (Test-HttpStatus -Url $Url -Expected $Expected -TimeoutSeconds 8) {
            return $true
        }
        Start-Sleep -Seconds 2
    }
    return $false
}

function Test-DockerReady {
    docker info *> $null
    return ($LASTEXITCODE -eq 0)
}

function Ensure-Docker {
    if (Test-DockerReady) {
        Write-Ok "Docker engine is running."
        return
    }

    Write-Host "    Docker is not running. Starting Docker Desktop..." -ForegroundColor Yellow
    try {
        Start-Service com.docker.service -ErrorAction SilentlyContinue
    } catch {
        # Docker Desktop can still start without the service on some installs.
    }

    $desktop = "C:\Program Files\Docker\Docker\Docker Desktop.exe"
    if (Test-Path $desktop) {
        Start-Process -FilePath $desktop | Out-Null
    }

    $deadline = (Get-Date).AddMinutes(5)
    $lastLaunch = Get-Date
    while ((Get-Date) -lt $deadline) {
        if (Test-DockerReady) {
            Write-Ok "Docker engine is ready."
            return
        }
        $desktopRunning = Get-Process -Name "Docker Desktop" -ErrorAction SilentlyContinue
        if (-not $desktopRunning -and (Test-Path $desktop) -and ((Get-Date) - $lastLaunch).TotalSeconds -gt 20) {
            Start-Process -FilePath $desktop | Out-Null
            $lastLaunch = Get-Date
        }
        Start-Sleep -Seconds 3
    }

    Stop-Script "Docker did not become ready within 5 minutes. Open Docker Desktop manually, wait for 'Engine running', then run this script again."
}

function Ensure-Supabase {
    $all = @(docker ps -a --format "{{.Names}}")
    if ($all -notcontains "supabase_db_classcheck") {
        Write-Host "    First run: creating the local Supabase stack. This can take a few minutes..." -ForegroundColor Yellow
        Push-Location $BackendDir
        try {
            & npx supabase start
            if ($LASTEXITCODE -ne 0) {
                Stop-Script "supabase start failed. See the output above."
            }
        } finally {
            Pop-Location
        }
    } else {
        foreach ($name in $SupabaseContainers) {
            if ($all -notcontains $name) {
                Write-Warn "Container $name does not exist. Run 'npx supabase start' in backend once."
                continue
            }
            $running = @(docker ps --format "{{.Names}}")
            if ($running -notcontains $name) {
                Write-Host "    Starting $name..."
                docker start $name *> $null
                Start-Sleep -Seconds 1
            }
        }
    }

    Write-Host "    Waiting for the local API..."
    if (-not (Wait-ForHttpStatus -Url "http://127.0.0.1:$ApiPort/auth/v1/health" -Expected 200 -TimeoutSeconds 120)) {
        Stop-Script "The local Supabase API did not become healthy on port $ApiPort. Check Docker Desktop and run 'docker ps'."
    }
    Write-Ok "Local API is healthy."
}

function Stop-PreviousRun {
    Write-Host "    Stopping the previous portal and tunnels..."

    if (Test-Path $PidFile) {
        try {
            $tracked = Get-Content $PidFile -Raw | ConvertFrom-Json
            # PIDs can be reused after a reboot. Only stop a tracked process when
            # its name and command line still look like the process we started.
            Stop-ExpectedProcess -ProcessId $tracked.portalNpm -Names @("cmd.exe", "node.exe") -CommandLinePattern "lecturer-portal"
            Stop-ExpectedProcess -ProcessId $tracked.portalNode -Names @("node.exe") -CommandLinePattern "lecturer-portal"
            Stop-ExpectedProcess -ProcessId $tracked.portalTunnel -Names @("cloudflared.exe") -CommandLinePattern "127\.0\.0\.1:$PortalPort"
            Stop-ExpectedProcess -ProcessId $tracked.apiTunnel -Names @("cloudflared.exe") -CommandLinePattern "127\.0\.0\.1:$ApiPort"
        } catch {
            # A corrupt PID file should not stop the demo from starting.
        }
        Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
    }

    $portalOwner = Get-PortOwner $PortalPort
    if ($portalOwner) {
        Stop-Process -Id $portalOwner -Force -ErrorAction SilentlyContinue
    }

    Get-CimInstance Win32_Process -Filter "Name = 'cloudflared.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -match "127\.0\.0\.1:($PortalPort|$ApiPort)" } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

    Start-Sleep -Seconds 2
}

function Update-Classroom {
    $latitudeText = $Latitude.ToString([System.Globalization.CultureInfo]::InvariantCulture)
    $longitudeText = $Longitude.ToString([System.Globalization.CultureInfo]::InvariantCulture)
    $venueText = $VenueName.Replace("'", "''")
    $sql = "update public.classrooms set building = '$venueText', latitude = $latitudeText, longitude = $longitudeText, default_radius_m = $RadiusM, max_accuracy_m = $MaxAccuracyM where id = '88888888-8888-4888-8888-888888888888';"

    $output = docker exec -e PGPASSWORD=postgres supabase_db_classcheck psql -U postgres -d postgres -t -A -c $sql 2>&1
    if ($LASTEXITCODE -ne 0) {
        Write-Warn "Could not update the demo classroom. The seed coordinates may still be in use."
        Write-Warn ($output -join " ")
        return
    }
    if (($output -join " ") -notmatch "UPDATE 1") {
        Write-Warn "The demo classroom row was not found; check that the seed data is loaded."
        return
    }
    Write-Ok "Classroom set to $latitudeText, $longitudeText (radius ${RadiusM} m, accuracy <= ${MaxAccuracyM} m)."
}

function Start-Tunnel {
    param([string]$TargetUrl, [string]$LogPath, [string]$Name)

    for ($attempt = 1; $attempt -le 3; $attempt++) {
        if (Test-Path $LogPath) {
            Remove-Item $LogPath -Force -ErrorAction SilentlyContinue
        }

        $arguments = 'tunnel --url ' + $TargetUrl + ' --no-autoupdate --protocol http2 --logfile "' + $LogPath + '"'
        $tunnelOut = "$LogPath.out.log"
        $tunnelErr = "$LogPath.err.log"
        foreach ($file in @($tunnelOut, $tunnelErr)) {
            if (Test-Path $file) { Remove-Item $file -Force -ErrorAction SilentlyContinue }
        }
        $process = Start-Process -FilePath $Cloudflared -ArgumentList $arguments -RedirectStandardOutput $tunnelOut -RedirectStandardError $tunnelErr -WindowStyle Hidden -PassThru
        $url = $null

        for ($i = 0; $i -lt 45; $i++) {
            Start-Sleep -Seconds 2
            if (Test-Path $LogPath) {
                $line = Select-String -Path $LogPath -Pattern "https://[a-z0-9-]+\.trycloudflare\.com" -ErrorAction SilentlyContinue | Select-Object -First 1
                if ($line) {
                    $url = [regex]::Match($line.Line, "https://[a-z0-9-]+\.trycloudflare\.com").Value
                    break
                }
            }
            if ($process.HasExited) {
                break
            }
        }

        if ($url) {
            Write-Ok "$Name tunnel: $url"
            return [pscustomobject]@{ Url = $url; ProcessId = $process.Id; LogPath = $LogPath }
        }

        Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
        Write-Warn "$Name tunnel attempt $attempt failed. Retrying..."
        Start-Sleep -Seconds 3
    }

    return $null
}

function Invoke-LoggedProcess {
    param(
        [string]$FilePath,
        [string[]]$Arguments,
        [string]$WorkingDirectory,
        [string]$OutLog,
        [string]$ErrLog
    )

    foreach ($file in @($OutLog, $ErrLog)) {
        if (Test-Path $file) {
            Remove-Item $file -Force -ErrorAction SilentlyContinue
        }
    }

    if ($Arguments -and $Arguments.Count -gt 0) {
        $process = Start-Process -FilePath $FilePath -ArgumentList $Arguments -WorkingDirectory $WorkingDirectory -RedirectStandardOutput $OutLog -RedirectStandardError $ErrLog -WindowStyle Hidden -PassThru
    } else {
        $process = Start-Process -FilePath $FilePath -WorkingDirectory $WorkingDirectory -RedirectStandardOutput $OutLog -RedirectStandardError $ErrLog -WindowStyle Hidden -PassThru
    }
    # Wait only for the launcher. Gradle keeps a daemon alive, so
    # Start-Process -Wait can hang after the build has already finished.
    $process.WaitForExit()
    return $process.ExitCode
}

function Build-Portal {
    Write-Host "    Building the portal..."
    $errLog = Join-Path $RunDir "portal-build.err.log"
    $exitCode = Invoke-LoggedProcess -FilePath $npm -Arguments @("run", "build") -WorkingDirectory $PortalDir -OutLog $PortalBuildLog -ErrLog $errLog

    if (Test-Path $PortalBuildLog) {
        Get-Content $PortalBuildLog -Tail 20 | Out-Host
    }
    if ($exitCode -ne 0) {
        if (Test-Path $errLog) {
            Write-Host "    Build error output:" -ForegroundColor Yellow
            Get-Content $errLog -Tail 30 | Out-Host
        }
        Stop-Script "The portal build failed. See $PortalBuildLog"
    }
    Write-Ok "Portal build finished."
}

function Start-Portal {
    if (Test-Path $PortalLog) { Remove-Item $PortalLog -Force -ErrorAction SilentlyContinue }
    if (Test-Path $PortalErrLog) { Remove-Item $PortalErrLog -Force -ErrorAction SilentlyContinue }

    $process = Start-Process -FilePath $npm -ArgumentList @("run", "start") -WorkingDirectory $PortalDir -RedirectStandardOutput $PortalLog -RedirectStandardError $PortalErrLog -WindowStyle Hidden -PassThru

    if (-not (Wait-ForPort -Port $PortalPort -TimeoutSeconds 90)) {
        if (Test-Path $PortalErrLog) {
            Get-Content $PortalErrLog -Tail 20 | ForEach-Object { Write-Host "    $_" }
        }
        Stop-Script "The portal did not start on port $PortalPort."
    }

    if (-not (Wait-ForHttpStatus -Url "http://127.0.0.1:$PortalPort/sign-in" -Expected 200 -TimeoutSeconds 60)) {
        Stop-Script "The portal is listening but /sign-in is not responding."
    }

    Write-Ok "Portal is running on http://127.0.0.1:$PortalPort"
    return [pscustomobject]@{ NpmProcessId = $process.Id; NodeProcessId = (Get-PortOwner $PortalPort) }
}

function Update-QrBase {
    param([string]$PortalUrl)

    $qrPath = Join-Path $BackendDir "supabase\functions\_shared\qr.ts"
    $content = Get-TextFile $qrPath
    $newBase = "$PortalUrl/check-in"
    $pattern = '(?m)^(\s*)"https?://[^"]*/check-in";\s*$'

    if ($content -notmatch $pattern) {
        Stop-Script "Could not find the QR base URL line in $qrPath"
    }

    $updated = $content -replace $pattern, ('$1"' + $newBase + '";')
    if ($updated -eq $content) {
        Stop-Script "The QR base URL was not updated in $qrPath"
    }

    Write-TextFile -Path $qrPath -Text $updated
    Write-Ok "QR links now point to $newBase"
}

function Restart-EdgeRuntime {
    param([string]$AnonKey)

    docker restart supabase_edge_runtime_classcheck *> $null
    Start-Sleep -Seconds 5

    $probe = "http://127.0.0.1:$ApiPort/functions/v1/get-session-preview?session_id=12345678-1234-4234-8234-123456789012&token=" + ("A" * 43)
    $headers = @{ apikey = $AnonKey; Authorization = "Bearer $AnonKey" }

    for ($attempt = 1; $attempt -le 3; $attempt++) {
        for ($i = 0; $i -lt 20; $i++) {
            try {
                $response = Invoke-WebRequest -UseBasicParsing -Uri $probe -Headers $headers -TimeoutSec 10
                if ($response.StatusCode -eq 422) { return }
            } catch {
                $response = $_.Exception.Response
                if ($response -and [int]$response.StatusCode -eq 422) { return }
            }
            Start-Sleep -Seconds 2
        }
        Write-Warn "Edge runtime did not answer correctly. Restarting it again..."
        docker restart supabase_edge_runtime_classcheck *> $null
        Start-Sleep -Seconds 5
    }

    Stop-Script "The Edge Functions container is not responding. Run 'docker restart supabase_edge_runtime_classcheck' and try again."
}

function Build-Apk {
    param([string]$ApiUrl, [string]$PortalHost)

    if (-not $jdkHome) {
        Write-Warn "No JDK found. Skipping the APK build; the web check-in still works."
        return $null
    }
    if (-not $sdkHome) {
        Write-Warn "No Android SDK found. Skipping the APK build; the web check-in still works."
        return $null
    }
    if (-not (Test-Path $gradleCommand)) {
        Write-Warn "Gradle was not found at $gradleCommand. Skipping the APK build."
        return $null
    }

    Write-Host "    Building the APK (1-5 minutes). Progress is written to $ApkBuildLog"
    $env:JAVA_HOME = $jdkHome
    $env:ANDROID_HOME = $sdkHome
    $env:ANDROID_SDK_ROOT = $sdkHome

    $apkErrLog = Join-Path $RunDir "apk-build.err.log"
    $gradleArguments = @(
        ":app:testDebugUnitTest",
        ":app:assembleDebug",
        "-Pclasscheck.supabaseUrl=$ApiUrl",
        "-Pclasscheck.checkInHosts=localhost,127.0.0.1,10.0.2.2,$PortalHost",
        "--console=plain"
    )
    $exitCode = Invoke-LoggedProcess -FilePath $gradleCommand -Arguments $gradleArguments -WorkingDirectory $AndroidDir -OutLog $ApkBuildLog -ErrLog $apkErrLog

    if (Test-Path $ApkBuildLog) {
        Get-Content $ApkBuildLog -Tail 15 | Out-Host
    }
    if ($exitCode -ne 0) {
        if (Test-Path $apkErrLog) {
            Write-Host "    Build error output:" -ForegroundColor Yellow
            Get-Content $apkErrLog -Tail 30 | Out-Host
        }
        Write-Warn "The APK build failed. The web check-in still works. See $ApkBuildLog"
        return $null
    }

    $apk = Join-Path $AndroidDir "app\build\outputs\apk\debug\app-debug.apk"
    if (-not (Test-Path $apk)) {
        Write-Warn "The APK build reported success but no APK was found."
        return $null
    }

    $rootApk = Join-Path $PackageRoot "ClassCheck-1.0.0-demo-debug.apk"
    $publicDir = Join-Path $PortalDir "public"
    New-Item -ItemType Directory -Path $publicDir -Force | Out-Null
    $downloadApk = Join-Path $publicDir "ClassCheck-demo.apk"

    Copy-Item $apk $rootApk -Force
    Copy-Item $apk $downloadApk -Force

    $hash = (Get-FileHash $rootApk -Algorithm SHA256).Hash
    Write-Ok "APK built ($((Get-Item $rootApk).Length) bytes)."
    Write-Ok "SHA-256: $hash"
    return $downloadApk
}

# ---------------------------------------------------------------------------
# Preflight
# ---------------------------------------------------------------------------

if ($Latitude -lt -90 -or $Latitude -gt 90) { Stop-Script "Latitude must be between -90 and 90." }
if ($Longitude -lt -180 -or $Longitude -gt 180) { Stop-Script "Longitude must be between -180 and 180." }
if ($RadiusM -lt 10 -or $RadiusM -gt 1000) { Stop-Script "RadiusM must be between 10 and 1000." }
if ($MaxAccuracyM -lt 5 -or $MaxAccuracyM -gt 250) { Stop-Script "MaxAccuracyM must be between 5 and 250." }

if (-not (Test-Path $Cloudflared)) {
    Stop-Script "cloudflared was not found at $Cloudflared. Download it from https://github.com/cloudflare/cloudflared/releases and place it there."
}
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Stop-Script "The docker command was not found. Install Docker Desktop and reopen PowerShell."
}

$npm = (Get-Command npm.cmd -ErrorAction SilentlyContinue).Source
if (-not $npm) {
    Stop-Script "npm.cmd was not found. Install Node.js 20+ and reopen PowerShell."
}

$gradleCommand = $Gradle
if (-not (Test-Path $gradleCommand)) {
    $gradleOnPath = Get-Command gradle.bat -ErrorAction SilentlyContinue
    if ($gradleOnPath) {
        $gradleCommand = $gradleOnPath.Source
    }
}

$jdkHome = $null
if ($env:JAVA_HOME -and (Test-Path (Join-Path $env:JAVA_HOME "bin\java.exe"))) {
    $jdkHome = $env:JAVA_HOME
} elseif (Test-Path (Join-Path $DefaultJdk "bin\java.exe")) {
    $jdkHome = $DefaultJdk
}

$sdkHome = $null
if ($env:ANDROID_HOME -and (Test-Path $env:ANDROID_HOME)) {
    $sdkHome = $env:ANDROID_HOME
} elseif (Test-Path $SdkDir) {
    $sdkHome = $SdkDir
}

New-Item -ItemType Directory -Path $RunDir -Force | Out-Null
$transcriptPath = Join-Path $RunDir ("presentation-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".log")
try { Start-Transcript -Path $transcriptPath -Force | Out-Null } catch { }

Write-Host ""
Write-Host "============================================================" -ForegroundColor Magenta
Write-Host " ClassCheck presentation startup" -ForegroundColor Magenta
Write-Host "============================================================" -ForegroundColor Magenta

# ---------------------------------------------------------------------------
# Stack
# ---------------------------------------------------------------------------

Write-Step "1/8  Docker and local Supabase"
Ensure-Docker
Ensure-Supabase

if ($ResetDatabase) {
    Write-Step "2/8  Resetting the demo database"
    Push-Location $BackendDir
    try {
        & npx supabase db reset
        if ($LASTEXITCODE -ne 0) {
            Stop-Script "supabase db reset failed."
        }
    } finally {
        Pop-Location
    }
    docker restart supabase_edge_runtime_classcheck *> $null
    Start-Sleep -Seconds 5
    Write-Ok "Database reset and reseeded."
} else {
    Write-Step "2/8  Keeping the existing database"
    Write-Ok "Existing sessions and attendance were preserved."
}

Write-Step "3/8  Configuring the demo classroom"
Update-Classroom

Write-Step "4/8  Stopping the previous run"
Stop-PreviousRun

Write-Step "5/8  Opening the API tunnel"
$apiTunnel = Start-Tunnel -TargetUrl "http://127.0.0.1:$ApiPort" -LogPath $ApiTunnelLog -Name "API"
if (-not $apiTunnel) {
    Stop-Script "Could not open the API tunnel. Check the internet connection and try again."
}
$apiUrl = $apiTunnel.Url

Write-Step "6/8  Building and starting the portal"
$envPath = Join-Path $PortalDir ".env.local"
if (-not (Test-Path $envPath)) {
    $examplePath = Join-Path $PortalDir ".env.example"
    if (Test-Path $examplePath) {
        Copy-Item $examplePath $envPath
    } else {
        Stop-Script "lecturer-portal\.env.local is missing and there is no .env.example to copy."
    }
}

$envContent = Get-TextFile $envPath
$urlLine = "NEXT_PUBLIC_SUPABASE_URL=$apiUrl"
if ($envContent -match "(?m)^NEXT_PUBLIC_SUPABASE_URL=.*$") {
    $envContent = $envContent -replace "(?m)^NEXT_PUBLIC_SUPABASE_URL=.*$", $urlLine
} else {
    $envContent = $envContent.TrimEnd() + [Environment]::NewLine + $urlLine + [Environment]::NewLine
}
Write-TextFile -Path $envPath -Text $envContent
Write-Ok "Portal API base set to $apiUrl"

$anonKey = Get-EnvValue -Path $envPath -Key "NEXT_PUBLIC_SUPABASE_ANON_KEY"
if (-not $anonKey) {
    Stop-Script "NEXT_PUBLIC_SUPABASE_ANON_KEY is missing from lecturer-portal\.env.local"
}

Build-Portal
$portalProcess = Start-Portal

Write-Step "7/8  Opening the portal tunnel and wiring the QR code"
$portalTunnel = Start-Tunnel -TargetUrl "http://127.0.0.1:$PortalPort" -LogPath $PortalTunnelLog -Name "Portal"
if (-not $portalTunnel) {
    Stop-Script "Could not open the portal tunnel. Check the internet connection and try again."
}
$portalUrl = $portalTunnel.Url
$portalHost = ([System.Uri]$portalUrl).Host

Update-QrBase -PortalUrl $portalUrl
Restart-EdgeRuntime -AnonKey $anonKey

Write-Step "8/8  Building the Android APK"
$downloadApk = $null
if ($SkipApk) {
    Write-Warn "APK build skipped (-SkipApk). The existing APK will reject the new QR host."
} else {
    $downloadApk = Build-Apk -ApiUrl $apiUrl -PortalHost $portalHost
    if ($downloadApk) {
        # next start only picks up new files in public/ after a restart.
        $portalOwner = Get-PortOwner $PortalPort
        if ($portalOwner) {
            Stop-Process -Id $portalOwner -Force -ErrorAction SilentlyContinue
        }
        Stop-Process -Id $portalProcess.NpmProcessId -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 2
        $portalProcess = Start-Portal
    }
}

# ---------------------------------------------------------------------------
# Verify public endpoints
# ---------------------------------------------------------------------------

Write-Step "Checking the public endpoints"
if (-not (Wait-ForHttpStatus -Url "$portalUrl/sign-in" -Expected 200 -TimeoutSeconds 90)) {
    Stop-Script "The public portal did not answer at $portalUrl/sign-in. Check $PortalTunnelLog"
}
Write-Ok "Public portal: $portalUrl/sign-in"

if (-not (Wait-ForHttpStatus -Url "$apiUrl/auth/v1/health" -Expected 200 -TimeoutSeconds 60)) {
    Stop-Script "The public API did not answer at $apiUrl/auth/v1/health. Check $ApiTunnelLog"
}
Write-Ok "Public API: healthy"

if ($downloadApk) {
    if (-not (Wait-ForHttpStatus -Url "$portalUrl/ClassCheck-demo.apk" -Expected 200 -TimeoutSeconds 30)) {
        Write-Warn "The APK download URL is not answering yet. If needed, restart the portal and try again."
    } else {
        Write-Ok "APK download: $portalUrl/ClassCheck-demo.apk"
    }
}

# ---------------------------------------------------------------------------
# Save the process IDs and print the run sheet
# ---------------------------------------------------------------------------

$portalNodeId = Get-PortOwner $PortalPort
@{
    startedAt = (Get-Date).ToString("o")
    portalUrl = $portalUrl
    apiUrl = $apiUrl
    portalNpm = $portalProcess.NpmProcessId
    portalNode = $portalNodeId
    portalTunnel = $portalTunnel.ProcessId
    apiTunnel = $apiTunnel.ProcessId
} | ConvertTo-Json | Set-Content -Path $PidFile -Encoding ASCII

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host " ClassCheck is live" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host ""
Write-Host "  Lecturer portal : $portalUrl" -ForegroundColor White
Write-Host "  Lecturer login  : lecturer@classcheck.demo / ClassCheck#2026" -ForegroundColor Gray
Write-Host "  API             : $apiUrl" -ForegroundColor Gray
if ($downloadApk) {
    Write-Host "  APK download    : $portalUrl/ClassCheck-demo.apk" -ForegroundColor White
} else {
    Write-Host "  APK download    : not rebuilt this run" -ForegroundColor Yellow
}
Write-Host "  Classroom       : $Latitude, $Longitude, radius ${RadiusM} m, accuracy <= ${MaxAccuracyM} m" -ForegroundColor Gray
Write-Host ""
Write-Host "  On the laptop:" -ForegroundColor Cyan
Write-Host "   1. Open the lecturer portal and sign in."
Write-Host "   2. Create a session and choose 'Create and open now'."
Write-Host "   3. Keep this PowerShell window open; the processes are running in the background."
Write-Host ""
Write-Host "  On the phone:" -ForegroundColor Cyan
if ($downloadApk) {
    Write-Host "   1. Open $portalUrl/ClassCheck-demo.apk and install it."
    Write-Host "      Allow 'Install unknown apps' for the browser or Files app when prompted."
    Write-Host "   2. Open ClassCheck, allow location, then scan the QR on the laptop."
} else {
    Write-Host "   1. Scan the QR with the phone camera and use the web check-in page."
}
Write-Host "   3. Use demo.student01 / MIU/SE/DEMO001 for the first check-in."
Write-Host ""
Write-Host "  Important:" -ForegroundColor Yellow
Write-Host "   - Create a fresh session after this script runs. Old QR links point at the old tunnel."
Write-Host "   - QR codes expire after 5 minutes; use 'Refresh code' on the session page."
Write-Host "   - Do not sleep, shut down or disconnect the laptop during the demo."
Write-Host "   - To stop everything: powershell -ExecutionPolicy Bypass -File .\scripts\stop-presentation.ps1"
Write-Host ""

if ($CreateSession) {
    Write-Host "  Opening a demo session..." -ForegroundColor Cyan
    $env:CLASSCHECK_PORTAL_URL = $portalUrl
    $env:CLASSCHECK_RADIUS_M = "$RadiusM"
    $env:CLASSCHECK_MAX_ACCURACY_M = "$MaxAccuracyM"
    Push-Location $PortalDir
    try {
        & node "scripts/new-demo-link.mjs"
    } finally {
        Pop-Location
    }
}

Write-Host "Startup log: $transcriptPath" -ForegroundColor DarkGray
Write-Host ""

try { Stop-Transcript | Out-Null } catch { }
