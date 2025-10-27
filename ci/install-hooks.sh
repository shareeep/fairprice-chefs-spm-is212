#!/bin/bash
# Install Git Pre-Push Hook - Mac/Linux
# Run this once to set up automatic checks before pushing
# Windows users: run .\ci\install-hooks.ps1 instead

REPO_ROOT=$(git rev-parse --show-toplevel)
HOOK_FILE="$REPO_ROOT/.git/hooks/pre-push"

echo "Installing pre-push hook (Mac/Linux)..."

# Create the hook file
cat > "$HOOK_FILE" << 'EOF'
#!/bin/sh
# Pre-push hook - runs automatically before every push
# Works on Windows, Mac, and Linux

echo "Running pre-push checks..."
echo ""

# Detect OS and run appropriate script
if [ -f "ci/pre-push-hook.sh" ]; then
    # Mac/Linux
    sh ci/pre-push-hook.sh
elif [ -f "ci/pre-push-hook.ps1" ]; then
    # Windows
    powershell -ExecutionPolicy Bypass -File ci/pre-push-hook.ps1
else
    echo "Pre-push script not found!"
    exit 1
fi

exit $?
EOF

# Make hook executable
chmod +x "$HOOK_FILE"
chmod +x "$REPO_ROOT/ci/pre-push-hook.sh"

echo "Pre-push hook installed!"
echo ""
echo "What happens now:"
echo "  • Every time you push (any branch), checks run automatically"
echo "  • Works with GitHub Desktop, VS Code, command line"
echo "  • Takes ~1-2 minutes"
echo "  • If checks fail, push is blocked"
echo ""
echo "To skip checks (emergency only):"
echo "  git push --no-verify"
echo ""
echo "To uninstall:"
echo "  rm .git/hooks/pre-push"
echo ""
echo "Team members on Windows should run:"
echo "  .\\ci\\install-hooks.ps1"
echo ""
