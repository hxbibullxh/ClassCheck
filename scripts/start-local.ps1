#requires -Version 5.1
<#
.SYNOPSIS
Starts ClassCheck for a local phone demo with no internet tunnels.

.DESCRIPTION
Detects the laptop's LAN IP, points Supabase, the portal, the QR base URL and
the Android APK at that IP, builds the portal and APK, starts the local stack,
sets the demo classroom, opens a session, and prints the phone instructions.

The first setup needs the Docker images, npm packages and Gradle caches to be
present. After that, the demo itself runs on the local Wi-Fi with no internet.

.PARAMETER ResetDatabase
Wipes and reseeds the local database. Use only for a clean demo.

.PARAMETER SkipBuild
Reuse the existing Next.js production build instead of rebuilding the portal.

.PARAMETER SkipApk
Do not rebuild the Android APK. The existing APK must already target this LAN IP.

.PARAMETER SkipSession
Start the stack without opening a new attendance session.

.PARAMETER Probe
Run a server-side check-in as demo.student02 after creating the session.

.PARAMETER RefreshLocation
Ignore .run/classroom.json and read Windows Location Services again.

.PARAMETER AllowOnlineBuild
Allow Gradle to use the network if the offline dependency cache is incomplete.

.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1

.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1 -ResetDatabase

.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1 -Latitude 9.0147705 -Longitude 7.585449
#>
[CmdletBinding()]
param(
    [switch]$ResetDatabase,
    [switch]$SkipBuild,
    [switch]$SkipApk,
    [switch]$SkipSession,
    [switch]$Probe,
    [switch]$RefreshLocation,
    [switch]$AllowOnlineBuild,
    [double]$Latitude,
    [double]$Longitude,
    [int]$RadiusM = 1000,
    [int]$MaxAccuracyM = 250,
    [string]$VenueName = "Demo venue - laptop location",
    [string]$LanIp
)

$ErrorActionPreference = "Continue"
$ProgressPreference = "SilentlyContinue"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$PackageRoot = Split-Path -Parent $ScriptDir
$RepoRoot = Split-Path -Parent $PackageRoot
$PortalDir = Join-Path $PackageRoot "lecturer-portal"
$BackendDir = Join-Path $PackageRoot "backend"
$AndroidDir = Join-Path $PackageRoot "android-app"
$RunDir = Join-Path $PackageRoot ".run"
$ToolsDir = Join-Path $RepoRoot ".tools"
$PortalPort = 3000
$ApiPort = 55321
$ClassroomId = "88888888-8888-4888-8888-888888888888"
$CourseId = "66666666-6666-4666-8666-666666666666"

$PortalLog = Join-Path $RunDir "portal.log"
$PortalErrLog = Join-Path $RunDir "portal.err.log"
$PortalBuildLog = Join-Path $RunDir "portal-build.log"
$PortalBuildErrLog = Join-Path $RunDir "portal-build.err.log"
$ApkBuildLog = Join-Path $RunDir "android-build.log"
$ApkBuildErrLog = Join-Path $RunDir "android-build.err.log"
$LocalPidFile = Join-Path $RunDir "local-pids.json"
$ClassroomFile = Join-Path $RunDir "classroom.json"

New-Item -ItemType Directory -Path $RunDir -Force | Out-Null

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

function Fail {
    param([string]$Text)
    Write-Host ""
    Write-Host "ERROR: $Text" -ForegroundColor Red
    Write-Host ""
    exit 1
}

function Get-TextFile {
    param([string]$Path)
    return [System.IO.File]::ReadAllText($Path)
}

function Write-TextFile {
    param([string]$Path, [string]$Text)
    [System.IO.File]::WriteAllText($Path, $Text, (New-Object System.Text.UTF8Encoding($false)))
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

function Set-EnvValue {
    param([string]$Path, [string]$Key, [string]$Value)
    $lines = @(Get-Content -Path $Path)
    $found = $false
    $output = foreach ($line in $lines) {
        if ($line -match "^$([regex]::Escape($Key))=") {
            $found = $true
            "$Key=$Value"
        } else {
            $line
        }
    }
    if (-not $found) {
        $output = @($output) + "$Key=$Value"
    }
    Write-TextFile -Path $Path -Text (($output -join "`r`n") + "`r`n")
}

function Test-DockerReady {
    $previous = $ErrorActionPreference
    $ErrorActionPreference = "SilentlyContinue"
    docker info *> $null
    $code = $LASTEXITCODE
    $ErrorActionPreference = $previous
    return ($code -eq 0)
}

function Ensure-Docker {
    if (Test-DockerReady) {
        Write-Ok "Docker engine is running."
        return
    }

    $desktop = "C:\Program Files\Docker\Docker\Docker Desktop.exe"
    if (-not (Test-Path $desktop)) {
        Fail "Docker Desktop was not found at $desktop. Install it, start it once, then try again."
    }

    Write-Host "    Docker is not running. Starting Docker Desktop..." -ForegroundColor Yellow
    Start-Process -FilePath $desktop | Out-Null

    $deadline = (Get-Date).AddMinutes(5)
    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Seconds 3
        if (Test-DockerReady) {
            Write-Ok "Docker engine is ready."
            return
        }
    }

    Fail "Docker did not become ready within 5 minutes. Open Docker Desktop, wait for 'Engine running', then run this script again."
}

