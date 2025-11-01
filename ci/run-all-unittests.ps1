#!/usr/bin/env pwsh
<#
.SYNOPSIS
    Run all backend unit tests locally with coverage reporting

.DESCRIPTION
    This script:
    1. Runs unit tests for all backend services
    2. Collects coverage data for each service
    3. Displays a summary table with coverage percentages
    4. No database backup/restore needed (unit tests use mocks)

.EXAMPLE
    .\run-all-unittests.ps1
    Run all unit tests and show coverage summary
#>

$ErrorActionPreference = "Stop"

# Colors for output
function Write-ColorOutput($ForegroundColor, $Message) {
    Write-Host $Message -ForegroundColor $ForegroundColor
}

Write-Host "`n============================================" -ForegroundColor Cyan
Write-Host "Backend Unit Tests - Local Runner" -ForegroundColor Cyan
Write-Host "============================================`n" -ForegroundColor Cyan

$startTime = Get-Date

# Get script directory
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir = Split-Path -Parent $ScriptDir
$BackendDir = Join-Path $RootDir "backend"

# Define all services with unit tests
# This includes all services regardless of whether they've changed
$services = @(
    @{Name="comments"; Path="comments"},
    @{Name="subtasks"; Path="subtasks"},
    @{Name="users"; Path="users"},
    @{Name="recurring_tasks"; Path="recurring_tasks"},
    @{Name="notification/comments_email"; Path="notification\comments_email"},
    @{Name="notification/comments_inapp"; Path="notification\comments_inapp"},
    @{Name="notification/daily_digest"; Path="notification\daily_digest"},
    @{Name="notification/notification_center"; Path="notification\notification_center"},
    @{Name="notification/notification_settings"; Path="notification\notification_settings"},
    @{Name="notification/tasks_email"; Path="notification\tasks_email"},
    @{Name="notification/tasks_inapp"; Path="notification\tasks_inapp"}
)

# Services in backend/tests/ folder (test shared services)
# These tests need dependencies from their respective service directories
$sharedTests = @(
    @{Name="reports-service"; Path="tests"; TestFile="test_reports_service.py"; DepsPath="reports-service"},
    @{Name="timesheet-service"; Path="tests"; TestFile="test_timesheet_service.py"; DepsPath="timesheet"},
    @{Name="team-summary-service"; Path="tests"; TestFile="test_team_summary_service.py"; DepsPath="team-summary-service"}
)

# Results tracking
$results = @()
$totalTests = 0
$passedTests = 0
$failedTests = 0

