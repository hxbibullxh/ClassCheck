#requires -Version 5.1
<#
.SYNOPSIS
Stops the ClassCheck portal started by start-local.ps1.

.DESCRIPTION
Stops only the Next.js portal process by default. Docker, the local Supabase
containers and the database are left running so the next startup is fast.

Use -StopDocker to also stop the ClassCheck Supabase containers. The database
volume is not deleted.

.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\scripts\stop-local.ps1

.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\scripts\stop-local.ps1 -StopDocker
#>
[CmdletBinding()]
param(
    [switch]$StopDocker
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$PackageRoot = Split-Path -Parent $ScriptDir
$PortalPort = 3000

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

Write-Step "Stopping the ClassCheck portal"

$stopped = $false
$owner = Get-NetTCPConnection -LocalPort $PortalPort -State Listen -ErrorAction SilentlyContinue |
    Select-Object -First 1 -ExpandProperty OwningProcess
if ($owner) {
    $process = Get-CimInstance Win32_Process -Filter "ProcessId = $owner" -ErrorAction SilentlyContinue
    if ($process -and $process.Name -eq "node.exe") {
        Stop-Process -Id $owner -Force -ErrorAction SilentlyContinue
        Write-Ok "Stopped the portal (PID $owner)."
        $stopped = $true
    } else {
        Write-Warn "Port $PortalPort is held by $($process.Name) (PID $owner), not the portal. Leaving it alone."
    }
}

Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -match "lecturer-portal" -and $_.CommandLine -match "next" } |
    ForEach-Object {
        Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
        Write-Ok "Stopped a leftover portal process (PID $($_.ProcessId))."
        $stopped = $true
    }

if (-not $stopped) {
    Write-Ok "The portal was not running."
}

if ($StopDocker) {
    Write-Step "Stopping the ClassCheck Supabase containers"
    foreach ($name in @(
        "supabase_edge_runtime_classcheck",
        "supabase_kong_classcheck",
        "supabase_rest_classcheck",
        "supabase_auth_classcheck",
        "supabase_db_classcheck"
    )) {
        $exists = docker ps -a --format "{{.Names}}" 2>$null | Where-Object { $_ -eq $name }
        if ($exists) {
            docker stop $name *> $null
            Write-Ok "Stopped $name."
        }
    }
    Write-Host "    The database volume was preserved." -ForegroundColor Gray
} else {
    Write-Host ""
    Write-Host "    Docker and the local database are still running." -ForegroundColor Gray
    Write-Host "    Add -StopDocker to stop the ClassCheck containers too." -ForegroundColor Gray
}

Write-Host ""
Write-Host "Done." -ForegroundColor Green
Write-Host ""
