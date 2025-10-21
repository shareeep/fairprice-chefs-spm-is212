# CI/CD Enhancement Guides

Complete documentation for implementing enhanced CI/CD features in the FairPrice SPM project.

---

> **Note:** This replaces the previous quick-start guide with comprehensive, modular documentation.

---

## ✅ What We Just Added

### 1. Auto-fix Scripts (Run FIRST!)

Automatically fix linting issues and generate a report of remaining problems:

**On Windows (PowerShell):**
```powershell
# Auto-fix all services
.\autofix.ps1 all

# Auto-fix specific service
.\autofix.ps1 projects
```

**On Mac/Linux (Bash):**
```bash
# Make executable first
chmod +x autofix.sh

# Auto-fix all services
./autofix.sh all

# Auto-fix specific service
./autofix.sh projects
```

**What it does:**
- ✨ Runs `black .` to auto-format all Python files
- 🔧 Runs `ruff check --fix` to auto-fix linting issues (import sorting, etc.)
- 📝 Generates a report of **unfixable issues** in `docs/ci-local-logs/`
- 💡 Provides Copilot prompts for manually fixing remaining issues

**Example output:**
```
============================================================
  Auto-fixing: projects
============================================================
[→] Running Black auto-formatter...
[✓] Black reformatted 3 file(s)
[→] Running Ruff auto-fix (safe fixes only)...
[✓] Ruff auto-fixed 2 issue(s)
[→] Checking for remaining unfixable issues...
[!] 16 unfixable issue(s) remain - saved to report

============================================================
  Summary
============================================================
Services Processed: 1
Issues Auto-fixed:  5
Unfixable Issues:   16
Duration:           4.23s

📄 Full report saved to:
   .\docs\ci-local-logs\unfixable-errors_2025-10-21_14-30-45.md
```

### 2. Local Testing Scripts (Test NOW!)

Run these **before pushing** to catch issues early:

**On Windows (PowerShell):**
```powershell
# Test everything
.\verify-local.ps1 all

# Test just frontend
.\verify-local.ps1 frontend

# Test just backend
.\verify-local.ps1 backend

# Test security only
.\verify-local.ps1 security
```

**On Mac/Linux (Bash):**
```bash
# Make executable first
chmod +x verify-local.sh

# Test everything
./verify-local.sh all

# Test just frontend
./verify-local.sh frontend

# Test just backend
./verify-local.sh backend

# Test security only
./verify-local.sh security
```

### 2. GitHub Actions Workflow (Auto-runs on push)

Created: `.github/workflows/security-quick.yml`

**What it does:**
- 🔒 **Gitleaks**: Scans for hardcoded secrets/credentials
- 🐳 **Hadolint**: Lints all Dockerfiles (auth, projects, tasks, users, project_utils)
- 📦 **Dependency Audit**: Checks frontend (bun audit) and backend (pip-audit) for known vulnerabilities

---

## 🧪 How to Test Right Now

## 🧪 Recommended Workflow

### Before Every Commit:

```powershell
# Step 1: Auto-fix what can be fixed
cd ci
.\autofix.ps1 all

# Step 2: Review unfixable issues report
# Open: docs\ci-local-logs\unfixable-errors_<timestamp>.md
# Use GitHub Copilot with the prompts provided

# Step 3: Verify everything passes
.\verify-local.ps1 all

# Step 4: Commit
git add .
git commit -m "Your message"
git push
```

### Step 1: Test Locally (2 minutes)

```powershell
# Windows
.\verify-local.ps1 frontend

# Expected output:
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#   Frontend Checks
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Running ESLint...
# ✅ ESLint passed
# Running production build...
# ✅ Build passed
# 
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#   Summary
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Duration: 45.2s
# ✅ All checks passed! Ready to push. 🚀
```

### Step 2: Test GitHub Actions (5 minutes)

```bash
# Commit and push these changes
git add .
git commit -m "Add CI: local testing scripts + security workflow"
git push origin dev/playwright

# Then go to GitHub:
# https://github.com/shareeep/fairprice-chefs-spm-is212/actions
# 
# You should see "Security - Quick Checks" running
```

### Step 3: Verify Results

Watch for these jobs in GitHub Actions:
- 🔒 Secret Scanning (gitleaks)
- 🐳 Dockerfile Linting (hadolint) - runs for each service
- 📦 Dependency Audit
- 📊 Security Summary

