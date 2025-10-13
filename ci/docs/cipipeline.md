# CI/CD Pipeline Implementation Plan

**Project:** FairPrice Chefs SPM  
**Focus:** Lowest-hanging fruit first → Progressive enhancement  
**Target:** Fast feedback (<5-8 min core CI), comprehensive quality gates

---

## 🎯 Philosophy

1. **Phase 1 (IMMEDIATE)**: Fast, reliable checks that catch 80% of issues
2. **Phase 2 (WEEK 2)**: Security & coverage gates
3. **Phase 3 (MONTH 1)**: Heavy tests & advanced scanning
4. **Phase 4 (ONGOING)**: Infrastructure hygiene & monitoring

---

## 📊 Phase 1: Core Fast CI (✅ PRIORITY - START HERE)

**Runtime Target:** < 5 minutes  
**Trigger:** Every push, every PR  
**Blockers:** Yes - must pass to merge

### Frontend Checks

```yaml
# Jobs to run in parallel
- bun install --frozen-lockfile
- bun run lint              # ESLint (30s)
- bun run build             # Vite build (1-2min)
- bun run typecheck         # TypeScript (45s)
```

**What it catches:**
- ✅ Syntax errors
- ✅ Type errors
- ✅ Build failures
- ✅ Lint violations (unused vars, hooks rules, etc.)

### Backend Checks

```yaml
# For each service: auth, projects, tasks, users, recurring_tasks, subtasks
- pip install -r requirements.txt
- ruff check .              # Fast Python linter (5s per service)
- black --check .           # Code formatting (3s per service)
- pytest -m "not slow"      # Unit tests only (30s-1min per service)
```

**What it catches:**
- ✅ Import errors
- ✅ Syntax errors
- ✅ Format inconsistencies
- ✅ Breaking unit test changes

### Setup Required

**Add to each backend service `requirements.txt`:**
```txt
# Development tools (add to each service)
ruff==0.8.5
black==24.10.0
pytest==8.3.2
pytest-cov==5.0.0
```

**Create `.ruff.toml` in project root:**
```toml
[lint]
select = ["E", "F", "W", "I", "N", "UP", "B", "A", "C4", "DTZ", "T10", "PIE", "PT"]
ignore = ["E501"]  # Line length (handled by black)

[format]
quote-style = "double"
indent-width = 4
```

**Workflow file:** `.github/workflows/ci-core.yml`

---

## 🔒 Phase 2: Security & Coverage (WEEK 2)

**Runtime Target:** 5-10 minutes  
**Trigger:** PR to main/dev, scheduled daily  
**Blockers:** Coverage must be ≥70% (start), move to 80% later

### Checks

```yaml
Frontend:
  - bun audit || true          # Non-blocking at first
  
Backend (per service):
  - pytest --cov=. --cov-report=xml --cov-fail-under=70
  - bandit -r . -f json        # Security linting
  - pip-audit || true          # Dependency vulnerabilities

Shared:
  - gitleaks detect            # Secret scanning
  - hadolint Dockerfile        # Docker best practices
```

**What it catches:**
- 🛡️ Hardcoded secrets
- 🛡️ Known vulnerabilities in dependencies
- 🛡️ Security anti-patterns (SQL injection risks, etc.)
- 📊 Coverage drops
- 🐳 Dockerfile issues (root user, latest tags, etc.)

### Setup Required

**Add to backend `requirements.txt`:**
```txt
bandit[toml]==1.7.10
```

**Workflow files:**
- `.github/workflows/ci-security.yml`
- `.github/workflows/ci-coverage.yml`

---

## 🧪 Phase 3: Heavy Tests & Scanning (MONTH 1)

**Runtime Target:** 15-30 minutes  
**Trigger:** Nightly (cron), manual dispatch, PR labels  
**Blockers:** No (informational at first)

### Checks

```yaml
E2E Tests:
  - playwright test            # Full browser tests (10-15min)
  - Store artifacts on failure

Container Scanning:
  - trivy image scan           # Scan built Docker images
  - trivy filesystem scan      # Scan for vulnerabilities in code

Advanced Security:
  - semgrep --config=auto      # Static analysis (5min)
  - codeql (optional)          # GitHub native scanning
```

**What it catches:**
- 🎭 User journey breaks
- 🐳 Image vulnerabilities
- 🔍 Complex security patterns (OWASP Top 10)
- 📦 Supply chain issues

### Setup Required

**Workflow files:**
- `.github/workflows/ci-e2e.yml` (manual + nightly)
- `.github/workflows/ci-container-scan.yml` (on release tags)

---

## 🏗️ Phase 4: Infrastructure Hygiene (ONGOING)

### Dependabot

**Create `.github/dependabot.yml`:**
```yaml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/frontend"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 5

  - package-ecosystem: "pip"
    directory: "/backend/projects"
    schedule:
      interval: "weekly"
    
  # Repeat for each backend service...
  
  - package-ecosystem: "github-actions"
    directory: "/"
    schedule:
      interval: "monthly"
```

### Branch Protection Rules

Enable in GitHub repo settings:
- ✅ Require PR before merging
- ✅ Require status checks: `ci-core`, `ci-security`
- ✅ Require up-to-date branches
- ✅ Require linear history
- ✅ Require signed commits (optional)

### CODEOWNERS (Optional)

**Create `.github/CODEOWNERS`:**
```
# Default owners
* @shareeep

# Frontend
/frontend/ @shareeep @frontend-team

# Backend services
/backend/projects/ @shareeep @backend-team
/backend/tasks/ @shareeep @backend-team

# CI/CD
/.github/ @shareeep
```