function Ensure-Supabase {
    $all = @(docker ps -a --format "{{.Names}}")
    if ($all -notcontains "supabase_db_classcheck") {
        Write-Host "    First run: creating the local Supabase stack. This can take a few minutes..." -ForegroundColor Yellow
        Push-Location $BackendDir
        try {
            & $Supabase start
            if ($LASTEXITCODE -ne 0) {
                Fail "supabase start failed. See the output above."
            }
        } finally {
            Pop-Location
        }
    } else {
        $running = @(docker ps --format "{{.Names}}")
        foreach ($name in @(
            "supabase_db_classcheck",
            "supabase_auth_classcheck",
            "supabase_rest_classcheck",
            "supabase_kong_classcheck",
            "supabase_edge_runtime_classcheck"
        )) {
            if ($all -contains $name -and $running -notcontains $name) {
                Write-Host "    Starting $name..."
                docker start $name *> $null
                Start-Sleep -Seconds 1
            }
        }
    }

    $running = @(docker ps --format "{{.Names}}")
    if ($running -notcontains "supabase_edge_runtime_classcheck") {
        Write-Host "    Starting supabase_edge_runtime_classcheck..."
        docker start supabase_edge_runtime_classcheck *> $null
        Start-Sleep -Seconds 3
    }

    Write-Host "    Waiting for the local API..."
    $deadline = (Get-Date).AddSeconds(120)
    while ((Get-Date) -lt $deadline) {
        try {
            $response = Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:$ApiPort/auth/v1/health" -TimeoutSec 8
            if ($response.StatusCode -eq 200) {
                Write-Ok "Local API is healthy."
                return
            }
        } catch {
            # Keep waiting until the deadline.
        }
        Start-Sleep -Seconds 2
    }

    Fail "The local Supabase API did not become healthy on port $ApiPort. Check Docker Desktop and run 'docker ps'."
}

function Get-LanIp {
    $candidates = @(Get-NetIPConfiguration | Where-Object {
        $_.IPv4DefaultGateway -ne $null -and
        $_.NetAdapter.Status -eq "Up" -and
        $_.IPv4Address -and
        (@($_.IPv4Address.IPAddress) | Where-Object { $_ -notlike "169.254.*" }).Count -gt 0
    })

    $wifi = $candidates | Where-Object { $_.InterfaceAlias -match "Wi-Fi|Wireless|WLAN" } | Select-Object -First 1
    $chosen = $null
    if ($wifi) {
        $chosen = $wifi
    } else {
        $chosen = $candidates | Select-Object -First 1
    }

    if (-not $chosen) {
        Fail "No active LAN IPv4 address found. Connect the laptop to Wi-Fi, then try again."
    }

    $address = @($chosen.IPv4Address.IPAddress) | Where-Object { $_ -notlike "169.254.*" } | Select-Object -First 1
    if (-not $address) {
        Fail "The active network has no usable IPv4 address."
    }
    return [string]$address
}

function Get-NetworkCidr {
    param([string]$Ip, [int]$Prefix)
    $bytes = [System.Net.IPAddress]::Parse($Ip).GetAddressBytes()
    [array]::Reverse($bytes)
    $ipNumber = [BitConverter]::ToUInt32($bytes, 0)

    $mask = [uint32]0
    for ($i = 0; $i -lt $Prefix; $i++) {
        $mask = $mask -bor ([uint32]1 -shl (31 - $i))
    }

    $networkNumber = $ipNumber -band $mask
    $networkBytes = [BitConverter]::GetBytes($networkNumber)
    [array]::Reverse($networkBytes)
    $network = ([System.Net.IPAddress]::new($networkBytes)).ToString()
    return "$network/$Prefix"
}

function Ensure-Firewall {
    param([string]$Ip)
    $address = Get-NetIPAddress -IPAddress $Ip -AddressFamily IPv4 -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $address) {
        Write-Warn "Could not read the LAN prefix for $Ip; skipping firewall rules."
        return
    }

    $cidr = Get-NetworkCidr -Ip $Ip -Prefix ([int]$address.PrefixLength)
    foreach ($rule in @(
        @{ Name = "ClassCheck LAN Portal"; Port = $PortalPort },
        @{ Name = "ClassCheck LAN API"; Port = $ApiPort }
    )) {
        try {
            $existing = Get-NetFirewallRule -DisplayName $rule.Name -ErrorAction SilentlyContinue
            if ($existing) {
                Remove-NetFirewallRule -DisplayName $rule.Name -ErrorAction SilentlyContinue
            }
            New-NetFirewallRule -DisplayName $rule.Name -Direction Inbound -Action Allow -Protocol TCP -LocalPort $rule.Port -RemoteAddress $cidr -Profile Any -ErrorAction Stop | Out-Null
            Write-Ok "Firewall: $($rule.Name) allows $cidr to port $($rule.Port)."
        } catch {
            Write-Warn "Could not create firewall rule '$($rule.Name)'. Run this script as Administrator if the phone cannot connect."
        }
    }
}

