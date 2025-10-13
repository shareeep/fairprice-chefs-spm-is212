# 🚀 Quick Start Guide - CI Implementation

**Created:** 2025-10-13  
**Status:** Ready to test!

---

## ✅ What We Just Added

### 1. Local Testing Scripts (Test NOW!)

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

**Triggers:**
- Every push to `main`, `dev`, or `dev/**` branches
- Every pull request to `main` or `dev`
- Manual trigger (workflow_dispatch)

---

## 🧪 How to Test Right Now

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

### GitHub Action Fails on Hadolint

Check which Dockerfile is failing:
1. Go to Actions tab
2. Click the failed job
3. Look for the service name in the matrix

Common fixes:
- Use specific image versions (not `latest`)
- Don't run as root user
- Pin package versions

---

## 📈 Next Steps

Once this works, you can add:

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

See `cipipeline.md` for full roadmap.

---

## 🎉 Success Criteria

You'll know this is working when:

1. ✅ Local script runs in < 2 min for frontend
2. ✅ Local script catches ESLint errors before push
3. ✅ GitHub Actions shows green checkmark on PRs
4. ✅ No secrets leak into the repo (gitleaks catches them)
5. ✅ Dockerfiles follow best practices (hadolint enforces)

---

## 🤔 Questions?

**Q: Do I have to run local script every time?**  
A: No, but it's recommended. CI will catch issues, but local is faster feedback.

**Q: Can I skip checks?**  
A: Locally yes (just don't run the script). In CI, everything must pass.

**Q: What if CI is too slow?**  
A: We'll optimize in Phase 1. This security workflow is < 2 min.

**Q: Why is dependency audit non-blocking?**  
A: To avoid false positives. Once stable, we'll make it blocking.

---

**Ready to test?** Run `.\verify-local.ps1 all` now! 🚀
