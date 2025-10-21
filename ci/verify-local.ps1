# Local verification script - Run before pushing to catch issues early
# Usage: .\verify-local.ps1 [frontend|backend|all]

param(
    [string]$Target = "all"
)

$ErrorActionPreference = "Continue"

# Colors for output
$script:FailureCount = 0

function Print-Section {
    param([string]$Message)
    Write-Host ""
    Write-Host "============================================================" -ForegroundColor Cyan
    Write-Host "  $Message" -ForegroundColor Cyan
    Write-Host "============================================================" -ForegroundColor Cyan
    Write-Host ""
}

function Print-Success {
    param([string]$Message)
    Write-Host "[PASS] $Message" -ForegroundColor Green
}

function Print-Error {
    param([string]$Message)
    Write-Host "[FAIL] $Message" -ForegroundColor Red
    $script:FailureCount++
}

function Print-Warning {
    param([string]$Message)
    Write-Host "[WARN] $Message" -ForegroundColor Yellow
}

function Test-Frontend {
    Print-Section "Frontend Checks"
    
    Push-Location ..\frontend
    
    # 1. Lint
    Write-Host "Running ESLint..."
    bun run lint
    if ($LASTEXITCODE -eq 0) {
        Print-Success "ESLint passed"
    } else {
        Print-Error "ESLint failed"
    }
    
    # 2. Build (includes type checking)
    Write-Host "`nRunning production build..."
    bun run build
    if ($LASTEXITCODE -eq 0) {
        Print-Success "Build passed"
    } else {
        Print-Error "Build failed"
    }
    
    Pop-Location
}

function Test-Backend {
    Print-Section "Backend Checks"
    
    $services = @("projects", "tasks", "auth", "users", "comments", "project_utils_service", "recurring_tasks", "reports-service", "subtasks", "timesheet")
    
    foreach ($service in $services) {
        $servicePath = "..\backend\$service"
        
        if (!(Test-Path $servicePath)) {
            Print-Warning "Skipping $service (not found)"
            continue
        }
        
        Write-Host "`nChecking service: $service" -ForegroundColor Yellow
        Push-Location $servicePath
        
        if (!(Test-Path "requirements.txt")) {
            Print-Warning "No requirements.txt found for $service, skipping..."
            Pop-Location
            continue
        }
        
        # 1. Install dependencies
        Write-Host "  Installing dependencies..."
        pip install -q -r requirements.txt 2>$null
        
        # 2. Ruff
        if (Get-Command ruff -ErrorAction SilentlyContinue) {
            Write-Host "  Running Ruff linter..."
            # Use same config as CI
            Push-Location ..
            ruff check "$service/" --config ../ci/.ruff.toml
            $ruffExitCode = $LASTEXITCODE
            Pop-Location
            if ($ruffExitCode -eq 0) {
                Print-Success "Ruff passed for $service"
            } else {
                Print-Error "Ruff failed for $service"
            }
        } else {
            Print-Warning "Ruff not installed (run: pip install ruff)"
        }
        
        # 3. Black
        if (Get-Command black -ErrorAction SilentlyContinue) {
            Write-Host "  Running Black formatter check..."
            black --check . 2>$null
            if ($LASTEXITCODE -eq 0) {
                Print-Success "Black passed for $service"
            } else {
                Print-Error "Black failed for $service (run: black . to fix)"
            }
        } else {
            Print-Warning "Black not installed (run: pip install black)"
        }
        
        # 4. Pytest with Coverage
        # Check if there are actual test files (not just empty tests/ directory)
        $hasTests = $false
        if (Test-Path "tests") {
            $hasTests = (Get-ChildItem "tests\test_*.py" -Recurse -ErrorAction SilentlyContinue).Count -gt 0
        }
        if (!$hasTests) {
            $hasTests = (Get-ChildItem "test_*.py" -ErrorAction SilentlyContinue).Count -gt 0
        }
        
        if ($hasTests) {
            Write-Host "  Running pytest with coverage (70% minimum)..."
            pytest -v --tb=short --cov=. --cov-report=term-missing --cov-report=html --cov-fail-under=70
            if ($LASTEXITCODE -eq 0) {
                Print-Success "Tests passed with sufficient coverage for $service"
                Write-Host "    Coverage report: backend\$service\htmlcov\index.html" -ForegroundColor Cyan
            } else {
                Print-Error "Tests failed or coverage below 70% for $service"
            }
        } else {
            Print-Warning "No tests found for $service"
        }
        
        Pop-Location
    }
}

function Test-Security {
    Print-Section "Quick Security Checks"
    
    # 1. Gitleaks
    if (Get-Command gitleaks -ErrorAction SilentlyContinue) {
        Write-Host "Running gitleaks secret scan..."
        gitleaks detect --source .. --no-git
        if ($LASTEXITCODE -eq 0) {
            Print-Success "No secrets detected"
        } else {
            Print-Error "Secrets detected! Review and remove them."
        }
    } else {
        Print-Warning "Gitleaks not installed (see cipipeline.md for installation)"
    }
    
    # 2. Check for common issues
    Write-Host "`nChecking for common issues..."
    $passwordMatches = Select-String -Path "..\backend\**\*.py" -Pattern 'password\s*=\s*[''"]' -ErrorAction SilentlyContinue
    
    if ($passwordMatches) {
        Print-Warning "Found potential hardcoded passwords in backend"
        $script:FailureCount++
    } else {
        Print-Success "No obvious hardcoded passwords"
    }
}

# Main execution
Write-Host "======================================" -ForegroundColor Blue
Write-Host "  FairPrice SPM - Local Verification" -ForegroundColor Blue
Write-Host "======================================" -ForegroundColor Blue
Write-Host "Target: $Target`n"

$startTime = Get-Date

switch ($Target) {
    "frontend" { Test-Frontend }
    "backend" { Test-Backend }
    "security" { Test-Security }
    "all" {
        Test-Frontend
        Test-Backend
        Test-Security
    }
    default {
        Write-Host "Usage: .\verify-local.ps1 [frontend|backend|security|all]"
        exit 1
    }
}

$endTime = Get-Date
$duration = ($endTime - $startTime).TotalSeconds

# Summary
Print-Section "Summary"
Write-Host "Duration: $([math]::Round($duration, 2))s"

if ($script:FailureCount -eq 0) {
    Write-Host "[SUCCESS] All checks passed! Ready to push." -ForegroundColor Green
    exit 0
} else {
    Write-Host "[FAILED] $($script:FailureCount) check(s) failed. Fix issues before pushing." -ForegroundColor Red
    exit 1
}