function Get-SupabaseAnonKey {
    Push-Location $BackendDir
    try {
        $output = & $Supabase status -o env 2>&1
        $line = $output | Select-String -Pattern "^ANON_KEY=" | Select-Object -First 1
        if (-not $line) {
            $line = $output | Select-String -Pattern "ANON_KEY=" | Select-Object -First 1
        }
        if ($line) {
            $key = ($line.Line -split "=", 2)[1].Trim().Trim('"')
            if ($key) {
                return $key
            }
        }
    } finally {
        Pop-Location
    }
    return $null
}

function Ensure-PortalEnv {
    param([string]$Ip)
    $envPath = Join-Path $PortalDir ".env.local"
    if (-not (Test-Path $envPath)) {
        $examplePath = Join-Path $PortalDir ".env.example"
        if (Test-Path $examplePath) {
            Copy-Item $examplePath $envPath
        } else {
            Fail "lecturer-portal\.env.local is missing and there is no .env.example to copy."
        }
    }

    $anonKey = Get-EnvValue -Path $envPath -Key "NEXT_PUBLIC_SUPABASE_ANON_KEY"
    if (-not $anonKey -or $anonKey -match "YOUR_") {
        $anonKey = Get-SupabaseAnonKey
        if (-not $anonKey) {
            Fail "Could not read the local Supabase anon key. Run 'npx supabase status -o env' in backend, then try again."
        }
        Set-EnvValue -Path $envPath -Key "NEXT_PUBLIC_SUPABASE_ANON_KEY" -Value $anonKey
    }

    Set-EnvValue -Path $envPath -Key "NEXT_PUBLIC_SUPABASE_URL" -Value "http://${Ip}:$ApiPort"
    Set-EnvValue -Path $envPath -Key "NEXT_PUBLIC_CLASSCHECK_BASE_URL" -Value "http://${Ip}:$PortalPort"
    Set-EnvValue -Path $envPath -Key "NEXT_PUBLIC_CLASSCHECK_DEMO" -Value "true"
    Write-Ok "Portal API base set to http://${Ip}:$ApiPort."
    return $anonKey
}

function Update-QrBase {
    param([string]$Ip)
    $qrPath = Join-Path $BackendDir "supabase\functions\_shared\qr.ts"
    $content = Get-TextFile -Path $qrPath
    $newBase = "http://${Ip}:$PortalPort/check-in"
    $pattern = '(?m)^(\s*)"https?://[^"]*/check-in";\s*$'

    if ($content -notmatch $pattern) {
        Fail "Could not find the QR base URL line in $qrPath"
    }

    $updated = $content -replace $pattern, ('$1"' + $newBase + '";')
    if ($updated -eq $content) {
        if ($content -match [regex]::Escape($newBase)) {
            Write-Ok "QR links already point to $newBase."
            return
        }
        Fail "The QR base URL was not updated in $qrPath"
    }

    Write-TextFile -Path $qrPath -Text $updated
    Write-Ok "QR links now point to $newBase."
}

function Update-AndroidConfig {
    param([string]$Ip)
    $localProps = Join-Path $AndroidDir "local.properties"
    if (-not (Test-Path $localProps)) {
        Write-TextFile -Path $localProps -Text ""
    }

    $lines = @(Get-Content -Path $localProps)
    $foundUrl = $false
    $foundHosts = $false
    $output = foreach ($line in $lines) {
        if ($line -match "^classcheck\.supabaseUrl=") {
            $foundUrl = $true
            "classcheck.supabaseUrl=http://${Ip}:$ApiPort"
        } elseif ($line -match "^classcheck\.checkInHosts=") {
            $foundHosts = $true
            "classcheck.checkInHosts=$Ip,localhost,127.0.0.1,10.0.2.2"
        } else {
            $line
        }
    }
    if (-not $foundUrl) {
        $output = @($output) + "classcheck.supabaseUrl=http://${Ip}:$ApiPort"
    }
    if (-not $foundHosts) {
        $output = @($output) + "classcheck.checkInHosts=$Ip,localhost,127.0.0.1,10.0.2.2"
    }
    Write-TextFile -Path $localProps -Text (($output -join "`r`n") + "`r`n")

    $xmlPath = Join-Path $AndroidDir "app\src\main\res\xml\network_security_config.xml"
    $xml = Get-TextFile -Path $xmlPath
    $block = @"
    <domain-config cleartextTrafficPermitted="true">
        <domain includeSubdomains="false">10.0.2.2</domain>
        <domain includeSubdomains="false">$Ip</domain>
        <domain includeSubdomains="false">localhost</domain>
        <domain includeSubdomains="false">127.0.0.1</domain>
    </domain-config>
"@
    $pattern = '(?s)<domain-config cleartextTrafficPermitted="true">.*?</domain-config>'
    if ($xml -notmatch $pattern) {
        Fail "Could not find the cleartext domain-config block in $xmlPath"
    }
    $updated = $xml -replace $pattern, $block
    Write-TextFile -Path $xmlPath -Text $updated
    Write-Ok "Android APK will call http://${Ip}:$ApiPort and accept its QR host over HTTP."
}

