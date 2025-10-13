# 🛠️ Setup Instructions - Python Dev Tools

## Quick Install (Do This Now!)

### Step 1: Install Globally (Windows)

```powershell
# Install all dev tools at once
pip install ruff black pytest pytest-cov pip-audit bandit
```

**Verify installation:**
```powershell
ruff --version
black --version
pytest --version
```

You should see version numbers for each tool.

---

## Step 2: Test the Local Script Again

```powershell
# Now this should work!
.\verify-local.ps1 backend
```

**Expected output:**
```
Checking service: projects
  Installing dependencies...
  Running Ruff linter...
  ✅ Ruff passed for projects
  Running Black formatter check...
  ✅ Black passed for projects
  Running pytest...
  ✅ Tests passed for projects
```

---

## What We Added

### ✅ Updated `requirements.txt` for all services:

**Services updated:**
- `backend/projects/requirements.txt`
- `backend/tasks/requirements.txt`
- `backend/auth/requirements.txt`
- `backend/users/requirements.txt`

**Added to each:**
```txt
# Testing
pytest==8.3.2
pytest-cov==5.0.0

# Development tools
ruff==0.8.5
black==24.10.0
bandit[toml]==1.7.10
```

### ✅ Created `.ruff.toml` configuration

This file configures Ruff for all backend services with:
- Python 3.11+ target
- Black-compatible formatting
- Sensible rule set (catches bugs, enforces style)
- Pytest-specific rules

---

## Why Both Global + requirements.txt?

### Global Installation (Your Machine)
```powershell
pip install ruff black
```
✅ Works immediately  
✅ Use in any project  
✅ Fast local testing  

### requirements.txt (Team + CI)
```txt
ruff==0.8.5
black==24.10.0
```
✅ Same versions for everyone  
✅ CI uses these versions  
✅ Teammates get tools automatically  

**Both are good!** Global for you now, requirements.txt for CI and team.

---

## Optional: Format All Code Now

Want to auto-fix formatting issues?

```powershell
# Go to a service
cd backend/projects

# Auto-format with Black
black .

# Auto-fix Ruff issues
ruff check --fix .

# Check what would change (safe)
black --check .
ruff check .
```

**Tip:** Do this BEFORE pushing so CI doesn't complain!

---

## Troubleshooting

### "pip install failed"

Try with user flag:
```powershell
pip install --user ruff black pytest
```

### "Command not found: ruff" after install

Check if Python Scripts is in PATH:
```powershell
# Find where pip installed it
pip show ruff

# Add to PATH if needed (restart terminal after)
$env:Path += ";C:\Users\Shari\AppData\Local\Programs\Python\Python311\Scripts"
```

### "Black and Ruff conflict"

They shouldn't! `.ruff.toml` is configured to match Black's style.

If you see issues:
1. Run `black .` first
2. Then run `ruff check .`
3. Ruff respects Black's formatting

---

## Next Steps

1. ✅ Install tools: `pip install ruff black pytest`
2. ✅ Test locally: `.\verify-local.ps1 backend`
3. ✅ Commit changes:
   ```powershell
   git add .
   git commit -m "chore: Add Python dev tools to all services"
   ```
4. 🚀 Push to test CI:
   ```powershell
   git push origin dev/playwright
   ```

---

## Quick Reference

| Tool | Purpose | When to Run |
|------|---------|-------------|
| **ruff** | Fast Python linter | Before commit |
| **black** | Code formatter | Before commit |
| **pytest** | Run tests | Before commit |
| **bandit** | Security linter | Weekly/CI only |
| **pip-audit** | Check vulnerabilities | Weekly/CI only |

---

**Status:** Ready to test! Run `pip install ruff black pytest` then `.\verify-local.ps1 backend`
