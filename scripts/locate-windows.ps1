#requires -Version 5.1
<#
.SYNOPSIS
Reads the laptop's Windows Location Services fix.

.DESCRIPTION
The laptop has no GPS. Windows can still provide a Wi-Fi-based position.
This helper reads one fix, prints latitude/longitude/accuracy, and can save
the result to .run/classroom.json for start-local.ps1.

.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\scripts\locate-windows.ps1

.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\scripts\locate-windows.ps1 -Save
#>
[CmdletBinding()]
param(
    [switch]$Save,
    [switch]$Json
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$PackageRoot = Split-Path -Parent $ScriptDir
$RunDir = Join-Path $PackageRoot ".run"
New-Item -ItemType Directory -Path $RunDir -Force | Out-Null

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
        throw "Windows Location Services did not return a fix. Turn on Settings > Privacy & security > Location, connect to Wi-Fi, then try again."
    }

    $result = [pscustomobject]@{
        latitude    = [math]::Round([double]$loc.Latitude, 7)
        longitude   = [math]::Round([double]$loc.Longitude, 7)
        accuracy_m  = [math]::Round([double]$loc.HorizontalAccuracy, 1)
        captured_at = (Get-Date).ToUniversalTime().ToString("o")
        source      = "windows-location-services"
    }

    if ($Save) {
        $result | ConvertTo-Json | Set-Content (Join-Path $RunDir "classroom.json") -Encoding UTF8
    }

    if ($Json) {
        $result | ConvertTo-Json -Compress
    } else {
        Write-Host "Windows Location Services" -ForegroundColor Cyan
        Write-Host "  Latitude:  $($result.latitude)"
        Write-Host "  Longitude: $($result.longitude)"
        Write-Host "  Accuracy:  $($result.accuracy_m) m"
        if ($Save) {
            Write-Host "  Saved:     $(Join-Path $RunDir 'classroom.json')"
        }
    }
} finally {
    $watcher.Stop()
}