function Invoke-Logged {
    param(
        [string]$FilePath,
        [string[]]$Arguments,
        [string]$WorkingDirectory,
        [string]$OutLog,
        [string]$ErrLog
    )
    Remove-Item $OutLog, $ErrLog -Force -ErrorAction SilentlyContinue
    Push-Location $WorkingDirectory
    $previous = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        $output = & $FilePath @Arguments 2>&1
        $exitCode = $LASTEXITCODE
        $output | Set-Content -Path $OutLog -Encoding UTF8
    } finally {
        $ErrorActionPreference = $previous
        Pop-Location
    }
    return $exitCode
}

function Build-Portal {
    if (-not (Test-Path (Join-Path $PortalDir "node_modules"))) {
        Fail "lecturer-portal\node_modules is missing. Run 'npm ci' in lecturer-portal once while online, then try again."
    }

    Write-Step "Building the portal"
    $exitCode = Invoke-Logged -FilePath $Npm -Arguments @("run", "build") -WorkingDirectory $PortalDir -OutLog $PortalBuildLog -ErrLog $PortalBuildErrLog
    if (Test-Path $PortalBuildLog) {
        Get-Content $PortalBuildLog -Tail 15 | ForEach-Object { Write-Host "    $_" }
    }
    if ($exitCode -ne 0) {
        if (Test-Path $PortalBuildErrLog) {
            Get-Content $PortalBuildErrLog -Tail 40 | ForEach-Object { Write-Host "    $_" }
        }
        Fail "The portal build failed. See $PortalBuildLog and $PortalBuildErrLog."
    }
    Write-Ok "Portal build finished."
}

function Stop-PortalProcess {
    $owner = Get-NetTCPConnection -LocalPort $PortalPort -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty OwningProcess
    if ($owner) {
        $process = Get-CimInstance Win32_Process -Filter "ProcessId = $owner" -ErrorAction SilentlyContinue
        if ($process -and $process.Name -eq "node.exe") {
            Stop-Process -Id $owner -Force -ErrorAction SilentlyContinue
            Start-Sleep -Seconds 2
        } else {
            Fail "Port $PortalPort is in use by $($process.Name) (PID $owner), not the ClassCheck portal."
        }
    }

    Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -match "lecturer-portal" -and $_.CommandLine -match "next" } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Seconds 1
}

function Start-Portal {
    Stop-PortalProcess
    Remove-Item $PortalLog, $PortalErrLog -Force -ErrorAction SilentlyContinue
    $process = Start-Process -FilePath $Npm -ArgumentList @("run", "start") -WorkingDirectory $PortalDir -RedirectStandardOutput $PortalLog -RedirectStandardError $PortalErrLog -WindowStyle Hidden -PassThru
    $deadline = (Get-Date).AddSeconds(90)
    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Seconds 2
        try {
            $response = Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:$PortalPort/sign-in" -TimeoutSec 8
            if ($response.StatusCode -eq 200) {
                Write-Ok "Portal is running on http://127.0.0.1:$PortalPort."
                return $process
            }
        } catch {
            # Keep waiting.
        }
    }
    if (Test-Path $PortalErrLog) {
        Get-Content $PortalErrLog -Tail 30 | ForEach-Object { Write-Host "    $_" }
    }
    Fail "The portal did not start on port $PortalPort."
}

function Restart-EdgeRuntime {
    param([string]$AnonKey)
    Write-Step "Restarting the edge functions"
    docker restart supabase_edge_runtime_classcheck *> $null
    Start-Sleep -Seconds 5
    $probe = "http://127.0.0.1:$ApiPort/functions/v1/get-session-preview?session_id=12345678-1234-4234-8234-123456789012&token=" + ("A" * 43)
    $headers = @{ apikey = $AnonKey; Authorization = "Bearer $AnonKey" }

    for ($attempt = 1; $attempt -le 3; $attempt++) {
        for ($i = 0; $i -lt 20; $i++) {
            try {
                $response = Invoke-WebRequest -UseBasicParsing -Uri $probe -Headers $headers -TimeoutSec 10
                if ($response.StatusCode -eq 422) {
                    Write-Ok "Edge functions are ready."
                    return
                }
            } catch {
                $response = $_.Exception.Response
                if ($response -and [int]$response.StatusCode -eq 422) {
                    Write-Ok "Edge functions are ready."
                    return
                }
            }
            Start-Sleep -Seconds 2
        }
        Write-Warn "Edge runtime did not answer correctly. Restarting it again..."
        docker restart supabase_edge_runtime_classcheck *> $null
        Start-Sleep -Seconds 5
    }

    Fail "The Edge Functions container is not responding. Run 'docker restart supabase_edge_runtime_classcheck' and try again."
}