### Action Security

**Pin actions by commit SHA:**
```yaml
# ❌ Bad
- uses: actions/checkout@v4

# ✅ Good
- uses: actions/checkout@b4ffde65f46336ab88eb53be808477a3936bae11  # v4.1.1
```

**Use harden-runner:**
```yaml
- name: Harden Runner
  uses: step-security/harden-runner@v2
  with:
    egress-policy: audit
```

---

## 🎨 Future Enhancements (NICE TO HAVE)

### Performance Monitoring

```yaml
- Lighthouse CI (on main branch merges)
- Bundle size tracking (<800KB gzip)
- Lighthouse scores: Performance >85, Accessibility >90
```

### Accessibility

```yaml
- pa11y or axe-core automated scans
- Run on critical user flows
```

### API Quality

```yaml
- spectral lint (OpenAPI validation)
- Ensure API specs stay in sync with code
```

### Advanced Coverage

```yaml
- Mutation testing (optional, very slow)
- Contract testing (if microservices communicate heavily)
```

---

## 📦 Implementation Order (Your Roadmap)

### ✅ Week 1 (DO THIS NOW)

1. **Day 1-2:** Set up Phase 1 Core CI
   - Create `.github/workflows/ci-core.yml`
   - Add ruff/black to backend services
   - Test on a feature branch
   
2. **Day 3:** Add `.ruff.toml` config
   - Run `ruff check .` locally, fix issues
   - Run `black .` locally, commit formatting
   
3. **Day 4-5:** Enable branch protection
   - Require `ci-core` to pass
   - Test with a dummy PR

### 🔒 Week 2 (SECURITY LAYER)

4. **Day 6-7:** Add gitleaks + hadolint
   - Create `.github/workflows/ci-security.yml`
   - Run `gitleaks detect` locally first
   
5. **Day 8-9:** Add coverage gates
   - Update pytest commands with `--cov`
   - Set initial threshold to 70%
   
6. **Day 10:** Add bandit + pip-audit
   - Run `bandit -r .` locally, fix issues
   - Make pip-audit non-blocking initially

### 🧪 Week 3-4 (HEAVY TESTING)

7. **Day 11-14:** Set up Playwright CI
   - Create `.github/workflows/ci-e2e.yml`
   - Run manually first, debug flakiness
   
8. **Day 15-18:** Add Trivy scanning
   - Scan Docker images on PR
   - Set up nightly full scans

### 🏗️ Ongoing

9. **Day 19+:** Infrastructure
   - Add Dependabot
   - Set up CODEOWNERS
   - Pin action versions
   - Add Semgrep/CodeQL

---

## 🚀 Quick Start Commands

### Test locally before pushing

```bash
# Frontend
cd frontend
bun run lint
bun run build
bun install && bun run build  # Full CI simulation

# Backend (from each service directory)
cd backend/projects
ruff check .
black --check .
pytest -v

# Security (from repo root)
docker run --rm -v $(pwd):/src zricethezav/gitleaks:latest detect --source /src
docker run --rm -i hadolint/hadolint < backend/projects/Dockerfile
```

---

## 📊 Success Metrics

Track these over time:

- ⏱️ **CI runtime**: Keep core CI under 5 min
- 🐛 **Bug escape rate**: Bugs found in production vs. caught in CI
- 📈 **Coverage trend**: Aim for 80%+
- 🔒 **Security alerts**: Time to resolution
- ⚡ **PR cycle time**: Time from open to merge
- 🎯 **False positive rate**: Flaky tests / total test runs

---

## 🎓 References & Tools

- **Ruff:** https://docs.astral.sh/ruff/
- **Gitleaks:** https://github.com/gitleaks/gitleaks
- **Hadolint:** https://github.com/hadolint/hadolint
- **Bandit:** https://bandit.readthedocs.io/
- **Trivy:** https://trivy.dev/
- **Playwright:** https://playwright.dev/
- **GitHub Actions:** https://docs.github.com/en/actions

---

## 💡 Pro Tips

1. **Start small**: Get Phase 1 working perfectly before moving on
2. **Measure everything**: Track CI duration in each phase
3. **Make it fast**: Developers ignore slow CI
4. **Fail fast**: Run fastest checks first (lint before build)
5. **Parallelize**: Run frontend/backend jobs concurrently
6. **Cache aggressively**: Cache bun/pip dependencies
7. **Make it visible**: Post coverage reports as PR comments
8. **Iterate**: Non-blocking → blocking as stability improves
9. **Document**: Update this file as you learn
10. **Celebrate**: CI is boring but critical - make wins visible!

---

## 🤔 Common Questions

**Q: Why not run everything on every PR?**  
A: Fast feedback loop. Core checks catch 80% of issues in 5 min. Heavy scans can run nightly.

**Q: Should coverage be blocking from day 1?**  
A: Start at 70% non-blocking, increase to 80% blocking once baseline is established.

**Q: What about flaky tests?**  
A: Quarantine them with `@pytest.mark.flaky` or `test.retry()` in Playwright. Fix root cause ASAP.

**Q: How do I debug a failing CI job?**  
A: Run the exact commands locally. Use `act` to run GitHub Actions on your machine.

**Q: Should I test on multiple Python versions?**  
A: Start with 3.11 (or whatever you use in prod). Add matrix testing later if needed.

---

**Status:** 📝 Documentation complete - Ready for implementation  
**Next Step:** Create `.github/workflows/ci-core.yml` (see Phase 1)  
**Owner:** @shareeep  
**Last Updated:** 2025-10-13
