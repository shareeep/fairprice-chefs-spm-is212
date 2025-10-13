# CI Testing Workflow - Safe Testing Guide

This guide shows you how to safely test CI workflows without affecting your main work.

## 🎯 Current Setup (Safe Mode)

Both workflows are configured to **only run on test branches**:

```yaml
on:
  push:
    branches: 
      - 'dev/ci-test'
      - 'dev/ci-**'  # Any branch starting with dev/ci-
```

**What this means:**

- ✅ Pushes to `dev/playwright` → No CI runs (your current work is safe)
- ✅ Pushes to `dev/ci-test` → CI runs (test it here)
- ✅ Pushes to `dev/ci-anything` → CI runs (any dev/ci-* branch)
- ✅ Manual trigger → Always available (workflow_dispatch button)

---

## 🚀 Testing Steps

### Step 1: Commit the CI files on your current branch

```bash
# You're on dev/playwright - just commit, don't push yet
git add .github/workflows/ ci/
git commit -m "feat: Add CI workflows (testing mode)"
```

### Step 2: Create a test branch

```bash
# Create and switch to test branch
git checkout -b dev/ci-test

# Push to GitHub to trigger CI
git push -u origin dev/ci-test
```

### Step 3: Watch it run

```bash
# Go to GitHub Actions tab
# URL: https://github.com/shareeep/fairprice-chefs-spm-is212/actions
```

You'll see:

- ✅ **Core CI** workflow running
- ✅ **Security - Tests** workflow running

### Step 4: Check the results

**Expected Results:**

✅ **Should Pass:**

- Frontend build
- Backend dependency installation
- Gitleaks (no secrets)
- Hadolint (Dockerfiles are good)

⚠️ **Expected Warnings (non-blocking):**

- Frontend ESLint (38 issues)
- Backend ruff/black (some formatting issues)
- Tests might fail (that's ok, non-blocking)

---

## 🔄 Testing Workflow

### Make a small change to test

```bash
# On dev/ci-test branch
echo "# Testing CI" >> README.md
git add README.md
git commit -m "test: Trigger CI run"
git push
```

### Check Actions tab

1. Go to: <https://github.com/shareeep/fairprice-chefs-spm-is212/actions>
2. See your workflow running
3. Click on it to see details
4. Review logs and summaries

---

## 🧪 What to Test

### Test 1: Does it run?

- ✅ Both workflows trigger on push
- ✅ Jobs start and complete
- ✅ No YAML syntax errors

### Test 2: Frontend checks

- ✅ Bun installs dependencies
- ✅ ESLint runs (shows warnings)
- ✅ Build succeeds

### Test 3: Backend checks

- ✅ All 4 services tested in parallel
- ✅ Ruff/Black run (may show issues)
- ✅ Dependencies install correctly

### Test 4: Security checks

- ✅ Gitleaks scans repo
- ✅ Hadolint checks all Dockerfiles
- ✅ Dependency audit runs

---

## ✅ Once Testing Looks Good

### Option 1: Merge back to dev/playwright

```bash
# Switch back to your main work branch
git checkout dev/playwright

# Merge the CI changes
git merge dev/ci-test

# Push to GitHub (won't trigger CI on dev/playwright)
git push
```

### Option 2: Keep test branch for experiments

```bash
# Keep dev/ci-test for trying things
# Work normally on dev/playwright
```

---

## 🚀 When Ready for Production

Once you're happy with the CI setup, enable it for all branches:

### Edit `.github/workflows/core-ci.yml`

```yaml
# Change this:
on:
  push:
    branches: 
      - 'dev/ci-test'
      - 'dev/ci-**'

# To this:
on:
  push:
    branches: ['**']  # All branches!
```

### Or keep it selective

```yaml
on:
  push:
    branches: 
      - main
      - dev
      - 'dev/**'  # All dev branches
      - 'feature/**'  # All feature branches
```

---

## 🔧 Manual Testing (No Push Needed)

You can also trigger workflows manually:

1. Go to Actions tab on GitHub
2. Click "Core CI" or "Security - Tests"
3. Click "Run workflow" button
4. Select branch
5. Click "Run workflow"

**Great for:**

- Testing without pushing commits
- Re-running failed workflows
- Testing on any branch

---

## 📊 Monitoring Your Test

### Where to Look

**1. Actions Tab Overview**

- See all workflow runs
- Status: ✅ success, ⚠️ warning, ❌ failed

**2. Individual Workflow Run**

- Click on any run
- See jobs and their status
- Timing information

**3. Job Details**

- Click on a job (e.g., "Frontend - Lint & Build")
- See step-by-step logs
- Find errors/warnings

**4. Summary**

- Scroll to bottom of workflow run
- See markdown summary
- Quick overview of results

---

## 🐛 Troubleshooting

### "Workflow doesn't trigger"

- ✅ Check you're on `dev/ci-test` branch
- ✅ Verify workflows are in `.github/workflows/`
- ✅ Check YAML syntax is valid
- ✅ Make sure you pushed to GitHub

### "All jobs fail immediately"

- Check for YAML syntax errors
- Verify branch names are correct
- Check file paths in workflow

### "Can't see Actions tab"

- Actions might be disabled in repo settings
- Go to: Settings → Actions → Enable

### "Workflow runs on wrong branch"

- Check branch patterns in workflow file
- Remember: `**` means all branches
- `dev/**` means all branches starting with `dev/`

---

## 💡 Pro Tips

### Tip 1: Use workflow_dispatch for testing

Always include `workflow_dispatch:` - lets you trigger manually!

### Tip 2: Start non-blocking

Use `continue-on-error: true` while testing, remove later.

### Tip 3: Check logs early

Don't wait for all jobs - click and check logs while running.

### Tip 4: Test incrementally

Start with one workflow, then add more.

### Tip 5: Cache speeds things up

First run: slower (no cache)
Second run: ~40% faster (cached dependencies)

---

## 🎬 Your Testing Checklist

Before merging to main branches:

- [ ] CI runs successfully on `dev/ci-test`
- [ ] Frontend builds without errors
- [ ] Backend services install correctly
- [ ] Security scans pass
- [ ] Workflow summaries are helpful
- [ ] Runtime is acceptable (<10 min)
- [ ] Team reviewed the setup
- [ ] Documentation is clear

---

## 📝 Quick Reference

```bash
# Create test branch
git checkout -b dev/ci-test

# Push to trigger CI
git push -u origin dev/ci-test

# Make test change
echo "test" >> README.md
git commit -am "test: CI trigger"
git push

# View results
# https://github.com/shareeep/fairprice-chefs-spm-is212/actions

# Merge back when happy
git checkout dev/playwright
git merge dev/ci-test
```

---

**Remember:** Test branch = safe playground. Your main work on `dev/playwright` won't be affected! 🎯