function Build-Apk {
    if (-not $Gradle) {
        Fail "Gradle was not found. Install Gradle 8.13+ or place it under .tools\gradle-9.5.1."
    }
    if (-not $JdkHome) {
        Fail "No JDK found. Set JAVA_HOME to JDK 21+ and try again."
    }
    if (-not $SdkHome) {
        Fail "Android SDK not found. Set ANDROID_HOME or install the SDK under .tools\.android-sdk."
    }

    Write-Step "Building the Android APK (offline)"
    $env:JAVA_HOME = $JdkHome
    $env:ANDROID_HOME = $SdkHome
    $env:ANDROID_SDK_ROOT = $SdkHome

    $gradleArguments = @(":app:testDebugUnitTest", ":app:assembleDebug", "--console=plain")
    if (-not $AllowOnlineBuild) {
        $gradleArguments = @(":app:testDebugUnitTest", ":app:assembleDebug", "--offline", "--console=plain")
    }

    $exitCode = Invoke-Logged -FilePath $Gradle -Arguments $gradleArguments -WorkingDirectory $AndroidDir -OutLog $ApkBuildLog -ErrLog $ApkBuildErrLog
    if (Test-Path $ApkBuildLog) {
        Get-Content $ApkBuildLog -Tail 15 | ForEach-Object { Write-Host "    $_" }
    }
    if ($exitCode -ne 0) {
        if (Test-Path $ApkBuildErrLog) {
            Get-Content $ApkBuildErrLog -Tail 40 | ForEach-Object { Write-Host "    $_" }
        }
        Fail "The Android build failed. Run once with -AllowOnlineBuild if the Gradle cache is incomplete."
    }

    $apk = Join-Path $AndroidDir "app\build\outputs\apk\debug\app-debug.apk"
    if (-not (Test-Path $apk)) {
        Fail "The Android build succeeded but no APK was found at $apk."
    }

    $rootApk = Join-Path $PackageRoot "ClassCheck-1.0.0-demo-debug.apk"
    $publicDir = Join-Path $PortalDir "public"
    New-Item -ItemType Directory -Path $publicDir -Force | Out-Null
    Copy-Item $apk $rootApk -Force
    Copy-Item $apk (Join-Path $publicDir "ClassCheck-demo.apk") -Force
    $hash = (Get-FileHash $rootApk -Algorithm SHA256).Hash
    Write-Ok "APK built ($((Get-Item $rootApk).Length) bytes). SHA-256: $hash"
}

function Update-Classroom {
    param([string]$Ip)
    $latitudeText = $Latitude.ToString([System.Globalization.CultureInfo]::InvariantCulture)
    $longitudeText = $Longitude.ToString([System.Globalization.CultureInfo]::InvariantCulture)
    $venueText = $VenueName.Replace("'", "''")
    $sql = "update public.classrooms set building = '$venueText', latitude = $latitudeText, longitude = $longitudeText, default_radius_m = $RadiusM, max_accuracy_m = $MaxAccuracyM where id = '$ClassroomId';"

    $output = docker exec -e PGPASSWORD=postgres supabase_db_classcheck psql -U postgres -d postgres -t -A -c $sql 2>&1
    if ($LASTEXITCODE -ne 0) {
        Fail "Could not update the demo classroom: $($output -join ' ')"
    }
    if (($output -join " ") -notmatch "UPDATE 1") {
        Fail "The demo classroom row was not found. Reset the database and try again."
    }
    Write-Ok "Classroom set to $Latitude, $Longitude (radius ${RadiusM} m, accuracy <= ${MaxAccuracyM} m)."
}

function Get-WindowsClassroom {
    Add-Type -AssemblyName System.Device
    $watcher = [System.Device.Location.GeoCoordinateWatcher]::new(
        [System.Device.Location.GeoPositionAccuracy]::High
    )
    $watcher.MovementThreshold = 0
    $watcher.Start()
    try {
        $deadline = (Get-Date).AddSeconds(35)
        while ((Get-Date) -lt $deadline) {
            if (
                $watcher.Status -eq [System.Device.Location.GeoPositionStatus]::Ready -and
                -not $watcher.Position.Location.IsUnknown
            ) {
                break
            }
            Start-Sleep -Milliseconds 500
        }
        $loc = $watcher.Position.Location
        if (-not $loc -or $loc.IsUnknown) {
            return $null
        }
        return [pscustomobject]@{
            latitude    = [math]::Round([double]$loc.Latitude, 7)
            longitude   = [math]::Round([double]$loc.Longitude, 7)
            accuracy_m  = [math]::Round([double]$loc.HorizontalAccuracy, 1)
            captured_at = (Get-Date).ToUniversalTime().ToString("o")
            source      = "windows-location-services"
        }
    } finally {
        $watcher.Stop()
    }
}

function Resolve-Classroom {
    $hasLatitude = [bool]$script:LatitudeProvided
    $hasLongitude = [bool]$script:LongitudeProvided
    if ($hasLatitude -ne $hasLongitude) {
        Fail "Pass both -Latitude and -Longitude, or neither."
    }

    if ($hasLatitude -and $hasLongitude) {
        $classroom = [pscustomobject]@{
            latitude    = $Latitude
            longitude   = $Longitude
            accuracy_m  = $null
            captured_at = (Get-Date).ToUniversalTime().ToString("o")
            source      = "command-line"
        }
    } elseif (-not $RefreshLocation -and (Test-Path $ClassroomFile)) {
        try {
            $classroom = Get-Content -Path $ClassroomFile -Raw | ConvertFrom-Json
            Write-Ok "Using saved classroom location from $ClassroomFile."
        } catch {
            $classroom = $null
        }
    }

    if (-not $classroom) {
        Write-Host "    Reading Windows Location Services..." -ForegroundColor Yellow
        $classroom = Get-WindowsClassroom
    }

    if (-not $classroom) {
        Fail "No classroom location. Run '.\scripts\locate-windows.ps1 -Save', or pass -Latitude and -Longitude."
    }

    $script:Latitude = [double]$classroom.latitude
    $script:Longitude = [double]$classroom.longitude
    if ($script:Latitude -lt -90 -or $script:Latitude -gt 90) {
        Fail "Latitude must be between -90 and 90."
    }
    if ($script:Longitude -lt -180 -or $script:Longitude -gt 180) {
        Fail "Longitude must be between -180 and 180."
    }

    $classroom | ConvertTo-Json | Set-Content -Path $ClassroomFile -Encoding UTF8
    Write-Ok "Classroom source: $($classroom.source)."
}