# Function to run tests for a service
function Test-Service {
    param(
        [string]$ServiceName,
        [string]$ServicePath,
        [string]$TestFile = $null,
        [string]$DepsPath = $null
    )
    
    $fullPath = Join-Path $BackendDir $ServicePath
    
    if (!(Test-Path $fullPath)) {
        return @{
            Service = $ServiceName
            Status = "SKIP"
            Coverage = "N/A"
            Reason = "Path not found"
        }
    }
    
    Push-Location $fullPath
    
    try {
        # Check if tests exist
        $hasTests = $false
        if ($TestFile) {
            $hasTests = Test-Path $TestFile
        } else {
            if (Test-Path "tests") {
                $hasTests = (Get-ChildItem "tests\test_*.py" -Recurse -ErrorAction SilentlyContinue).Count -gt 0
            }
            if (!$hasTests) {
                $hasTests = (Get-ChildItem "test_*.py" -ErrorAction SilentlyContinue).Count -gt 0
            }
        }
        
        if (!$hasTests) {
            return @{
                Service = $ServiceName
                Status = "SKIP"
                Coverage = "N/A"
                Reason = "No tests found"
            }
        }
        
        Write-Host "Testing $ServiceName..." -ForegroundColor Yellow
        
        # Create/activate virtual environment
        $venvPath = ".venv_test"
        $needsInstall = $false
        
        if (!(Test-Path $venvPath)) {
            Write-Host "  > Creating virtual environment..." -ForegroundColor DarkGray
            python -m venv $venvPath *>$null
            $needsInstall = $true
        }
        
        # Activate virtual environment
        $activateScript = Join-Path $venvPath "Scripts\Activate.ps1"
        if (Test-Path $activateScript) {
            & $activateScript
        } else {
            throw "Failed to activate virtual environment"
        }
        
        # Always install/upgrade dependencies (force reinstall for reliability)
        Write-Host "  > Installing dependencies..." -ForegroundColor DarkGray
        $ErrorActionPreference = "Continue"
        
        # Install service dependencies if requirements.txt exists
        if (Test-Path "requirements.txt") {
            $pipOutput = pip install -q -r requirements.txt 2>&1
            if ($LASTEXITCODE -ne 0) {
                Write-Host "  > Warning: pip install failed for requirements.txt" -ForegroundColor Yellow
                Write-Host "$pipOutput" -ForegroundColor Gray
            }
        }
        # If DepsPath is specified (for shared tests), install deps from that service
        elseif ($DepsPath) {
            $depsFile = Join-Path $BackendDir "$DepsPath\requirements.txt"
            if (Test-Path $depsFile) {
                $pipOutput = pip install -q -r $depsFile 2>&1
                if ($LASTEXITCODE -ne 0) {
                    Write-Host "  > Warning: pip install failed for $depsFile" -ForegroundColor Yellow
                    Write-Host "$pipOutput" -ForegroundColor Gray
                }
            }
        }
        
        # Always install test dependencies
        $pipOutput = pip install -q pytest pytest-cov 2>&1
        if ($LASTEXITCODE -ne 0) {
            Write-Host "  > Warning: pip install failed for pytest" -ForegroundColor Yellow
            Write-Host "$pipOutput" -ForegroundColor Gray
        }
        $ErrorActionPreference = "Stop"
        
        # Run tests with coverage
        Write-Host "  > Running tests..." -ForegroundColor DarkGray
        
        $ErrorActionPreference = "Continue"
        
        # Capture output for coverage parsing
        # For recurring_tasks, only run unit tests (exclude integration tests)
        if ($ServiceName -eq "recurring_tasks") {
            $output = pytest -v --tb=short --cov=. --cov-report=term-missing --cov-report=html --ignore=test_recurring_tasks.py test_recurring_service_unit.py 2>&1
        } elseif ($TestFile) {
            # For shared tests (backend/tests/), measure test directory coverage (not service code)
            $output = pytest -v --tb=short --cov=. --cov-report=term-missing --cov-report=html $TestFile 2>&1
        } else {
            $output = pytest -v --tb=short --cov=. --cov-report=term-missing --cov-report=html 2>&1
        }
        
        $testExitCode = $LASTEXITCODE
        $ErrorActionPreference = "Stop"
        
        # Parse coverage from output
        $coveragePercent = "N/A"
        $outputStr = $output -join "`n"
        
        # Look for coverage line: "TOTAL    123    45    63%"
        if ($outputStr -match "TOTAL\s+\d+\s+\d+\s+(\d+)%") {
            $coveragePercent = "$($matches[1])%"
        }
        
        # Deactivate virtual environment
        deactivate
        
        if ($testExitCode -eq 0) {
            Write-Host "  [PASS] $ServiceName - Coverage: $coveragePercent" -ForegroundColor Green
            return @{
                Service = $ServiceName
                Status = "PASS"
                Coverage = $coveragePercent
                Reason = ""
            }
        } else {
            Write-Host "  [FAIL] $ServiceName (exit code: $testExitCode)" -ForegroundColor Red
            # Show error output for debugging
            $outputStr = $output -join "`n"
            # Show first error or last 15 lines
            $errorLines = $output | Select-Object -Last 15
            foreach ($line in $errorLines) {
                Write-Host "    $line" -ForegroundColor Gray
            }
            return @{
                Service = $ServiceName
                Status = "FAIL"
                Coverage = $coveragePercent
                Reason = "Tests failed (exit: $testExitCode)"
            }
        }
        
    } catch {
        Write-Host "  [ERROR] $ServiceName - $_" -ForegroundColor Red
        return @{
            Service = $ServiceName
            Status = "ERROR"
            Coverage = "N/A"
            Reason = $_.Exception.Message
        }
    } finally {
        # Try to deactivate in case we errored before deactivating
        try { deactivate } catch {}
        Pop-Location
    }
}

# Run tests for all services
Write-Host "Running unit tests for all services...`n" -ForegroundColor Cyan

foreach ($service in $services) {
    $result = Test-Service -ServiceName $service.Name -ServicePath $service.Path
    $results += $result
    $totalTests++
    
    if ($result.Status -eq "PASS") {
        $passedTests++
    } elseif ($result.Status -eq "FAIL" -or $result.Status -eq "ERROR") {
        $failedTests++
    }
    
    Write-Host ""
}

# Run tests for shared services (in backend/tests/)
# Run all shared tests together in one go for accurate coverage
Write-Host "Testing shared services...`n" -ForegroundColor Cyan

