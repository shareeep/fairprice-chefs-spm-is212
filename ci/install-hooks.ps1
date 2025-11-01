# Install Git Pre-Push Hook - Windows
# Run this once to set up automatic checks before pushing
# Mac/Linux users: run ./ci/install-hooks.sh instead

$repoRoot = Split-Path -Parent $PSScriptRoot
$hookFile = Join-Path $repoRoot ".git\hooks\pre-push"

Write-Host "Installing pre-push hook (Windows)..." -ForegroundColor Cyan

# Create the hook file
$hookContent = @"
#!/bin/sh
# Pre-push hook - runs automatically before every push
# Works on Windows, Mac, and Linux

echo "Running pre-push checks..."
echo ""

# Detect OS and run appropriate script
# Check for Windows first (look for common Windows paths)
if [ -d "/c/Windows" ] || [ -d "/mnt/c/Windows" ] || [ "`$OSTYPE" = "msys" ] || [ "`$OSTYPE" = "win32" ]; then
    # Windows - use PowerShell
    if [ -f "ci/pre-push-hook.ps1" ]; then
        powershell -ExecutionPolicy Bypass -File ci/pre-push-hook.ps1
        exit `$?
    fi
fi

# Mac/Linux - use bash
if [ -f "ci/pre-push-hook.sh" ]; then
    sh ci/pre-push-hook.sh
    exit `$?
fi

echo "Pre-push script not found!"
exit 1
"@

Set-Content -Path $hookFile -Value $hookContent -NoNewline

Write-Host "Pre-push hook installed!" -ForegroundColor Green
Write-Host ""
Write-Host "What happens now:" -ForegroundColor Yellow
Write-Host "  • Every time you push (any branch), checks run automatically"
Write-Host "  • Works with GitHub Desktop, VS Code, command line"
Write-Host "  • Takes ~1-2 minutes"
Write-Host "  • If checks fail, push is blocked"
Write-Host ""
Write-Host "To skip checks (emergency only):" -ForegroundColor Gray
Write-Host "  git push --no-verify"
Write-Host ""
Write-Host "To uninstall:" -ForegroundColor Gray
Write-Host "  Remove .git\hooks\pre-push"
Write-Host ""
Write-Host "Team members on Mac/Linux should run:" -ForegroundColor Cyan
Write-Host "  ./ci/install-hooks.sh"
Write-Host ""
