# Pre-Push Hook - Fast CI checks before pushing
# This runs automatically when you push (GitHub Desktop or command line)
# To skip: git push --no-verify

$ErrorActionPreference = "Stop"
$FailureCount = 0

function Print-Header {
    param([string]$Message)
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "  $Message" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan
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

Print-Header "Pre-Push Checks"
Write-Host "Running comprehensive checks before push..." -ForegroundColor Yellow
Write-Host "(Use 'git push --no-verify' to skip if needed)"
Write-Host ""

$startTime = Get-Date
$repoRoot = Split-Path -Parent $PSScriptRoot

# ============================================
# Get all changed files once (reuse for all checks)
# ============================================
# Determine the remote branch being pushed to
$currentBranch = git rev-parse --abbrev-ref HEAD
$remoteBranch = "origin/$currentBranch"

# Check if remote branch exists, otherwise fall back to origin/main
$ErrorActionPreference = "Continue"
$remoteBranchExists = git rev-parse --verify $remoteBranch 2>&1
$ErrorActionPreference = "Stop"

if (!$remoteBranchExists -or $remoteBranchExists -like "*fatal*") {
    $remoteBranch = "origin/main"
}

# Compare against the remote branch being pushed to
$ErrorActionPreference = "Continue"
$allChangedFiles = git diff --name-only "$remoteBranch...HEAD" 2>&1 | Where-Object { $_ -notlike "warning:*" -and $_ -notlike "fatal:*" }

# If that fails or returns nothing, check working directory changes
if (!$allChangedFiles) {
    $allChangedFiles = git diff --name-only HEAD 2>&1 | Where-Object { $_ -notlike "warning:*" }
}
$ErrorActionPreference = "Stop"

# ============================================
# 1. Frontend Build (CRITICAL - must pass)
# ============================================
Print-Header "1/5: Frontend Build"

# Check if frontend files changed
Write-Host "Checking for frontend changes..." -ForegroundColor Yellow

$frontendChanged = $false
foreach ($file in $allChangedFiles) {
    if ($file -like "frontend/*") {
        $frontendChanged = $true
        break
    }
}

if (!$frontendChanged) {
    Write-Host "No frontend changes detected, skipping build" -ForegroundColor Gray
    Write-Host ""
} else {
    Write-Host "Frontend changes detected, building..." -ForegroundColor Cyan
    Write-Host ""
    
    Push-Location "$repoRoot\frontend"

    # Temporarily allow stderr without treating it as error
    $previousErrorActionPreference = $ErrorActionPreference
    $ErrorActionPreference = "Continue"

    # Run build and show output
    bun run build
    $buildExitCode = $LASTEXITCODE

    $ErrorActionPreference = $previousErrorActionPreference

    Write-Host ""
    if ($buildExitCode -eq 0) {
        Print-Success "Frontend build passed"
    } else {
        Print-Error "Frontend build failed (exit code: $buildExitCode)"
    }

    Pop-Location
}

# ============================================
# 2. Backend Unit Tests & Coverage (70% minimum)
# ============================================
Print-Header "2/5: Backend Unit Tests & Coverage"

# Define services array first (needed for changed service detection)
# Only services WITH tests - aligned with .github/workflows/backend-tests.yml
$services = @(
    "comments",
    "subtasks",
    "recurring_tasks",
    "users",
    "notification\comments_email",
    "notification\comments_inapp",
    "notification\daily_digest",
    "notification\notification_center",
    "notification\notification_settings",
    "notification\tasks_email",
    "notification\tasks_inapp"
)
# Services WITHOUT tests (skipped):
# - auth
# - projects
# - tasks
# - project_utils_service
# - reports-service (tests in backend/tests/ folder)
# - timesheet (tests in backend/tests/ folder)
# - team-summary-service (tests in backend/tests/ folder)

# Get list of changed files in backend (reuse previously fetched files)
Write-Host "Detecting changed services..." -ForegroundColor Yellow

# Extract unique service names from changed files
$changedServices = @()
foreach ($file in $allChangedFiles) {
    if ($file -like "backend/*") {
        # Remove "backend/" prefix and normalize to forward slashes
        $relpath = $file -replace '^backend[/\\]', '' -replace '\\', '/'
        # Check against each known service
        foreach ($service in $services) {
            # Normalize service path to forward slashes for comparison
            $normalizedService = $service -replace '\\', '/'
            if ($relpath -like "$normalizedService*") {
                # Ensure match is for the service directory, not just a prefix
                if ($relpath -eq $normalizedService -or $relpath -like "$normalizedService/*") {
                    if ($changedServices -notcontains $service) {
                        $changedServices += $service
                    }
                }
            }
        }
    }
}

if ($changedServices.Count -eq 0) {
    Write-Host "No backend services with tests were changed, skipping tests" -ForegroundColor Gray
    Write-Host ""
} else {
    Write-Host "Testing changed services: $($changedServices -join ', ')" -ForegroundColor Cyan
    Write-Host ""
}
$testsPassed = @()
$testsFailed = @()
$testsSkipped = @()
$testsNoTestFiles = @()

foreach ($service in $services) {
    # Skip if no backend changes at all, OR if this specific service wasn't changed
    if ($changedServices.Count -eq 0 -or $changedServices -notcontains $service) {
        $testsSkipped += $service
        continue
    }
    
    $servicePath = "$repoRoot\backend\$service"
    
    if (!(Test-Path $servicePath)) {
        continue
    }
    
    Push-Location $servicePath
    
    # Check if tests exist
    $hasTests = $false
    if (Test-Path "tests") {
        $hasTests = (Get-ChildItem "tests\test_*.py" -Recurse -ErrorAction SilentlyContinue).Count -gt 0
    }
    if (!$hasTests) {
        $hasTests = (Get-ChildItem "test_*.py" -ErrorAction SilentlyContinue).Count -gt 0
    }
    
    if ($hasTests) {
        Write-Host "  Testing $service..." -ForegroundColor Yellow
        
        # Create/activate virtual environment
        $venvPath = ".venv_ci"
        $reqHashFile = Join-Path $venvPath ".req_hash"
        $needsInstall = $false
        
        if (!(Test-Path $venvPath)) {
            Write-Host "    → Creating virtual environment..." -ForegroundColor DarkGray
            $ErrorActionPreference = "Continue"
            python -m venv $venvPath *>$null
            $ErrorActionPreference = "Stop"
            $needsInstall = $true
        } else {
            # Check if requirements.txt changed
            if (Test-Path "requirements.txt") {
                $currentHash = (Get-FileHash "requirements.txt" -Algorithm MD5).Hash
                if (Test-Path $reqHashFile) {
                    $savedHash = Get-Content $reqHashFile -Raw
                    if ($savedHash.Trim() -ne $currentHash) {
                        $needsInstall = $true
                        Write-Host "    → Requirements changed, reinstalling..." -ForegroundColor DarkGray
                    }
                } else {
                    $needsInstall = $true
                }
            }
        }
        
        # Activate virtual environment
        $activateScript = Join-Path $venvPath "Scripts\Activate.ps1"
        if (Test-Path $activateScript) {
            & $activateScript
        }
        
        # Install dependencies only if needed
        if ($needsInstall) {
            Write-Host "    → Installing dependencies..." -ForegroundColor DarkGray
            $ErrorActionPreference = "Continue"
            pip install -r requirements.txt 2>&1 | ForEach-Object { 
                if ($_ -match "Collecting|Downloading|Installing|Successfully installed") {
                    Write-Host "      $_" -ForegroundColor DarkGray
                }
            }
            $pipDepsExit = $LASTEXITCODE
            pip install pytest pytest-cov 2>&1 | ForEach-Object { 
                if ($_ -match "Collecting|Downloading|Installing|Successfully installed") {
                    Write-Host "      $_" -ForegroundColor DarkGray
                }
            }
            $pipPytestExit = $LASTEXITCODE
            
            # Save hash if install succeeded
            if ($pipDepsExit -eq 0 -and $pipPytestExit -eq 0 -and (Test-Path "requirements.txt")) {
                $currentHash = (Get-FileHash "requirements.txt" -Algorithm MD5).Hash
                $currentHash | Out-File $reqHashFile -NoNewline
            }
            $ErrorActionPreference = "Stop"
        } else {
            Write-Host "    → Using cached dependencies" -ForegroundColor DarkGray
            $pipDepsExit = 0
            $pipPytestExit = 0
        }
        
        # Check if pip install failed
        if ($pipDepsExit -ne 0 -or $pipPytestExit -ne 0) {
            Write-Host "    [FAIL] $service - Failed to install dependencies" -ForegroundColor Red
            $testsFailed += $service
            $script:FailureCount++
            # Pop-Location at the end will return us to the original directory
        } else {
            # Run tests with coverage and show live output
            Write-Host "    → Running tests with coverage..." -ForegroundColor DarkGray
            $ErrorActionPreference = "Continue"
            
            # Show test output in real-time
            $output = @()
            pytest -v --tb=short --cov=. --cov-report=term-missing --cov-fail-under=70 2>&1 | ForEach-Object {
                $output += $_
                # Show test execution lines in real-time
                if ($_ -match "^test_|PASSED|FAILED|ERROR|::") {
                    Write-Host "      $_" -ForegroundColor DarkGray
                }
            }
            $pytestExit = $LASTEXITCODE
            $ErrorActionPreference = "Stop"
            
            if ($pytestExit -eq 0) {
                Write-Host "    [PASS] $service passed (>=70% coverage)" -ForegroundColor Green
                $testsPassed += $service
            } else {
                Write-Host "    [FAIL] $service failed (tests or coverage < 70%)" -ForegroundColor Red
                Write-Host ($output -join "`n") -ForegroundColor Gray
                $testsFailed += $service
                $script:FailureCount++
            }
        }
    } else {
        $testsNoTestFiles += $service
    }
    
    # Pop-Location returns to the directory before Push-Location
    Pop-Location
}

Write-Host ""
$totalTested = $testsPassed.Count + $testsFailed.Count
if ($totalTested -eq 0 -and $changedServices.Count -eq 0) {
    Write-Host "  No backend tests run (no changes detected)" -ForegroundColor Gray
} else {
    Write-Host "  Results: $($testsPassed.Count) passed, $($testsFailed.Count) failed, $($testsSkipped.Count) skipped" -ForegroundColor Cyan
}

if ($testsPassed.Count -gt 0) {
    Write-Host "  [PASS] Passed: $($testsPassed -join ', ')" -ForegroundColor Green
}
if ($testsFailed.Count -gt 0) {
    Write-Host "  [FAIL] Failed: $($testsFailed -join ', ')" -ForegroundColor Red
}
if ($testsSkipped.Count -gt 0) {
    Write-Host "  [SKIP] No changes: $($testsSkipped -join ', ')" -ForegroundColor Yellow
}
if ($testsNoTestFiles.Count -gt 0) {
    Write-Host "  [SKIP] No tests: $($testsNoTestFiles -join ', ')" -ForegroundColor DarkGray
}

# ============================================
# 3. MongoDB Backup
# ============================================
Print-Header "3/5: MongoDB Backup"

Write-Host "Creating database backup before E2E tests..." -ForegroundColor Cyan
Push-Location "$repoRoot\backend\mongo-backup"

# Create/activate virtual environment for backup script
$venvPath = ".venv_backup"
$reqHashFile = Join-Path $venvPath ".req_hash"
$needsInstall = $false

if (!(Test-Path $venvPath)) {
    Write-Host "  → Creating virtual environment..." -ForegroundColor DarkGray
    $ErrorActionPreference = "Continue"
    python -m venv $venvPath *>$null
    $ErrorActionPreference = "Stop"
    $needsInstall = $true
} else {
    # Check if requirements.txt changed
    if (Test-Path "requirements.txt") {
        $currentHash = (Get-FileHash "requirements.txt" -Algorithm MD5).Hash
        if (Test-Path $reqHashFile) {
            $savedHash = Get-Content $reqHashFile -Raw
            if ($savedHash.Trim() -ne $currentHash) {
                $needsInstall = $true
                Write-Host "  → Requirements changed, reinstalling..." -ForegroundColor DarkGray
            }
        } else {
            $needsInstall = $true
        }
    }
}

# Activate virtual environment
$activateScript = Join-Path $venvPath "Scripts\Activate.ps1"
if (Test-Path $activateScript) {
    & $activateScript
}

# Install dependencies only if needed
if ($needsInstall) {
    Write-Host "  → Installing dependencies..." -ForegroundColor DarkGray
    $ErrorActionPreference = "Continue"
    pip install -r requirements.txt 2>&1 | ForEach-Object { 
        if ($_ -match "Collecting|Downloading|Installing|Successfully installed") {
            Write-Host "    $_" -ForegroundColor DarkGray
        }
    }
    $pipExit = $LASTEXITCODE
    
    # Save hash if install succeeded
    if ($pipExit -eq 0 -and (Test-Path "requirements.txt")) {
        $currentHash = (Get-FileHash "requirements.txt" -Algorithm MD5).Hash
        $currentHash | Out-File $reqHashFile -NoNewline
    }
    $ErrorActionPreference = "Stop"
} else {
    Write-Host "  → Using cached dependencies" -ForegroundColor DarkGray
}

$previousErrorActionPreference = $ErrorActionPreference
$ErrorActionPreference = "Continue"

python backup.py 2>&1 | ForEach-Object {
    Write-Host "  $_"
}
$backupExitCode = $LASTEXITCODE

$ErrorActionPreference = $previousErrorActionPreference

Write-Host ""
if ($backupExitCode -eq 0) {
    Print-Success "Database backed up successfully"
} else {
    Print-Error "Database backup failed (exit code: $backupExitCode)"
    Write-Host ""
    Write-Host "TIP: Check your MongoDB connection in backend/.env" -ForegroundColor Yellow
}

Pop-Location

# ============================================
# 4. E2E Tests (full suite ~2 min)
# ============================================
Print-Header "4/5: E2E Tests"

Write-Host "Running full E2E test suite..." -ForegroundColor Cyan
Write-Host "NOTE: This requires backend services running (Docker Compose)" -ForegroundColor Yellow
Write-Host ""

Push-Location "$repoRoot\frontend"

# Check if Playwright is installed
if (!(Test-Path "node_modules\@playwright")) {
    Write-Host "WARNING: Playwright not installed. Run: bun install" -ForegroundColor Yellow
    Write-Host "   Skipping E2E tests for now..." -ForegroundColor Gray
    Write-Host ""
    $e2eExitCode = 0
}
# Check if auth state exists
elseif (!(Test-Path "playwright\.auth\manager.json")) {
    Write-Host "WARNING: Auth state not found. Run: bunx playwright test --project=setup" -ForegroundColor Yellow
    Write-Host "   Skipping E2E tests for now..." -ForegroundColor Gray
    Write-Host ""
    $e2eExitCode = 0
}
else {
    $previousErrorActionPreference = $ErrorActionPreference
    $ErrorActionPreference = "Continue"

    # Run full E2E suite with CI flags to prevent interactive prompts
    # --reporter=list: Use simple list reporter (no fancy UI)
    # --max-failures=5: Stop after 5 failures to avoid hanging
    $env:CI = "true"  # Set CI environment variable to disable interactive features
    bunx playwright test --project=chromium --reporter=list --max-failures=5 2>&1 | ForEach-Object {
        Write-Host "  $_"
    }
    $e2eExitCode = $LASTEXITCODE
    $env:CI = $null  # Clear CI variable

    $ErrorActionPreference = $previousErrorActionPreference

    Write-Host ""
    if ($e2eExitCode -eq 0) {
        Print-Success "E2E tests passed"
    } else {
        Print-Error "E2E tests failed (exit code: $e2eExitCode)"
        Write-Host ""
        Write-Host "TIP: Make sure backend services are running:" -ForegroundColor Yellow
        Write-Host "   cd backend && docker-compose up -d" -ForegroundColor Gray
    }
}

Pop-Location

# ============================================
# Always restore database after E2E tests
# ============================================
Write-Host ""
Write-Host "Restoring database from backup..." -ForegroundColor Cyan
Push-Location "$repoRoot\backend\mongo-backup"

# Activate virtual environment (should already exist from backup step)
$venvPath = ".venv_backup"
$activateScript = Join-Path $venvPath "Scripts\Activate.ps1"
if (Test-Path $activateScript) {
    & $activateScript
}

$previousErrorActionPreference = $ErrorActionPreference
$ErrorActionPreference = "Continue"

python restore.py 2>&1 | ForEach-Object {
    Write-Host "  $_"
}
$restoreExitCode = $LASTEXITCODE

$ErrorActionPreference = $previousErrorActionPreference

Write-Host ""
if ($restoreExitCode -eq 0) {
    Write-Host "Database restored successfully" -ForegroundColor Green
} else {
    Write-Host "Database restore failed (exit code: $restoreExitCode)" -ForegroundColor Yellow
    Write-Host "   You may need to manually restore: cd backend/mongo-backup && python restore.py" -ForegroundColor Gray
}

Pop-Location

# ============================================
# 5. Secret Scanning (optional - warns if installed)
# ============================================
Print-Header "5/5: Secret Scanning"

if (Get-Command gitleaks -ErrorAction SilentlyContinue) {
    Push-Location $repoRoot
    
    Write-Host "Scanning for secrets..." -ForegroundColor Yellow
    $gitleaksOutput = gitleaks detect --source . --no-git 2>&1
    
    if ($LASTEXITCODE -eq 0) {
        Print-Success "No secrets detected"
    } else {
        Print-Error "Secrets detected! This would fail security scan in CI!"
        Write-Host $gitleaksOutput -ForegroundColor Red
    }
    
    Pop-Location
} else {
    Write-Host "    Gitleaks not installed - skipping secret scan" -ForegroundColor Yellow
    Write-Host "    Install: https://github.com/gitleaks/gitleaks#installing" -ForegroundColor Gray
}

# ============================================
# Summary
# ============================================
$duration = ((Get-Date) - $startTime).TotalSeconds
Write-Host ""
Print-Header "Summary"
Write-Host "Duration: $([math]::Round($duration, 2))s" -ForegroundColor Gray
Write-Host ""

if ($FailureCount -eq 0) {
    Write-Host "[SUCCESS] All checks passed! Push proceeding..." -ForegroundColor Green
    Write-Host ""
    exit 0
} else {
    Write-Host "[FAILED] $FailureCount check(s) failed!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Fix the issues above, or use:" -ForegroundColor Yellow
    Write-Host "  git push --no-verify" -ForegroundColor Yellow
    Write-Host "to skip these checks (not recommended)" -ForegroundColor Gray
    Write-Host ""
    exit 1
}
