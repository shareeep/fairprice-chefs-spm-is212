#!/usr/bin/env pwsh
<#
.SYNOPSIS
    Run E2E tests with automatic database backup and restore

.DESCRIPTION
    This script:
    1. Backs up the MongoDB database
    2. Runs Playwright E2E tests
    3. Always restores the database after tests (to leave no trace)

.PARAMETER TestPath
    Specific test file or pattern to run (default: all tests)

.EXAMPLE
    .\e2e-with-backup.ps1
    Run all tests with backup and restore

.EXAMPLE
    .\e2e-with-backup.ps1 -TestPath "playwright/tests/task-lifecycle.spec.ts"
    Run specific test with backup and restore
#>

param(
    [string]$TestPath = ""
)

$ErrorActionPreference = "Stop"

# Colors for output
function Write-ColorOutput($ForegroundColor) {
    $fc = $host.UI.RawUI.ForegroundColor
    $host.UI.RawUI.ForegroundColor = $ForegroundColor
    if ($args) {
        Write-Output $args
    }
    $host.UI.RawUI.ForegroundColor = $fc
}

Write-Host "`n============================================" -ForegroundColor Cyan
Write-Host "E2E Test Runner with Database Protection" -ForegroundColor Cyan
Write-Host "============================================`n" -ForegroundColor Cyan

# Get script directory
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir = Split-Path -Parent $ScriptDir
$BackendDir = Join-Path $RootDir "backend"
$mongoBackupDir = Join-Path $backendDir "mongo-backup"
$FrontendDir = Join-Path $RootDir "frontend"

# Step 1: Backup Database
Write-Host "STEP 1: Backing up database..." -ForegroundColor Yellow
Push-Location $mongoBackupDir
try {
    python backup.py
    if ($LASTEXITCODE -ne 0) {
        Write-ColorOutput Red " Backup failed!"
        exit 1
    }
} catch {
    Write-ColorOutput Red " Backup failed: $_"
    exit 1
} finally {
    Pop-Location
}

Write-Host "`n Database backed up successfully!`n" -ForegroundColor Green

# Step 2: Run Tests
Write-Host " STEP 2: Running E2E tests..." -ForegroundColor Yellow
Push-Location $frontendDir
try {
    if ($TestPath) {
        Write-Host "Running specific test: $TestPath" -ForegroundColor Gray
        bunx playwright test $TestPath --project=chromium
    } else {
        Write-Host "Running all tests" -ForegroundColor Gray
        bunx playwright test --project=chromium
    }
    
    $testExitCode = $LASTEXITCODE
    
    if ($testExitCode -eq 0) {
        Write-Host "`n All tests passed!`n" -ForegroundColor Green
    } else {
        Write-Host "`n  Some tests failed (exit code: $testExitCode)`n" -ForegroundColor Red
    }
    
    # Step 3: Always Restore Database
    Write-Host " STEP 3: Restoring database from backup..." -ForegroundColor Yellow
    Pop-Location
    Push-Location $mongoBackupDir
    
    python restore.py
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "`n Database restored successfully!`n" -ForegroundColor Green
    } else {
        Write-Host "`n Database restore failed!`n" -ForegroundColor Red
    }
    
    Pop-Location
    
    if ($testExitCode -ne 0) {
        exit $testExitCode
    }
    
} catch {
    Write-ColorOutput Red " Test execution failed: $_"
    exit 1
} finally {
    Pop-Location
}

Write-Host "============================================" -ForegroundColor Cyan
Write-Host "Test run completed!" -ForegroundColor Cyan
Write-Host "============================================`n" -ForegroundColor Cyan
