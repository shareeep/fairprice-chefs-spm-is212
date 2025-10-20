# Simple auto-fix script
# Usage: .\autofix-simple.ps1 [service-name|all]

param(
    [string]$Target = "all"
)

$Timestamp = Get-Date -Format "yyyy-MM-dd_HH-mm-ss"
$ReportDir = ".\docs\ci-local-logs"
$ReportFile = "$ReportDir\unfixable-errors_$Timestamp.txt"

# Ensure report directory exists
if (!(Test-Path $ReportDir)) {
    New-Item -ItemType Directory -Path $ReportDir -Force | Out-Null
}

# Define services
$AllServices = @("auth", "projects", "tasks", "users", "comments", "project_utils_service", "reports-service", "subtasks", "timesheet")

# Determine which services to process
if ($Target -eq "all") {
    $ServicesToProcess = $AllServices
} else {
    $ServicesToProcess = @($Target)
}

Write-Host "Auto-fixing services..." -ForegroundColor Cyan
Write-Host ""

foreach ($service in $ServicesToProcess) {
    $servicePath = "..\backend\$service"
    
    if (!(Test-Path $servicePath)) {
        Write-Host "Skipping $service (not found)" -ForegroundColor Yellow
        continue
    }
    
    Write-Host "Processing: $service" -ForegroundColor Green
    Push-Location $servicePath
    
    # Step 1: Black
    Write-Host "  Running black..."
    black . 2>&1 | Out-Null
    
    # Step 2: Ruff fix
    Write-Host "  Running ruff --fix..."
    Push-Location ..
    ruff check "$service/" --fix --config ..\ci\.ruff.toml 2>&1 | Out-Null
    Pop-Location
    
    Pop-Location
}

Write-Host ""
Write-Host "Checking for remaining errors..." -ForegroundColor Cyan

# Step 3: Dump remaining errors to file
"=" * 80 | Out-File -FilePath $ReportFile -Encoding UTF8
"UNFIXABLE ERRORS - $Timestamp" | Out-File -FilePath $ReportFile -Append -Encoding UTF8
"=" * 80 | Out-File -FilePath $ReportFile -Append -Encoding UTF8
"" | Out-File -FilePath $ReportFile -Append -Encoding UTF8

foreach ($service in $ServicesToProcess) {
    $servicePath = "..\backend\$service"
    
    if (!(Test-Path $servicePath)) {
        continue
    }
    
    "" | Out-File -FilePath $ReportFile -Append -Encoding UTF8
    "SERVICE: $service" | Out-File -FilePath $ReportFile -Append -Encoding UTF8
    "-" * 80 | Out-File -FilePath $ReportFile -Append -Encoding UTF8
    
    Push-Location ..\backend
    $errors = ruff check "$service/" --config ..\ci\.ruff.toml 2>&1 | Out-String
    Pop-Location
    
    $errors | Out-File -FilePath $ReportFile -Append -Encoding UTF8
}

Write-Host ""
Write-Host "Done! Report saved to:" -ForegroundColor Green
Write-Host "  $ReportFile"
Write-Host ""
