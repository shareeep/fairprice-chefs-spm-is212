# Git Hooks Setup (Optional but Recommended)

Pre-push hook (local)

Add a .git/hooks/pre-push script that runs gitleaks protect --staged

If it fails, Git rejects the push locally (before it ever hits GitHub).

Server-side enforcement (branch protection)

In GitHub → Settings → Branch protection rules

Require the CI to pass before merge into main (so even if a dev pushes bad code, it can’t be merged).

Pre-receive hooks (enterprise/self-hosted)

GitHub Enterprise or GitLab CE lets you reject pushes at the server side based on gitleaks results.



This will automatically run checks before you commit.

## Quick Setup

### Option 1: Simple Pre-Push Hook (Recommended)

This runs checks before pushing (not before every commit, less annoying):

**Windows:**
```powershell
# Copy this to .git/hooks/pre-push
@echo off
echo Running pre-push checks...
powershell -File verify-local.ps1 all
if %ERRORLEVEL% neq 0 (
    echo.
    echo Push aborted due to failed checks.
    echo Fix issues above or use 'git push --no-verify' to skip.
    exit 1
)
```

**Mac/Linux:**
```bash
#!/bin/bash
# Copy this to .git/hooks/pre-push

echo "Running pre-push checks..."
./verify-local.sh all

if [ $? -ne 0 ]; then
    echo ""
    echo "Push aborted due to failed checks."
    echo "Fix issues above or use 'git push --no-verify' to skip."
    exit 1
fi
```

### Installation

```bash
# Mac/Linux
cp .git/hooks/pre-push.sample .git/hooks/pre-push
# Edit the file and paste the script above
chmod +x .git/hooks/pre-push

# Windows
# Create .git/hooks/pre-push (no extension)
# Paste the Windows script above
```

### Option 2: Use Husky (For teams)

If your team wants automated hooks:

```bash
# Install husky
cd frontend
bun add -D husky
bunx husky init

# Add pre-push hook
echo "npm run pre-push" > .husky/pre-push

# Add script to package.json
# "pre-push": "cd .. && ./verify-local.sh all"
```

## Benefits

✅ Catches issues before they reach CI  
✅ Saves CI minutes  
✅ Faster feedback loop  
✅ Prevents embarrassing "fix lint" commits  

## Drawbacks

❌ Adds ~1-2 min to push time  
❌ Can be annoying if hooks are too strict  

**Tip:** Use `git push --no-verify` to skip hooks when needed (but sparingly!).

---

## What to Use When

**No hooks (manual):**
- Run `./verify-local.ps1` manually before pushing
- Good for solo developers
- Most flexible

**Pre-push hook:**
- Automatic checks before push (not commit)
- Good balance of safety and speed
- Can skip with `--no-verify`

**Pre-commit hook (not recommended):**
- Runs on every commit
- Too slow for rapid development
- Annoying for WIP commits

**Recommendation:** Start with manual, add pre-push hook once you're comfortable with the script.