---

## ⚙️ Prerequisites

### For Local Scripts

**Install these tools:**

```powershell
# Windows (with scoop or chocolatey)
scoop install gitleaks
# or
choco install gitleaks

# Mac
brew install gitleaks

# Python tools (all platforms)
pip install ruff black pytest pytest-cov pip-audit
```

**Don't have these yet?** The script will warn you but still run other checks.

### For GitHub Actions

✅ **Nothing!** It works out of the box. GitHub provides all tools in the runner.

---

## 🎯 What Happens Next

### If Local Script Passes ✅
```
✅ All checks passed! Ready to push. 🚀
```
→ Safe to push your code!

### If Local Script Fails ❌
```
❌ 3 check(s) failed. Fix issues before pushing.
```
→ Fix the issues shown in red, then re-run the script.

### If GitHub Actions Fails 🚨

You'll get a notification. Common issues:

1. **Gitleaks finds secrets**
   - Remove hardcoded passwords/API keys
   - Use environment variables instead
   - Add to `.gitignore` if needed

2. **Hadolint fails**
   - Check Dockerfile best practices
   - Example: Don't use `USER root`, pin image versions

3. **Dependencies have vulnerabilities**
   - Update vulnerable packages
   - Check `bun audit` / `pip-audit` output

---

## 📊 Local vs CI - When to Use What

| Check | Local | CI | When |
|-------|-------|----|----- |
| **ESLint** | ✅ Always | ✅ Always | Before every commit |
| **TypeScript** | ✅ Always | ✅ Always | Before every commit |
| **Build** | ✅ Always | ✅ Always | Before every commit |
| **Ruff/Black** | ✅ Recommended | ✅ Always | Before every commit |
| **Pytest** | ✅ Recommended | ✅ Always | When changing backend |
| **Gitleaks** | ⚡ Quick check | ✅ Always | Before pushing |
| **Hadolint** | ⚡ Optional | ✅ Always | When changing Dockerfiles |
| **Playwright E2E** | 🐌 Rarely | ✅ Nightly | Manual/before release |

**Philosophy:**
- **Local**: Fast feedback loop (< 1 min for frontend, < 3 min for backend)
- **CI**: Comprehensive checks (everything must pass before merge)

---

## 🔧 Customization

### Make Script Faster

Edit `verify-local.ps1` or `verify-local.sh`:

```bash
# Skip security checks
./verify-local.sh frontend  # Only checks frontend

# Skip a specific service
# Edit the $services array in the script
```

### Make CI Less Strict

Edit `.github/workflows/security-quick.yml`:

```yaml
# Make hadolint non-blocking
- name: Run Hadolint
  continue-on-error: true  # Add this
```

### Add More Checks

Want to add backend unit tests to local script?

```bash
# Already included! Just make sure you have pytest installed
pip install pytest pytest-cov
```

---

## 🐛 Troubleshooting

### "Command not found: ruff"

```bash
pip install ruff
```

### "Command not found: gitleaks"

**Windows:**
```powershell
scoop install gitleaks
```

**Mac:**
```bash
brew install gitleaks
```

**Linux:**
```bash
# Download from https://github.com/gitleaks/gitleaks/releases
wget https://github.com/gitleaks/gitleaks/releases/download/v8.18.0/gitleaks_8.18.0_linux_x64.tar.gz
tar -xzf gitleaks_8.18.0_linux_x64.tar.gz
sudo mv gitleaks /usr/local/bin/
```

### "Bun not found"

Install Bun:
```powershell
# Windows
powershell -c "irm bun.sh/install.ps1 | iex"

# Mac/Linux
curl -fsSL https://bun.sh/install | bash
```


1. **Phase 1: Core CI** (`.github/workflows/ci-core.yml`)
   - Frontend lint/build on every push
   - Backend ruff/black/pytest on every push
   - Target: < 5 min runtime

2. **Phase 2: Coverage Gates** (`.github/workflows/ci-coverage.yml`)
   - Require 70%+ test coverage
   - Add bandit security scanning
   - Target: < 8 min runtime

3. **Phase 3: E2E Tests** (`.github/workflows/ci-e2e.yml`)
   - Playwright tests (nightly)
   - Container scanning with Trivy
   - Target: < 30 min runtime