function Create-DemoSession {
    param([string]$Ip)
    Write-Step "Opening a fresh demo session"
    $env:CLASSCHECK_PORTAL_URL = "http://${Ip}:$PortalPort"
    $env:CLASSCHECK_RADIUS_M = "$RadiusM"
    $env:CLASSCHECK_MAX_ACCURACY_M = "$MaxAccuracyM"

    Push-Location $PortalDir
    try {
        $output = & node "scripts/new-demo-link.mjs" 2>&1
        $text = $output | Out-String
    } finally {
        Pop-Location
    }

    Write-Host $text
    $link = [regex]::Match($text, "Student check-in\s*:\s*(\S+)").Groups[1].Value
    $register = [regex]::Match($text, "Lecturer register\s*:\s*(\S+)").Groups[1].Value
    if (-not $link) {
        Fail "Session creation did not return a student check-in link."
    }
    return [pscustomobject]@{
        Text     = $text
        Link     = $link
        Register = $register
    }
}

function Verify-Endpoints {
    param([string]$Ip, [string]$AnonKey, [object]$Session)
    Write-Step "Checking the local endpoints"

    $checks = @(
        @{ Name = "Portal (local)"; Url = "http://127.0.0.1:$PortalPort/sign-in"; Method = "Head" },
        @{ Name = "Portal (LAN)"; Url = "http://${Ip}:$PortalPort/sign-in"; Method = "Head" },
        @{ Name = "APK download"; Url = "http://${Ip}:$PortalPort/ClassCheck-demo.apk"; Method = "Head" },
        @{ Name = "API (LAN)"; Url = "http://${Ip}:$ApiPort/auth/v1/health"; Method = "Get" }
    )

    foreach ($check in $checks) {
        try {
            $response = Invoke-WebRequest -UseBasicParsing -Uri $check.Url -Method $check.Method -TimeoutSec 15
            if ($response.StatusCode -eq 200) {
                Write-Ok "$($check.Name): 200"
            } else {
                Write-Warn "$($check.Name): $($response.StatusCode)"
            }
        } catch {
            Write-Warn "$($check.Name): $($_.Exception.Message)"
        }
    }

    if ($Session) {
        $token = [regex]::Match($Session.Link, "token=([^&]+)").Groups[1].Value
        $sessionId = [regex]::Match($Session.Link, "session=([0-9a-f-]+)").Groups[1].Value
        $previewUrl = "http://127.0.0.1:$ApiPort/functions/v1/get-session-preview?session_id=$sessionId&token=$token"
        $previewStatus = curl.exe -sS -o "$env:TEMP\classcheck-preview.json" -w "%{http_code}" $previewUrl -H "apikey: $AnonKey" -H "Authorization: Bearer $AnonKey" -H "Accept: application/json" --max-time 30
        if ($previewStatus -eq "200") {
            Write-Ok "Session preview: 200"
        } else {
            Write-Warn "Session preview: $previewStatus"
        }
    }
}

