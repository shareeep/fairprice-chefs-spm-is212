# CI/CD Enhancement Implementation Guide - Master Checklist

## Overview

This master guide helps you implement all CI/CD enhancements for your FairPrice SPM project. Use this as your main checklist and roadmap.

**Project Stack:**
- **Frontend:** React + Vite with Bun package manager
- **Backend:** Flask microservices in Docker containers
- **Current CI:** Basic linting, building, and testing

---

## Features to Implement

| Feature | Priority | Difficulty | Time | Status |
|---------|----------|------------|------|--------|
| 1. Dependabot | High | 🟢 Easy | 10 min | ⬜ Not Started |
| 2. Coverage Gates (80%) | High | 🟡 Medium | 30 min | ⬜ Not Started |
| 3. Bandit Security Scan | Medium | 🟢 Easy | 20 min | ⬜ Not Started |
| 4. Playwright E2E Tests | Medium | 🟢 Easy | 15 min | ⬜ Not Started |
| 5. Trivy Container Scan | Medium | 🟡 Medium | 20 min | ⬜ Not Started |

**Total estimated time:** 95 minutes (~1.5 hours)

---

## Quick Start - Recommended Order

### Week 1: Foundation

1. **Day 1: Dependabot** (10 min)
   - Immediate value
   - No code changes needed
   - Starts working automatically
   - 📖 [See Guide](01-dependabot-setup.md)

2. **Day 2: Coverage Gates** (30 min + ongoing)
   - Improve code quality
   - May need to write tests
   - Gradual rollout possible
   - 📖 [See Guide](02-coverage-gates-setup.md)

### Week 2: Security

3. **Day 1: Bandit Security Scan** (20 min)
   - Catch security issues early
   - Warning-only initially
   - Easy wins
   - 📖 [See Guide](03-bandit-security-setup.md)

4. **Day 2: Trivy Container Scan** (20 min)
   - Scan Docker images
   - On-demand initially
   - Gradual enforcement
   - 📖 [See Guide](05-trivy-container-scan-setup.md)

### Week 3: Testing

5. **Day 1: Playwright E2E Tests** (15 min)
   - Already configured
   - On-demand only
   - Validate user flows
   - 📖 [See Guide](04-playwright-e2e-setup.md)

---

## Detailed Implementation Checklist

### 1. Dependabot Setup ✅

**Goal:** Automate dependency updates

- [ ] Create `.github/dependabot.yml`
- [ ] Configure for frontend (npm/Bun)
- [ ] Configure for backend services (pip)
- [ ] Configure for Docker images
- [ ] Configure for GitHub Actions
- [ ] Commit and push
- [ ] Verify in GitHub UI (Insights → Dependency graph → Dependabot)
- [ ] Wait for first PRs
- [ ] Review and merge initial PRs
- [ ] Document process for team

**Files to create:**
- `.github/dependabot.yml`

**Testing:**
```powershell
# Validate YAML syntax
Get-Content .github/dependabot.yml | ConvertFrom-Yaml
```

**Success criteria:**
- ✅ Configuration visible in GitHub
- ✅ PRs created within 24 hours
- ✅ PRs properly labeled

**📖 Full Guide:** [01-dependabot-setup.md](01-dependabot-setup.md)

---

### 2. Coverage Gates (80%) ✅

**Goal:** Ensure 80% code coverage for all backend services

- [ ] Update `core-ci.yml` threshold from 70% to 80%
- [ ] Add JSON/XML coverage reports
- [ ] Add coverage summary step
- [ ] Test locally for each service
- [ ] Identify services below 80%
- [ ] Write additional tests OR
- [ ] Temporarily keep at 70% for some services
- [ ] Commit and push
- [ ] Verify in CI
- [ ] Create test improvement plan
- [ ] Document coverage standards

**Files to modify:**
- `.github/workflows/core-ci.yml`

**Testing:**
```powershell
# Test each service
cd backend/auth
pytest -v --cov=. --cov-report=term-missing --cov-fail-under=80

# Check current coverage
pytest --cov=. --cov-report=html
start htmlcov/index.html
```

**Success criteria:**
- ✅ All services meet 80% (or have plan)
- ✅ Coverage reports in CI
- ✅ Failed builds for low coverage
- ✅ Coverage visible in artifacts

**📖 Full Guide:** [02-coverage-gates-setup.md](02-coverage-gates-setup.md)

---

### 3. Bandit Security Scanning ✅

**Goal:** Detect Python security vulnerabilities

**Option A: Add to existing security-tests.yml (Recommended)**

- [ ] Open `.github/workflows/security-tests.yml`
- [ ] Add `bandit-scan` job (see guide)
- [ ] Update `summary` job to include Bandit
- [ ] Optionally create `.bandit` config
- [ ] Test locally
- [ ] Commit and push
- [ ] Review scan results
- [ ] Fix HIGH severity issues
- [ ] Document common issues

**Option B: Create separate workflow**

- [ ] Create `.github/workflows/bandit-scan.yml`
- [ ] Configure job as shown in guide
- [ ] Test workflow
- [ ] Document usage

