# CI/CD Documentation

> **Complete guide to Continuous Integration & Pre-Push Checks**  
> Last Updated: November 1, 2025

---

## Table of Contents

1. [Overview](#overview)
2. [Pre-Push Checks (Local)](#pre-push-checks-local)
3. [GitHub Actions Workflows (Remote)](#github-actions-workflows-remote)
4. [Comparison Matrix](#comparison-matrix)
5. [Backend Services Testing Status](#backend-services-testing-status)
6. [Setup & Installation](#setup--installation)
7. [Troubleshooting](#troubleshooting)

---

## Overview

This project uses a **two-layer testing strategy**:

1. **Pre-Push Hooks (Local)** - Fast checks before code leaves your machine
2. **GitHub Actions (CI)** - Comprehensive checks in the cloud

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Developer      │────▶│  Pre-Push Hook  │────▶│  GitHub Actions │
│  Commits Code   │     │  (1-2 minutes)  │     │  (3-5 minutes)  │
└─────────────────┘     └─────────────────┘     └─────────────────┘
                              ▲                          │
                              │                          │
                              └──────────────────────────┘
                         Same checks, different environments
```

### Why Two Layers?

- **Pre-Push (Local)**: Catch issues EARLY, save time, reduce failed CI runs
- **GitHub Actions (CI)**: Official gatekeeper, consistent environment, team-wide enforcement

---

## Pre-Push Checks (Local)

### 📍 Location
- **Script (Windows)**: `ci/pre-push-hook.ps1`
- **Script (Mac/Linux)**: `ci/pre-push-hook.sh`
- **Hook File**: `.git/hooks/pre-push` (auto-generated)

### ⚡ Triggers
- Runs **automatically** before every `git push`
- Works with: GitHub Desktop, VS Code, Command Line
- Bypass: `git push --no-verify` (emergency only!)

### 🧪 What It Checks

#### 1. Frontend Build (CRITICAL)
```yaml
Status: ✅ MUST PASS
Tool: Bun
Timeout: ~10-20s
```
**What it does:**
- Runs `bun run build` in `frontend/`
- TypeScript compilation
- Vite production build
- Checks bundle size warnings

**Fail conditions:**
- ❌ Build fails
- ❌ TypeScript errors (blocking)
- ⚠️ Large bundle warnings (non-blocking)

#### 2. Backend Unit Tests (70% Coverage)
```yaml
Status: ✅ MUST PASS
Tool: pytest + pytest-cov
Timeout: ~30-60s per service
```
**What it does:**
- **Smart detection**: Only tests CHANGED services
- Creates isolated virtual environment (`.venv_ci/`)
- Caches dependencies (checks `requirements.txt` hash)
- Runs tests with coverage requirement

**Services tested** (only if changed):
- `comments`
- `subtasks`
- `recurring_tasks`
- `users`
- `notification/comments_email`
- `notification/comments_inapp`
- `notification/daily_digest`
- `notification/notification_center`
- `notification/notification_settings`
- `notification/tasks_email`
- `notification/tasks_inapp`

**Fail conditions:**
- ❌ Any test fails
- ❌ Coverage < 70% for changed service
- ❌ Dependencies fail to install

**Performance optimizations:**
- ✅ Reuses virtual environment if unchanged
- ✅ Skips services with no changes
- ✅ Parallel-safe (one service at a time)

#### 3. Secret Scanning (CRITICAL)
```yaml
Status: ⚠️ Optional (requires Gitleaks)
Tool: Gitleaks
Timeout: ~5-10s
```
**What it does:**
- Scans for hardcoded secrets (API keys, passwords, tokens)
- Checks all files in working directory

**Fail conditions:**
- ❌ Secrets detected (blocks push in CI!)

**If not installed:**
- Shows warning but allows push
- Install: https://github.com/gitleaks/gitleaks#installing

### 📊 Output Example

```bash
========================================
  Pre-Push Checks
========================================
Running comprehensive checks before push...
(Use 'git push --no-verify' to skip if needed)

========================================
  1/3: Frontend Build
========================================
Frontend changes detected, building...
✓ built in 10.35s
[PASS] Frontend build passed

========================================
  2/3: Backend Unit Tests & Coverage
========================================
Detecting changed services...
Changed services: users, comments

  Testing users...
    → Using cached dependencies
    → Running tests with coverage...
    [PASS] users passed (>=70% coverage)

  Testing comments...
    → Using cached dependencies
    → Running tests with coverage...
    [PASS] comments passed (>=70% coverage)

  Results: 2 passed, 0 failed, 9 skipped
  [PASS] Passed: users, comments
  [SKIP] No changes: subtasks, recurring_tasks, ...

========================================
  3/3: Secret Scanning
========================================
Scanning for secrets...
[PASS] No secrets detected

========================================
  Summary
========================================
Duration: 42s

[SUCCESS] All checks passed! Push proceeding...
```

### 🎯 When Pre-Push Runs

| Action | Pre-Push Triggered? |
|--------|---------------------|
| `git push` | ✅ Yes |
| `git push origin main` | ✅ Yes |
| GitHub Desktop "Push" | ✅ Yes |
| VS Code "Push" button | ✅ Yes |
| `git commit` | ❌ No |
| `git pull` | ❌ No |
| `git push --no-verify` | ❌ No (bypass) |

---

## GitHub Actions Workflows (Remote)

### 📍 Location
`.github/workflows/`

### 🔀 Three Workflows

#### 1. Backend Unit Tests (`backend-tests.yml`)

**Triggers:**
- Push to `dev/ci` or `main`
- Pull requests to `main`
- Manual trigger

**Matrix Strategy:**
```yaml
Parallel Jobs: 11 services
Fail-Fast: false (all jobs run even if one fails)
Timeout: 10 minutes per service
```

**Services tested:**
- `comments`
- `subtasks`
- `recurring_tasks`
- `users`
- `notification/comments_email`
- `notification/comments_inapp`
- `notification/daily_digest`
- `notification/notification_center`
- `notification/notification_settings`
- `notification/tasks_email`
- `notification/tasks_inapp`

**What it does:**
1. Checks out code
2. Sets up Python 3.11
3. Caches pip dependencies
4. Installs dependencies + pytest
5. Runs tests with 70% coverage requirement
6. Uploads coverage reports (HTML + JSON)

**Artifacts:**
- `coverage-html-{service}` (7 days)
- `coverage-json-{service}` (7 days)

**Fail conditions:**
- ❌ Any test fails
- ❌ Coverage < 70%
- ❌ No tests found (warning only)

#### 2. Lint & Security (`lint-security.yml`)

**Triggers:**
- Push to `dev/ci` or `main`
- Pull requests to `main`
- Manual trigger

**Jobs:**

##### Frontend Lint
```yaml
Status: Build MUST PASS, linting warns only
Tools: ESLint, TypeScript, Bun
Timeout: 10 minutes
```
- ESLint: ⚠️ Warnings only (continue-on-error)
- TypeScript: ⚠️ Warnings only (continue-on-error)
- **Build: ✅ MUST PASS** (blocks merge)

##### Backend Lint
```yaml
Status: ⚠️ Warnings only
Tools: Ruff, Black, Hadolint
Matrix: 9 services (all services, not just ones with tests)
Timeout: 8 minutes per service
```
Services: `auth, projects, tasks, users, comments, project_utils_service, reports-service, subtasks, timesheet`

Checks:
- Ruff lint (Python code quality)
- Black format check (Python formatting)
- Hadolint (Dockerfile linting)

All checks: `continue-on-error: true` (warns but doesn't block)

##### Security Scan
```yaml
Status: ✅ MUST PASS
Tool: Gitleaks
```
- Scans for secrets in entire repository
- **Blocks merge if secrets found**

**Final Status Check:**
- ❌ **BLOCKING**: Frontend build fails OR secrets detected
- ⚠️ **WARNING**: Backend linting issues (don't block)

#### 3. E2E Tests (`e2e-tests.yml`)

**Status:** ⚠️ NOT IN USE (manual trigger only)

**Triggers:**
- Manual trigger only (`workflow_dispatch`)
- Commented out: PRs to main

**What it would do:**
1. Set up Bun
2. Install Playwright browsers
3. Start backend (currently disabled - see comments)
4. Run Playwright E2E tests
5. Upload test reports

**Current limitations:**
- Backend services not started in CI
- Needs configuration for one of:
  1. Docker Compose in CI
  2. Staging environment URL
  3. Mock backend (not true E2E)

---

## Comparison Matrix

### Feature Comparison

| Feature | Pre-Push (Local) | GitHub Actions (CI) |
|---------|------------------|---------------------|
| **Environment** | Your machine | Ubuntu VM (cloud) |
| **Triggers** | Every `git push` | Push to specific branches |
| **Duration** | 1-2 minutes | 3-5 minutes |
| **Can be bypassed?** | ✅ Yes (`--no-verify`) | ❌ No |
| **Smart detection?** | ✅ Yes (changed services only) | ❌ No (always all services) |
| **Dependency caching** | ✅ Yes (local `.venv_ci`) | ✅ Yes (GitHub cache) |
| **Coverage artifacts** | ❌ No | ✅ Yes (7 days) |
| **Blocks merge?** | ❌ No (local only) | ✅ Yes (if fails) |
| **Team visibility** | ❌ No | ✅ Yes (PR checks) |
| **Cost** | 🆓 Free (local CPU) | 🆓 Free (2000 min/month) |

### Check Comparison

| Check | Pre-Push | `backend-tests.yml` | `lint-security.yml` | `e2e-tests.yml` |
|-------|----------|---------------------|---------------------|-----------------|
| **Frontend Build** | ✅ BLOCKING | ❌ | ✅ BLOCKING | ❌ |
| **Frontend Lint** | ❌ | ❌ | ⚠️ Warning | ❌ |
| **Backend Tests** | ✅ BLOCKING (changed only) | ✅ BLOCKING (all) | ❌ | ❌ |
| **Backend Lint** | ❌ | ❌ | ⚠️ Warning | ❌ |
| **Secret Scan** | ⚠️ Optional | ❌ | ✅ BLOCKING | ❌ |
| **E2E Tests** | ❌ | ❌ | ❌ | ⚠️ Manual only |

**Legend:**
- ✅ BLOCKING: Fails the check, blocks push/merge
- ⚠️ Warning: Shows warnings, doesn't block
- ❌ Not included

### When Checks Run

```
Developer writes code
         │
         ▼
    git commit
         │
         ▼
    git push ──────────────┬───▶ Pre-Push Hook
         │                 │     ├─ Frontend build
         │                 │     ├─ Backend tests
         │                 │     └─ Secret scan
         │                 │
         │                 ▼
         │           [PASS or FAIL]
         │                 │
         │                 ▼ (if PASS)
         ▼
    Push to GitHub
         │
         ▼
    GitHub Actions ────────┬───▶ backend-tests.yml
         │                 │     └─ All 11 services
         │                 │
         │                 ├───▶ lint-security.yml
         │                 │     ├─ Frontend (build + lint)
         │                 │     ├─ Backend (lint all)
         │                 │     └─ Gitleaks
         │                 │
         │                 └───▶ e2e-tests.yml (manual)
         │
         ▼
    [All checks must pass]
         │
         ▼
    Merge allowed ✅
```

---

## Backend Services Testing Status

### ✅ Services WITH Tests (11)

| Service | Test File(s) | Coverage Requirement | Pre-Push | CI |
|---------|--------------|----------------------|----------|-----|
| `comments` | `test_comments.py` | 70% | ✅ | ✅ |
| `subtasks` | `test_subtasks_unittest.py` | 70% | ✅ | ✅ |
| `recurring_tasks` | `test_recurring_tasks.py`<br>`test_recurring_service_unit.py` | 70% | ✅ | ✅ |
| `users` | `test_users_unittest.py` | 70% | ✅ | ✅ |
| `notification/comments_email` | `test_comments_email_unittest.py` | 70% | ✅ | ✅ |
| `notification/comments_inapp` | `test_comments_inapp_unittest.py` | 70% | ✅ | ✅ |
| `notification/daily_digest` | `test_daily_digest_unittest.py` | 70% | ✅ | ✅ |
| `notification/notification_center` | `test_notification_center_unittest.py` | 70% | ✅ | ✅ |
| `notification/notification_settings` | `test_notification_settings_unittest.py` | 70% | ✅ | ✅ |
| `notification/tasks_email` | `test_task_email_unittest.py` | 70% | ✅ | ✅ |
| `notification/tasks_inapp` | `test_task_inapp_unittest.py` | 70% | ✅ | ✅ |

### ❌ Services WITHOUT Tests (6)

| Service | Why Not Tested? | Action Required |
|---------|-----------------|-----------------|
| `auth` | No test files | Add `test_auth.py` |
| `projects` | Empty `tests/` folder | Add test files |
| `tasks` | No test files | Add `test_tasks.py` |
| `project_utils_service` | No test files | Add tests |
| `reports-service` | Tests in wrong location* | Move to service dir |
| `timesheet` | Tests in wrong location* | Move to service dir |

**\* Note:** These services have tests in `backend/tests/` folder but need to be refactored to follow the standard pattern (tests inside each service directory).

### 🔄 Services in Transition

| Service | Current Status | Location |
|---------|----------------|----------|
| `reports-service` | Has tests | `backend/tests/test_reports_service.py` |
| `team-summary-service` | Has tests | `backend/tests/test_team_summary_service.py` |
| `timesheet` | Has tests | `backend/tests/test_timesheet_service.py` |

**Migration needed:** Move tests from `backend/tests/` to individual service directories to be included in CI.

---

## Setup & Installation

### Initial Setup (One-Time)

#### Windows
```powershell
# Run from repository root
.\ci\install-hooks.ps1
```

#### Mac/Linux
```bash
# Run from repository root
./ci/install-hooks.sh
```

**What this does:**
1. Creates `.git/hooks/pre-push` file
2. Makes it executable (Mac/Linux)
3. Configures OS detection (auto-selects PowerShell or Bash)

### Verify Installation

```bash
# Check if hook exists
ls -la .git/hooks/pre-push  # Mac/Linux
dir .git\hooks\pre-push      # Windows

# Test it (won't actually push)
git push --dry-run
```

### Requirements

#### Local (Pre-Push)
- **Python 3.11+** (for backend tests)
- **Bun** (for frontend build)
- **Gitleaks** (optional, for secret scanning)

#### GitHub Actions (CI)
- No local requirements
- Runs in GitHub cloud
- Uses GitHub Actions minutes (2000/month free)

---

## Troubleshooting

### Pre-Push Issues

#### ❌ "bash: ci/pre-push-hook.sh: No such file or directory"

**Cause:** On Windows, Git Bash is trying to run Linux script

**Fix:**
```powershell
# Reinstall hooks (Windows)
.\ci\install-hooks.ps1
```

The hook should now detect Windows and use PowerShell.

---

#### ❌ "python: command not found"

**Cause:** Python not installed or not in PATH

**Fix:**
```bash
# Check Python
python --version    # Windows
python3 --version   # Mac/Linux

# Install if missing
# Windows: https://www.python.org/downloads/
# Mac: brew install python3
# Linux: sudo apt install python3
```

---

#### ❌ "Coverage below 70%"

**Cause:** Your changes reduced test coverage

**Fix:**
```bash
# Run tests locally to see coverage
cd backend/[service]
pytest -v --cov=. --cov-report=term-missing

# Add tests for uncovered lines
# Look for lines marked with "!!!!!!"
```

---

#### ❌ "Frontend build failed"

**Cause:** TypeScript errors, missing dependencies, or build issues

**Fix:**
```bash
cd frontend

# Check for TypeScript errors
bun run type-check

# Try build locally
bun run build

# Fix errors, then try again
```

---

#### ❌ Tests pass locally but fail in pre-push

**Possible causes:**
1. **Virtual environment mismatch**: Pre-push uses `.venv_ci/`, you might use different venv
2. **Dependencies out of sync**: `requirements.txt` changed

**Fix:**
```bash
cd backend/[service]

# Clean virtual environment
rm -rf .venv_ci  # Mac/Linux
rmdir /s .venv_ci  # Windows

# Try push again (will recreate venv)
git push
```

---

#### ⚠️ Bypass Pre-Push (Emergency Only)

```bash
# Skip ALL pre-push checks
git push --no-verify

# WARNING: CI will still run and may fail!
```

**When to use:**
- Emergency hotfix
- You know checks will fail but need to push anyway
- Working on a feature branch (not main)

**When NOT to use:**
- Regular development
- Pushing to `main` or `dev/ci`
- If you're unsure

---

### GitHub Actions Issues

#### ❌ "Some services failed unit tests"

**Cause:** Tests fail in CI but passed locally (or you bypassed pre-push)

**Fix:**
1. Check CI logs in GitHub Actions tab
2. Download coverage reports from Artifacts
3. Fix failing tests
4. Push again

---

#### ❌ "Secrets detected!"

**Cause:** You committed API keys, passwords, or tokens

**Fix:**
```bash
# Find the secret
gitleaks detect --source . --verbose

# Remove it from code
# DO NOT just delete and recommit - it's in git history!

# If in git history, you need to:
# 1. Remove from current files
# 2. Use git filter-branch or BFG Repo Cleaner
# 3. Force push (coordinate with team!)

# Better: Use environment variables
# .env files (add to .gitignore)
SUPABASE_KEY=your-key-here
```

---

#### ❌ "Coverage < 70% but pre-push passed"

**Cause:** Pre-push only tests CHANGED services, CI tests ALL services

**Possible reasons:**
1. You changed a file that affected another service
2. Shared code changed (affects multiple services)
3. Requirements changed

**Fix:**
- Check which service failed in CI
- Run tests for that service locally
- Add more tests

---

#### ⚠️ "Backend linting issues"

**Cause:** Code style issues (Ruff, Black, Hadolint)

**Fix:**
```bash
# Auto-fix Python formatting
cd backend/[service]
black .

# Check Ruff issues
ruff check . --fix

# Preview Dockerfile issues
hadolint Dockerfile
```

**Note:** These are warnings only, won't block merge!

---

### Common Questions

#### Q: Why do tests run twice (local + CI)?

**A:** Different purposes:
- **Local (Pre-Push)**: Fast feedback, catch obvious issues early, only changed services
- **CI (GitHub Actions)**: Official record, all services, team visibility, blocks merge

#### Q: Can I disable pre-push checks?

**A:** Yes, but not recommended:
```bash
# Temporary (one push)
git push --no-verify

# Permanent (delete hook)
rm .git/hooks/pre-push
```

CI will still run and may fail!

#### Q: Why does CI take longer than pre-push?

**A:** Several reasons:
1. CI tests ALL services (pre-push only changed ones)
2. CI runs 3 workflows (tests, lint, security)
3. CI starts from scratch (cold start)
4. CI runs in parallel but waits for all jobs

#### Q: What happens if I bypass pre-push and CI fails?

**A:**
1. Push succeeds (code is on GitHub)
2. CI runs automatically
3. CI fails (red ❌ on PR)
4. Merge is blocked until fixed
5. You need to fix and push again
6. CI runs again (uses more minutes)

**Recommendation:** Don't bypass pre-push unless necessary!

#### Q: How do I add tests for a new service?

**A:**
1. Create `test_[service].py` in service directory
2. Write tests with pytest
3. Ensure ≥70% coverage
4. Add service to `.github/workflows/backend-tests.yml` matrix
5. Add service to `ci/pre-push-hook.sh` and `ci/pre-push-hook.ps1` services array

#### Q: Can I run pre-push checks manually?

**A:** Yes!
```bash
# Windows
.\ci\pre-push-hook.ps1

# Mac/Linux
./ci/pre-push-hook.sh
```

---

## Best Practices

### ✅ DO

1. **Install pre-push hooks** - Catch issues early
2. **Write tests for new features** - Maintain ≥70% coverage
3. **Run tests locally before pushing** - Faster feedback
4. **Check CI logs when it fails** - Learn from failures
5. **Keep dependencies updated** - Avoid version conflicts
6. **Use environment variables** - Never commit secrets

### ❌ DON'T

1. **Don't bypass pre-push regularly** - It's there to help you
2. **Don't commit secrets** - Use .env files
3. **Don't push broken code to main** - Use feature branches
4. **Don't ignore linting warnings** - Fix them eventually
5. **Don't skip writing tests** - They save time in the long run
6. **Don't force push without coordinating** - Talk to team first

---

## Maintenance

### Regular Tasks

#### Weekly
- [ ] Check CI minutes usage (GitHub → Settings → Billing)
- [ ] Review failed CI runs (identify patterns)
- [ ] Update dependencies if needed

#### Monthly
- [ ] Review coverage reports (aim for >70% everywhere)
- [ ] Check for outdated GitHub Actions (Dependabot PRs)
- [ ] Update this documentation if workflows change

#### When Adding New Service
- [ ] Create test file (`test_[service].py`)
- [ ] Add to `backend-tests.yml` matrix
- [ ] Add to pre-push hook scripts (both .ps1 and .sh)
- [ ] Verify tests run in both local and CI
- [ ] Update this documentation

---

## Quick Reference

### Commands Cheatsheet

```bash
# Install hooks
.\ci\install-hooks.ps1          # Windows
./ci/install-hooks.sh           # Mac/Linux

# Manual pre-push check
.\ci\pre-push-hook.ps1          # Windows
./ci/pre-push-hook.sh           # Mac/Linux

# Bypass pre-push (emergency)
git push --no-verify

# Run tests locally
cd backend/[service]
pytest -v --cov=. --cov-report=term-missing --cov-fail-under=70

# Frontend build
cd frontend
bun run build

# Lint Python code
ruff check . --fix
black .

# Secret scan
gitleaks detect --source . --verbose
```

### File Locations

```
Repository Root
├── .github/
│   └── workflows/
│       ├── backend-tests.yml      # Backend unit tests (CI)
│       ├── lint-security.yml      # Linting & security (CI)
│       └── e2e-tests.yml          # E2E tests (manual)
├── .git/
│   └── hooks/
│       └── pre-push               # Auto-generated hook
├── ci/
│   ├── install-hooks.ps1          # Windows installer
│   ├── install-hooks.sh           # Mac/Linux installer
│   ├── pre-push-hook.ps1          # Windows pre-push script
│   ├── pre-push-hook.sh           # Mac/Linux pre-push script
│   ├── .ruff.toml                 # Python linting config
│   └── CI_DOCS.md                 # This file!
└── backend/
    ├── [service]/
    │   ├── test_*.py              # Unit tests
    │   └── .venv_ci/              # Pre-push venv (auto-created)
    └── tests/                     # Old test location (deprecated)
```

---

## Support

### Getting Help

1. **Check this documentation first**
2. **Check CI logs in GitHub Actions tab**
3. **Ask in team chat**
4. **Check related files:**
   - `ci/README.md` - CI overview
   - `.github/workflows/*.yml` - Workflow definitions
   - `backend/[service]/README.md` - Service-specific docs

### Updating This Document

When workflows change:
1. Update relevant section
2. Update "Last Updated" date at top
3. Test instructions (verify they work)
4. Commit with descriptive message

---

## Appendix

### GitHub Actions Minutes Usage

**Free tier:** 2000 minutes/month

**Current usage estimate:**
- Backend tests: ~2 min × 11 services = 22 min
- Lint & security: ~3 min (frontend) + 1 min × 9 services = 12 min
- Total per push: ~34 minutes

**Monthly estimate** (assuming 20 pushes/month):
- 34 min × 20 pushes = 680 minutes
- Well under free tier limit ✅

### Coverage Report Structure

```
backend/[service]/
├── htmlcov/                  # HTML coverage report
│   ├── index.html           # Main report (open in browser)
│   └── ...
├── coverage.json            # Machine-readable coverage
├── .coverage                # Coverage database (pytest-cov)
└── .venv_ci/                # Virtual environment
    └── .req_hash            # Hash to detect requirements changes
```

### Service Dependencies

```mermaid
graph TD
    A[Frontend] --> B[Auth]
    A --> C[Projects]
    A --> D[Tasks]
    A --> E[Users]
    C --> F[Comments]
    D --> G[Subtasks]
    D --> H[Recurring Tasks]
    C --> I[Reports]
    E --> J[Notification Services]
    D --> J
```

---

**Questions or issues?** Update this doc or reach out to the team! 🚀