function Write-RunSheet {
    param([string]$Ip, [object]$Session)
    $apkPath = Join-Path $PackageRoot "ClassCheck-1.0.0-demo-debug.apk"
    $apkHash = if (Test-Path $apkPath) { (Get-FileHash $apkPath -Algorithm SHA256).Hash } else { "not built" }
    $register = if ($Session) { $Session.Register } else { "not created" }
    $link = if ($Session) { $Session.Link } else { "not created" }
    $sessionId = if ($Session) { [regex]::Match($Session.Link, "session=([0-9a-f-]+)").Groups[1].Value } else { "not created" }

    @"
ClassCheck local demo - $(Get-Date -Format 'yyyy-MM-dd HH:mm')

Portal (laptop + phone): http://${Ip}:$PortalPort
Sign in:                 lecturer@classcheck.demo / ClassCheck#2026
Register:                $register
Student link:            $link
APK download:            http://${Ip}:$PortalPort/ClassCheck-demo.apk
APK SHA256:              $apkHash
Session:                 $sessionId
Classroom:               $VenueName
Coordinates:             $Latitude, $Longitude
Radius:                  $RadiusM m
Max accuracy:            $MaxAccuracyM m
QR token:                expires about 5 minutes after creation
"@ | Set-Content -Path (Join-Path $RunDir "CURRENT_DEMO.txt") -Encoding UTF8

    @{
        startedAt = (Get-Date).ToString("o")
        lanIp = $Ip
        portalUrl = "http://${Ip}:$PortalPort"
        apiUrl = "http://${Ip}:$ApiPort"
        sessionId = $sessionId
        register = $register
        studentLink = $link
        classroom = @{
            latitude = $Latitude
            longitude = $Longitude
            radiusM = $RadiusM
            maxAccuracyM = $MaxAccuracyM
        }
    } | ConvertTo-Json -Depth 4 | Set-Content -Path $LocalPidFile -Encoding ASCII

    Write-Host ""
    Write-Host "============================================================" -ForegroundColor Green
    Write-Host " ClassCheck is running locally - no internet tunnels" -ForegroundColor Green
    Write-Host "============================================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "  Laptop portal : http://${Ip}:$PortalPort" -ForegroundColor White
    Write-Host "  Lecturer login: lecturer@classcheck.demo / ClassCheck#2026" -ForegroundColor Gray
    Write-Host "  APK download  : http://${Ip}:$PortalPort/ClassCheck-demo.apk" -ForegroundColor White
    Write-Host "  Classroom     : $Latitude, $Longitude, radius ${RadiusM} m, accuracy <= ${MaxAccuracyM} m" -ForegroundColor Gray
    Write-Host ""
    if ($Session) {
        Write-Host "  Register page : $($Session.Register)" -ForegroundColor White
        Write-Host "  Student link  : $($Session.Link)" -ForegroundColor Gray
    }
    Write-Host ""
    Write-Host "  On the phone:" -ForegroundColor Cyan
    Write-Host "   1. Connect to the same Wi-Fi as the laptop."
    Write-Host "   2. Open the APK download link and install it."
    Write-Host "   3. On the laptop, open the register page, sign in, and press Refresh code."
    Write-Host "   4. Scan the QR with the app; use demo.student01 / MIU/SE/DEMO001."
    Write-Host "   5. Allow Location and Precise Location, then check in."
    Write-Host ""
    Write-Host "  Stop with: powershell -ExecutionPolicy Bypass -File .\scripts\stop-local.ps1" -ForegroundColor DarkGray
    Write-Host "  Run sheet: $((Join-Path $RunDir 'CURRENT_DEMO.txt'))" -ForegroundColor DarkGray
    Write-Host ""
}

function Invoke-ProbeCheckIn {
    param([string]$AnonKey, [object]$Session)
    if (-not $Session) {
        Write-Warn "No session to probe."
        return
    }

    Write-Step "Running a server-side probe check-in as demo.student02"
    $token = [regex]::Match($Session.Link, "token=([^&]+)").Groups[1].Value
    $sessionId = [regex]::Match($Session.Link, "session=([0-9a-f-]+)").Groups[1].Value
    $now = (Get-Date).ToUniversalTime().ToString("o")
    $body = @{
        session_id = $sessionId
        qr_token = $token
        username = "demo.student02"
        registration_number = "MIU/SE/DEMO002"
        location = @{
            latitude = $Latitude
            longitude = $Longitude
            accuracy_m = 10
            captured_at = $now
        }
        idempotency_key = [guid]::NewGuid().ToString()
    } | ConvertTo-Json -Depth 5

    $bodyPath = Join-Path $RunDir "probe-checkin.json"
    $resultPath = Join-Path $RunDir "probe-checkin-response.json"
    Set-Content -Path $bodyPath -Value $body -Encoding UTF8

    $status = curl.exe -sS -o $resultPath -w "%{http_code}" -X POST "http://127.0.0.1:$ApiPort/functions/v1/check-in" -H "apikey: $AnonKey" -H "Authorization: Bearer $AnonKey" -H "Content-Type: application/json" --data-binary "@$bodyPath" --max-time 30
    $responseBody = if (Test-Path $resultPath) { Get-Content $resultPath -Raw } else { "" }
    if ($status -eq "201") {
        Write-Ok "Probe check-in: 201 RECORDED"
    } else {
        Write-Warn "Probe check-in: $status $responseBody"
    }
}

# ---------------------------------------------------------------------------
# Preflight
# ---------------------------------------------------------------------------

if ($RadiusM -lt 10 -or $RadiusM -gt 1000) {
    Fail "RadiusM must be between 10 and 1000 metres."
}
if ($MaxAccuracyM -lt 5 -or $MaxAccuracyM -gt 250) {
    Fail "MaxAccuracyM must be between 5 and 250 metres."
}

$LatitudeProvided = $PSBoundParameters.ContainsKey("Latitude")
$LongitudeProvided = $PSBoundParameters.ContainsKey("Longitude")
if ($LatitudeProvided -ne $LongitudeProvided) {
    Fail "Pass both -Latitude and -Longitude, or neither."
}

$Supabase = $null
if ($env:SUPABASE_CLI_PATH -and (Test-Path $env:SUPABASE_CLI_PATH)) {
    $Supabase = $env:SUPABASE_CLI_PATH
}
if (-not $Supabase) {
    $supabaseCommand = Get-Command supabase.cmd -ErrorAction SilentlyContinue
    if (-not $supabaseCommand) {
        $supabaseCommand = Get-Command supabase.exe -ErrorAction SilentlyContinue
    }
    if ($supabaseCommand) {
        $Supabase = $supabaseCommand.Source
    }
}
if (-not $Supabase) {
    $cached = Get-ChildItem (Join-Path $env:LOCALAPPDATA "npm-cache\_npx") -Recurse -Filter "supabase.cmd" -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($cached) {
        $Supabase = $cached.FullName
    }
}
if (-not $Supabase) {
    Fail "Supabase CLI was not found. While online, run 'npx supabase --version' once, or set SUPABASE_CLI_PATH."
}