$sharedTestPath = Join-Path $BackendDir "tests"
if (Test-Path $sharedTestPath) {
    Push-Location $sharedTestPath
    
    try {
        Write-Host "Testing shared services (all together)..." -ForegroundColor Yellow
        
        # Create/activate virtual environment
        $venvPath = ".venv_test"
        if (!(Test-Path $venvPath)) {
            Write-Host "  > Creating virtual environment..." -ForegroundColor DarkGray
            python -m venv $venvPath *>$null
        }
        
        $activateScript = Join-Path $venvPath "Scripts\Activate.ps1"
        if (Test-Path $activateScript) {
            & $activateScript
        }
        
        # Install dependencies from all three services
        Write-Host "  > Installing dependencies..." -ForegroundColor DarkGray
        $ErrorActionPreference = "Continue"
        
        foreach ($test in $sharedTests) {
            if ($test.DepsPath) {
                $depsFile = Join-Path $BackendDir "$($test.DepsPath)\requirements.txt"
                if (Test-Path $depsFile) {
                    pip install -q -r $depsFile 2>&1 | Out-Null
                }
            }
        }
        
        pip install -q pytest pytest-cov 2>&1 | Out-Null
        $ErrorActionPreference = "Stop"
        
        # Run all tests together
        Write-Host "  > Running tests..." -ForegroundColor DarkGray
        $ErrorActionPreference = "Continue"
        
        $output = pytest -v --tb=short --cov=. --cov-report=term-missing --cov-report=html 2>&1
        $testExitCode = $LASTEXITCODE
        $ErrorActionPreference = "Stop"
        
        # Parse coverage
        $coveragePercent = "N/A"
        $outputStr = $output -join "`n"
        if ($outputStr -match "TOTAL\s+\d+\s+\d+\s+(\d+)%") {
            $coveragePercent = "$($matches[1])%"
        }
        
        deactivate
        
        if ($testExitCode -eq 0) {
            Write-Host "  [PASS] shared services (combined) - Coverage: $coveragePercent" -ForegroundColor Green
            
            # Add individual entries for the summary table
            foreach ($test in $sharedTests) {
                $results += @{
                    Service = $test.Name
                    Status = "PASS"
                    Coverage = $coveragePercent
                    Reason = ""
                }
                $totalTests++
                $passedTests++
            }
        } else {
            Write-Host "  [FAIL] shared services (exit code: $testExitCode)" -ForegroundColor Red
            $errorLines = $output | Select-Object -Last 15
            foreach ($line in $errorLines) {
                Write-Host "    $line" -ForegroundColor Gray
            }
            
            foreach ($test in $sharedTests) {
                $results += @{
                    Service = $test.Name
                    Status = "FAIL"
                    Coverage = $coveragePercent
                    Reason = "Tests failed (exit: $testExitCode)"
                }
                $totalTests++
                $failedTests++
            }
        }
        
    } catch {
        Write-Host "  [ERROR] shared services - $_" -ForegroundColor Red
        foreach ($test in $sharedTests) {
            $results += @{
                Service = $test.Name
                Status = "ERROR"
                Coverage = "N/A"
                Reason = $_.Exception.Message
            }
            $totalTests++
            $failedTests++
        }
    } finally {
        try { deactivate } catch {}
        Pop-Location
    }
    
    Write-Host ""
}

# Calculate duration
$duration = ((Get-Date) - $startTime).TotalSeconds

# Display summary table
Write-Host "`n============================================" -ForegroundColor Cyan
Write-Host "Test Results Summary" -ForegroundColor Cyan
Write-Host "============================================`n" -ForegroundColor Cyan

Write-Host "Duration: $([math]::Round($duration, 2))s" -ForegroundColor Gray
Write-Host "Total Services: $totalTests | Passed: $passedTests | Failed: $failedTests | Skipped: $($totalTests - $passedTests - $failedTests)`n" -ForegroundColor Gray

# Create formatted table
$tableHeader = "{0,-35} {1,-10} {2,-10}" -f "Service", "Status", "Coverage"
Write-Host $tableHeader -ForegroundColor White
Write-Host ("-" * 55) -ForegroundColor Gray

foreach ($result in $results | Sort-Object Service) {
    $statusColor = switch ($result.Status) {
        "PASS" { "Green" }
        "FAIL" { "Red" }
        "ERROR" { "Red" }
        "SKIP" { "Yellow" }
        default { "Gray" }
    }
    
    $line = "{0,-35} {1,-10} {2,-10}" -f $result.Service, $result.Status, $result.Coverage
    Write-Host $line -ForegroundColor $statusColor
    
    if ($result.Reason) {
        Write-Host "    ($($result.Reason))" -ForegroundColor DarkGray
    }
}

Write-Host ""

# Coverage summary (services that passed)
$passedResults = $results | Where-Object { $_.Status -eq "PASS" -and $_.Coverage -ne "N/A" }
if ($passedResults.Count -gt 0) {
    Write-Host "`nCoverage Summary:" -ForegroundColor Cyan
    Write-Host ("-" * 55) -ForegroundColor Gray
    
    foreach ($result in $passedResults | Sort-Object { [int]($_.Coverage -replace '%', '') } -Descending) {
        $coverageNum = [int]($result.Coverage -replace '%', '')
        $coverageColor = if ($coverageNum -ge 80) { "Green" } elseif ($coverageNum -ge 70) { "Yellow" } else { "Red" }
        Write-Host ("{0,-35} {1,10}" -f $result.Service, $result.Coverage) -ForegroundColor $coverageColor
    }
}

Write-Host "`n============================================" -ForegroundColor Cyan

# Exit with appropriate code
if ($failedTests -gt 0) {
    Write-Host "[FAILED] $failedTests service(s) failed tests" -ForegroundColor Red
    Write-Host "============================================`n" -ForegroundColor Cyan
    exit 1
} else {
    Write-Host "[SUCCESS] All tests passed!" -ForegroundColor Green
    Write-Host "============================================`n" -ForegroundColor Cyan
    exit 0
}
