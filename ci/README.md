# CI/CD Setup for FairPrice SPM

This directory contains all CI/CD related files for the FairPrice Chef's Project Management System.

## 📁 What's in this folder?

### 🚀 Quick Start Guides
- **[GET-STARTED.md](GET-STARTED.md)** - **START HERE!** Super simple guide to run local tests
- **[CI-QUICKSTART.md](CI-QUICKSTART.md)** - Detailed testing guide with more explanations
- **[PYTHON-SETUP.md](PYTHON-SETUP.md)** - How to install Python linting/testing tools

### 📜 Testing Scripts
- **[verify-local.ps1](verify-local.ps1)** - Run tests on Windows (PowerShell)
- **[verify-local.sh](verify-local.sh)** - Run tests on Mac/Linux (Bash)

### 📖 Documentation
- **[cipipeline.md](cipipeline.md)** - Complete CI/CD roadmap (4 phases)
- **[CI-IMPLEMENTATION-SUMMARY.md](CI-IMPLEMENTATION-SUMMARY.md)** - What we built and why
- **[QUICK-FIX-GUIDE.md](QUICK-FIX-GUIDE.md)** - How to fix common issues found by tests
- **[GIT-HOOKS-SETUP.md](GIT-HOOKS-SETUP.md)** - Optional: Auto-run tests on git commit

### ⚙️ Configuration
- **[.ruff.toml](.ruff.toml)** - Python linting configuration (shared across all backend services)

### 🧪 Tests
- **tests/** - CI-related test files

## 🎯 Quick Commands

### Run All Tests (Windows)
```powershell
cd ci
.\verify-local.ps1 all
```

### Run All Tests (Mac/Linux)
```bash
cd ci
./verify-local.sh all
```

### Run Specific Tests
```powershell
# Just frontend
.\verify-local.ps1 frontend

# Just backend
.\verify-local.ps1 backend

# Just security checks
.\verify-local.ps1 security
```

## 🔄 GitHub Actions

Our automated CI runs on every push and PR:
- Location: `../.github/workflows/security-tests.yml`
- Jobs: Secret scanning, Dockerfile linting, dependency auditing
- Status: Check the "Actions" tab on GitHub after pushing

## 📚 How to Use

1. **First time?** Read [GET-STARTED.md](GET-STARTED.md)
2. **Want details?** Check [CI-QUICKSTART.md](CI-QUICKSTART.md)
3. **Found issues?** Use [QUICK-FIX-GUIDE.md](QUICK-FIX-GUIDE.md)
4. **Planning ahead?** See [cipipeline.md](cipipeline.md) for Phase 2+

## 💡 Why CI?

CI (Continuous Integration) helps you:
- ✅ Catch bugs before they reach production
- ✅ Prevent secrets from being committed
- ✅ Ensure code quality and consistency
- ✅ Make code reviews faster and easier
- ✅ Build confidence in your changes

## 🆘 Need Help?

- Check [CI-QUICKSTART.md](CI-QUICKSTART.md) troubleshooting section
- Look at the error messages - they usually tell you what's wrong
- Run tests locally before pushing to catch issues early
- Ask your team for help if stuck!

---

**Remember:** These tools are here to help you, not slow you down. Start with what's easy, fix critical issues first! 🚀