**Files to create/modify:**
- `.github/workflows/security-tests.yml` (Option A)
- `.github/workflows/bandit-scan.yml` (Option B)
- `.bandit` (optional)

**Testing:**
```powershell
# Test locally
cd backend/auth
pip install bandit
bandit -r . -ll  # -ll = medium and high only

# Generate report
bandit -r . -f json -o bandit-report.json -ll
```

**Success criteria:**
- ✅ Scans run on all services
- ✅ Reports uploaded as artifacts
- ✅ HIGH severity issues identified
- ✅ Team aware of findings

**📖 Full Guide:** [03-bandit-security-setup.md](03-bandit-security-setup.md)

---

### 4. Playwright E2E Tests ✅

**Goal:** Run end-to-end browser tests on-demand

- [ ] Create `.github/workflows/e2e-tests.yml`
- [ ] Configure browser selection
- [ ] Configure environment selection
- [ ] Set up Docker service startup
- [ ] Configure artifact upload
- [ ] Commit and push
- [ ] Test manual trigger from GitHub UI
- [ ] Run and verify tests pass
- [ ] Download and review HTML report
- [ ] Document for team

**Files to create:**
- `.github/workflows/e2e-tests.yml`

**Testing:**
```powershell
# Test locally
cd frontend
bun install
bunx playwright install --with-deps chromium
bunx playwright test

# View report
bunx playwright show-report
```

**Success criteria:**
- ✅ Manual trigger works
- ✅ Tests run successfully
- ✅ HTML report generated
- ✅ Screenshots/videos on failure
- ✅ Team knows how to trigger

**📖 Full Guide:** [04-playwright-e2e-setup.md](04-playwright-e2e-setup.md)

---

### 5. Trivy Container Scanning ✅

**Goal:** Scan Docker images for vulnerabilities

**Option A: Standalone workflow (Recommended for on-demand)**

- [ ] Create `.github/workflows/trivy-scan.yml`
- [ ] Configure service matrix
- [ ] Configure severity levels
- [ ] Set up SARIF upload to Security tab
- [ ] Set up JSON artifacts
- [ ] Optionally create `.trivyignore`
- [ ] Test locally with Trivy CLI
- [ ] Commit and push
- [ ] Trigger manually from GitHub
- [ ] Review results in Security tab
- [ ] Create vulnerability remediation plan
- [ ] Document findings

**Option B: Add to security-tests.yml**

- [ ] Add `trivy-scan` job to existing workflow
- [ ] Update summary job

**Files to create:**
- `.github/workflows/trivy-scan.yml` (Option A)
- `.trivyignore` (optional)

**Testing:**
```powershell
# Install Trivy
choco install trivy

# Test locally
cd backend/auth
docker build -t fairprice-auth:test .
trivy image fairprice-auth:test --severity HIGH,CRITICAL

# Generate report
trivy image fairprice-auth:test --format json --output trivy.json
```

**Success criteria:**
- ✅ Scans run for all services
- ✅ Results in Security tab
- ✅ CRITICAL vulnerabilities identified
- ✅ Remediation plan created
- ✅ Team aware of process

**📖 Full Guide:** [05-trivy-container-scan-setup.md](05-trivy-container-scan-setup.md)

---

## Testing Your Implementation

### Local Testing Checklist

Before pushing to GitHub, test locally:

```powershell
# 1. Dependabot
# (No local test - just validate YAML)

# 2. Coverage Gates
cd backend/auth
pytest --cov=. --cov-report=term-missing --cov-fail-under=80

# 3. Bandit
pip install bandit
bandit -r . -ll

# 4. Playwright
cd ../frontend
bunx playwright test

# 5. Trivy
cd ../backend/auth
docker build -t fairprice-auth:test .
trivy image fairprice-auth:test --severity HIGH,CRITICAL
```

### CI Testing Checklist

After pushing:

- [ ] All workflows show in Actions tab
- [ ] Dependabot visible in Insights
- [ ] core-ci.yml runs successfully
- [ ] security-tests.yml runs successfully
- [ ] Manual workflows can be triggered
- [ ] Artifacts are uploaded
- [ ] GitHub Step Summaries display correctly
- [ ] Security tab shows results (if applicable)

---

## Quick Reference Commands

### Trigger Workflows Manually

```powershell
# E2E Tests
gh workflow run e2e-tests.yml -f browser=chromium

# Trivy Scan
gh workflow run trivy-scan.yml -f service=all -f severity=HIGH,CRITICAL

# Check status
gh run list --workflow=e2e-tests.yml
gh run list --workflow=trivy-scan.yml

# View logs
gh run view <RUN_ID> --log

# Download artifacts
gh run download <RUN_ID>
```

### View Results

```powershell
# List recent workflows
gh run list --limit 5

# View specific run
gh run view <RUN_ID>

# List Dependabot PRs
gh pr list --author "app/dependabot"

# View security alerts
gh api repos/:owner/:repo/code-scanning/alerts
```

---

## Monitoring & Maintenance

### Weekly Tasks

- [ ] Review Dependabot PRs
- [ ] Check coverage trends
- [ ] Review security scan findings
- [ ] Triage new vulnerabilities

