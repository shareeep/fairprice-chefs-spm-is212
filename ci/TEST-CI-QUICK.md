# Quick Start - Test CI Safely

## ✅ You're Safe!

Both CI workflows only run on **test branches**, not on `dev/playwright`:

```yaml
branches: 
  - 'dev/ci-test'
  - 'dev/ci-**'
```

## 🚀 Quick Commands

```bash
# Step 1: Commit CI files (on dev/playwright - safe, won't trigger CI)
git add .github/workflows/ ci/
git commit -m "feat: Add CI workflows (testing mode)"

# Step 2: Create test branch
git checkout -b dev/ci-test

# Step 3: Push to test (THIS triggers CI)
git push -u origin dev/ci-test

# Step 4: Watch at:
# https://github.com/shareeep/fairprice-chefs-spm-is212/actions
```

## 📊 What to Expect

✅ **Should Pass:** Builds, security scans  
⚠️ **Will Warn:** ESLint issues (38), some linting  
❌ **Won't Block:** All set to non-blocking mode

## 🔄 After Testing

```bash
# If it looks good, merge back
git checkout dev/playwright
git merge dev/ci-test
git push  # Still won't trigger CI on dev/playwright!
```

## 🎯 When Ready for All Branches

Edit `.github/workflows/core-ci.yml`:
```yaml
# Change branches: ['dev/ci-**']
# To:     branches: ['**']  
```

---

**Full details:** See `CI-TESTING-WORKFLOW.md`
