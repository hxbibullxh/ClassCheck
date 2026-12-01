<#
.SYNOPSIS
Stops the ClassCheck portal and public tunnels started by start-presentation.ps1.

.PARAMETER StopSupabase
Also stops the local Supabase containers. Docker Desktop is left running.

.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\scripts\stop-presentation.ps1

.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\scripts\stop-presentation.ps1 -StopSupabase
#>

[CmdletBinding()]
param(
    [switch]$StopSupabase
)

$ErrorActionPreference = "SilentlyContinue"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$PackageRoot = Split-Path -Parent $ScriptDir
$RunDir = Join-Path $PackageRoot ".run"
$PidFile = Join-Path $RunDir "presentation-pids.json"
$PortalPort = 3000
$ApiPort = 55321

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

Write-Host ""
Write-Host "Stopping ClassCheck presentation processes..." -ForegroundColor Cyan

if (Test-Path $PidFile) {
    try {
        $tracked = Get-Content $PidFile -Raw | ConvertFrom-Json
        # PIDs can be reused after a reboot. Only stop a tracked process when
        # its name and command line still look like the process we started.
        Stop-ExpectedProcess -ProcessId $tracked.portalNpm -Names @("cmd.exe", "node.exe") -CommandLinePattern "lecturer-portal"
        Stop-ExpectedProcess -ProcessId $tracked.portalNode -Names @("node.exe") -CommandLinePattern "lecturer-portal"
        Stop-ExpectedProcess -ProcessId $tracked.portalTunnel -Names @("cloudflared.exe") -CommandLinePattern "127\.0\.0\.1:$PortalPort"
        Stop-ExpectedProcess -ProcessId $tracked.apiTunnel -Names @("cloudflared.exe") -CommandLinePattern "127\.0\.0\.1:$ApiPort"
        Write-Host "  Stopped the matching processes recorded in .run\presentation-pids.json"
    } catch {
        Write-Host "  Could not read the PID file; falling back to port and process checks."
    }
    Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
}

$portalOwner = Get-PortOwner $PortalPort
if ($portalOwner) {
    Stop-Process -Id $portalOwner -Force -ErrorAction SilentlyContinue
    Write-Host "  Freed port $PortalPort"
}

Get-CimInstance Win32_Process -Filter "Name = 'cloudflared.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -match "127\.0\.0\.1:($PortalPort|$ApiPort)" } |
    ForEach-Object {
        Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
        Write-Host "  Stopped cloudflared process $($_.ProcessId)"
    }

if ($StopSupabase) {
    Write-Host "  Stopping local Supabase containers..."
    docker stop supabase_edge_runtime_classcheck supabase_kong_classcheck supabase_rest_classcheck supabase_auth_classcheck supabase_db_classcheck *> $null
}

Write-Host ""
Write-Host "Done. Public URLs from the last run are no longer valid." -ForegroundColor Green
Write-Host ""