### Monthly Tasks

- [ ] Run full Trivy scan
- [ ] Run E2E test suite
- [ ] Update documentation
- [ ] Review and update thresholds

### Quarterly Tasks

- [ ] Update base Docker images
- [ ] Review .trivyignore entries
- [ ] Audit security exceptions
- [ ] Team retrospective on CI/CD

---

## Success Metrics

Track these metrics over time:

### Dependabot
- Number of PRs created per week
- Time to merge dependency updates
- Security vulnerabilities fixed via Dependabot

### Coverage
- % of services meeting 80% threshold
- Average coverage across services
- Coverage trend (increasing/decreasing)

### Security (Bandit)
- Number of HIGH/CRITICAL issues
- Time to fix security issues
- False positive rate

### E2E Tests
- Test pass rate
- Number of tests
- Test execution time

### Container Security (Trivy)
- Number of vulnerabilities by severity
- Time to patch CRITICAL issues
- Number of outdated base images

---

## Troubleshooting

### Workflow Not Running

**Check:**
1. YAML syntax (use a validator)
2. File is in `.github/workflows/`
3. Branch protection rules
4. Workflow permissions

### Dependabot Not Creating PRs

**Check:**
1. Configuration syntax
2. File paths are correct
3. Dependencies are actually outdated
4. Dependabot enabled in repo settings

### Coverage Failing

**Solutions:**
- Write more tests
- Temporarily lower threshold for specific service
- Exclude non-critical files from coverage

### Security Scans Failing

**Solutions:**
- Review findings and prioritize
- Use .bandit or .trivyignore for false positives
- Start with warning-only mode
- Create remediation plan

---

## Team Communication

### Announce to Team

```markdown
## 🚀 CI/CD Enhancements Live!

We've upgraded our CI/CD pipeline with:

1. **Dependabot** - Automatic dependency updates
   - Review PRs labeled "dependencies"
   - Merge after CI passes

2. **Coverage Gates** - 80% minimum coverage
   - Write tests for new code
   - Check coverage locally before pushing

3. **Security Scanning** - Bandit + Trivy
   - Review security reports
   - Fix HIGH/CRITICAL issues ASAP

4. **E2E Tests** - Playwright on-demand
   - Trigger via Actions tab
   - Run before releases

5. **Container Scanning** - Vulnerability detection
   - Review Security tab
   - Update base images regularly

### How to Use:
- See [CI/CD Guide](ci/docs/) for details
- Ask questions in #dev-ops channel
- Report issues as GitHub issues

### Local Testing:
```bash
cd ci
./verify-local.ps1 all
```
```

---

## Next Steps After Implementation

1. **Monitor and Adjust**
   - First week: Watch for issues
   - Adjust thresholds if needed
   - Fix false positives

2. **Educate Team**
   - Share documentation
   - Hold Q&A session
   - Create runbooks

3. **Iterate**
   - Gradually increase strictness
   - Add more checks as needed
   - Remove checks that aren't valuable

4. **Advanced Features** (Future)
   - Performance testing
   - Visual regression testing
   - Automated releases
   - Deployment automation

---

## Support & Resources

### Documentation
- [Dependabot Setup](01-dependabot-setup.md)
- [Coverage Gates](02-coverage-gates-setup.md)
- [Bandit Security](03-bandit-security-setup.md)
- [Playwright E2E](04-playwright-e2e-setup.md)
- [Trivy Container Scan](05-trivy-container-scan-setup.md)

### External Resources
- [GitHub Actions Docs](https://docs.github.com/en/actions)
- [Dependabot Docs](https://docs.github.com/en/code-security/dependabot)
- [Playwright Docs](https://playwright.dev/)
- [Trivy Docs](https://aquasecurity.github.io/trivy/)
- [Bandit Docs](https://bandit.readthedocs.io/)

### Getting Help
- Check workflow logs in Actions tab
- Review GitHub Actions documentation
- Ask in team channels
- Create GitHub issue for bugs

---

## Completion Checklist

### Phase 1: Setup (Week 1)
- [ ] All workflow files created
- [ ] All configurations committed
- [ ] Local testing completed
- [ ] CI runs successfully

### Phase 2: Validation (Week 2)
- [ ] Dependabot creating PRs
- [ ] Coverage gates working
- [ ] Security scans running
- [ ] Manual workflows tested

### Phase 3: Refinement (Week 3)
- [ ] False positives addressed
- [ ] Thresholds adjusted
- [ ] Documentation complete
- [ ] Team trained

### Phase 4: Maintenance (Ongoing)
- [ ] Regular monitoring
- [ ] Issue triage process
- [ ] Continuous improvement
- [ ] Metrics tracked

---

**🎉 Congratulations!** Once all checkboxes are complete, you'll have a robust CI/CD pipeline that catches issues early and keeps your codebase secure and high-quality.

**Estimated Total Time:** 1.5 hours setup + ongoing maintenance

**Difficulty:** 🟡 Medium overall (mix of easy and medium tasks)

**Impact:** 🚀 High - Significantly improved code quality and security