$Npm = (Get-Command npm.cmd -ErrorAction SilentlyContinue).Source
if (-not $Npm) {
    Fail "npm.cmd was not found. Install Node.js 20+ and reopen PowerShell."
}

$Gradle = $null
foreach ($candidate in @(
    (Join-Path $ToolsDir "gradle-9.5.1\bin\gradle.bat"),
    (Join-Path $ToolsDir "gradle\bin\gradle.bat")
)) {
    if (Test-Path $candidate) {
        $Gradle = $candidate
        break
    }
}
if (-not $Gradle) {
    $gradleCommand = Get-Command gradle.bat -ErrorAction SilentlyContinue
    if ($gradleCommand) {
        $Gradle = $gradleCommand.Source
    }
}

$JdkHome = $null
if ($env:JAVA_HOME -and (Test-Path (Join-Path $env:JAVA_HOME "bin\java.exe"))) {
    $JdkHome = $env:JAVA_HOME
} elseif (Test-Path "C:\Program Files\Amazon Corretto\jdk25.0.4_10\bin\java.exe") {
    $JdkHome = "C:\Program Files\Amazon Corretto\jdk25.0.4_10"
} else {
    $javaCommand = Get-Command java.exe -ErrorAction SilentlyContinue
    if ($javaCommand) {
        $JdkHome = Split-Path -Parent (Split-Path -Parent $javaCommand.Source)
    }
}

$SdkHome = $null
if ($env:ANDROID_HOME -and (Test-Path $env:ANDROID_HOME)) {
    $SdkHome = $env:ANDROID_HOME
} elseif ($env:ANDROID_SDK_ROOT -and (Test-Path $env:ANDROID_SDK_ROOT)) {
    $SdkHome = $env:ANDROID_SDK_ROOT
} elseif (Test-Path (Join-Path $ToolsDir ".android-sdk")) {
    $SdkHome = Join-Path $ToolsDir ".android-sdk"
}

if (-not $SkipApk) {
    if (-not $Gradle) {
        Fail "Gradle was not found. Install Gradle 8.13+ or place it under .tools\gradle-9.5.1, then try again."
    }
    if (-not $JdkHome) {
        Fail "No JDK found. Set JAVA_HOME to JDK 21+ and try again."
    }
    if (-not $SdkHome) {
        Fail "Android SDK not found. Set ANDROID_HOME or install the SDK under .tools\.android-sdk."
    }
}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Magenta
Write-Host " ClassCheck local startup" -ForegroundColor Magenta
Write-Host "============================================================" -ForegroundColor Magenta

# ---------------------------------------------------------------------------
# Stack
# ---------------------------------------------------------------------------

Write-Step "1/8  Docker and local Supabase"
Ensure-Docker
Ensure-Supabase

if (-not $LanIp) {
    $LanIp = Get-LanIp
}
Write-Ok "LAN IP: $LanIp"

if ($ResetDatabase) {
    Write-Step "2/8  Resetting the demo database"
    Push-Location $BackendDir
    try {
        & $Supabase db reset
        if ($LASTEXITCODE -ne 0) {
            Fail "supabase db reset failed."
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

Write-Step "3/8  Configuring the classroom and LAN access"
Resolve-Classroom
Ensure-Firewall -Ip $LanIp

# ---------------------------------------------------------------------------
# Build and run
# ---------------------------------------------------------------------------

Write-Step "4/8  Configuring the portal, QR base and Android host"
$anonKey = Ensure-PortalEnv -Ip $LanIp
Update-QrBase -Ip $LanIp
Update-AndroidConfig -Ip $LanIp

Write-Step "5/8  Building and starting the portal"
if ($SkipBuild) {
    Write-Warn "Skipping the portal build (-SkipBuild)."
} else {
    Build-Portal
}
$portalProcess = Start-Portal
Restart-EdgeRuntime -AnonKey $anonKey

Write-Step "6/8  Building the Android APK"
if ($SkipApk) {
    Write-Warn "Skipping the APK build (-SkipApk). The installed APK must already target $LanIp."
} else {
    Build-Apk
    Write-Host "    Restarting the portal so the new APK is downloadable..." -ForegroundColor Gray
    $portalProcess = Start-Portal
}

Write-Step "7/8  Setting the classroom"
Update-Classroom -Ip $LanIp

Write-Step "8/8  Opening a session and verifying"
$session = $null
if ($SkipSession) {
    Write-Warn "Skipping session creation (-SkipSession)."
} else {
    $session = Create-DemoSession -Ip $LanIp
}

Verify-Endpoints -Ip $LanIp -AnonKey $anonKey -Session $session
Write-RunSheet -Ip $LanIp -Session $session

if ($Probe) {
    Invoke-ProbeCheckIn -AnonKey $anonKey -Session $session
}

Write-Host "Startup complete." -ForegroundColor Green
Write-Host ""
