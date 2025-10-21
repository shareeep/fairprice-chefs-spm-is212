# CI/CD Enhancement Implementation Guide

This guide walks you through implementing enhanced CI/CD features for the FairPrice SPM project.

## Overview

You'll be implementing:
1. ✅ **Dependabot** - Automated dependency updates
2. ✅ **Coverage Gates** - 80% code coverage threshold
3. ✅ **Security Scanning** - Bandit for Python code security
4. ✅ **Playwright E2E Tests** - On-demand end-to-end testing
5. ✅ **Container Scanning** - Trivy for Docker image vulnerabilities

---

## 1. Dependabot Configuration

**What it does:** Automatically creates PRs to update dependencies when new versions are available.

### Implementation Steps

1. Create the Dependabot config file:
   ```
   .github/dependabot.yml
   ```

2. Add the following configuration:

```yaml
version: 2
updates:
  # Frontend (Bun/npm packages)
  - package-ecosystem: "npm"
    directory: "/frontend"
    schedule:
      interval: "weekly"
      day: "monday"
    open-pull-requests-limit: 5
    reviewers:
      - "shareeep"  # Replace with your GitHub username or team
    labels:
      - "dependencies"
      - "frontend"
    commit-message:
      prefix: "chore(deps)"
      include: "scope"

  # Backend Python services
  - package-ecosystem: "pip"
    directory: "/backend/auth"
    schedule:
      interval: "weekly"
      day: "monday"
    open-pull-requests-limit: 3
    reviewers:
      - "shareeep"
    labels:
      - "dependencies"
      - "backend"
      - "auth"
    commit-message:
      prefix: "chore(deps)"

  - package-ecosystem: "pip"
    directory: "/backend/projects"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 3
    labels:
      - "dependencies"
      - "backend"

  - package-ecosystem: "pip"
    directory: "/backend/tasks"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 3
    labels:
      - "dependencies"
      - "backend"

  - package-ecosystem: "pip"
    directory: "/backend/users"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 3
    labels:
      - "dependencies"
      - "backend"

  - package-ecosystem: "pip"
    directory: "/backend/comments"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 3
    labels:
      - "dependencies"
      - "backend"

  - package-ecosystem: "pip"
    directory: "/backend/subtasks"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 3
    labels:
      - "dependencies"
      - "backend"

  - package-ecosystem: "pip"
    directory: "/backend/timesheet"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 3
    labels:
      - "dependencies"
      - "backend"

  - package-ecosystem: "pip"
    directory: "/backend/reports-service"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 3
    labels:
      - "dependencies"
      - "backend"

  - package-ecosystem: "pip"
    directory: "/backend/project_utils_service"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 3
    labels:
      - "dependencies"
      - "backend"

  # Docker
  - package-ecosystem: "docker"
    directory: "/backend/auth"
    schedule:
      interval: "weekly"
    labels:
      - "dependencies"
      - "docker"

  - package-ecosystem: "docker"
    directory: "/backend/projects"
    schedule:
      interval: "weekly"
    labels:
      - "dependencies"
      - "docker"

  # GitHub Actions
  - package-ecosystem: "github-actions"
    directory: "/"
    schedule:
      interval: "weekly"
    labels:
      - "dependencies"
      - "github-actions"
    commit-message:
      prefix: "chore(ci)"
```

**Testing:**
- Commit and push the file
- Go to GitHub → Insights → Dependency graph → Dependabot
- Click "Check for updates" to trigger manually
- Within a few minutes, you should see PRs created for outdated dependencies

---

## 2. Coverage Gates (80% Threshold)

**What it does:** Enforces minimum 80% code coverage for all backend services.

### Implementation Steps

Your `core-ci.yml` already has coverage checking at 70%. Let's update it to 80% and add better reporting.

**Update the backend-checks job** in `.github/workflows/core-ci.yml`:

Find this section:
```yaml
- name: Run Tests with Coverage
  working-directory: backend/${{ matrix.service }}
  run: |
    if find tests -name 'test_*.py' -type f 2>/dev/null | grep -q . || ls test_*.py 2>/dev/null | grep -q .; then
      echo "Running tests with coverage for ${{ matrix.service }}..."
      pytest -v --tb=short --cov=. --cov-report=term-missing --cov-report=html --cov-fail-under=70
```

**Change to:**
```yaml
- name: Run Tests with Coverage
  working-directory: backend/${{ matrix.service }}
  run: |
    if find tests -name 'test_*.py' -type f 2>/dev/null | grep -q . || ls test_*.py 2>/dev/null | grep -q .; then
      echo "Running tests with coverage for ${{ matrix.service }}..."
      pytest -v --tb=short --cov=. --cov-report=term-missing --cov-report=html --cov-report=json --cov-fail-under=80
```

**Add a coverage summary step** after the upload step:

```yaml
- name: Coverage Summary
  if: always()
  working-directory: backend/${{ matrix.service }}
  run: |
    if [ -f coverage.json ]; then
      COVERAGE=$(python3 -c "import json; data=json.load(open('coverage.json')); print(f\"{data['totals']['percent_covered']:.1f}\")")
      echo "### 📊 Coverage: ${COVERAGE}%" >> $GITHUB_STEP_SUMMARY
      
      if (( $(echo "$COVERAGE < 80" | bc -l) )); then
        echo "::error::Coverage ${COVERAGE}% is below 80% threshold"
      else
        echo "::notice::Coverage ${COVERAGE}% meets threshold ✅"
      fi
    fi
  continue-on-error: false
```

**Testing:**
1. Run locally first:
   ```powershell
   cd backend/comments  # or any service
   pytest -v --cov=. --cov-report=term-missing --cov-fail-under=80
   ```
2. If coverage is below 80%, write more tests or adjust threshold temporarily
3. Push changes and watch the CI run

---

## 3. Security Scanning with Bandit

**What it does:** Scans Python code for common security issues (SQL injection, hardcoded passwords, etc.)

### Implementation Steps

**Option A: Add to existing core-ci.yml** (Recommended)

Add this step to the `backend-checks` job after the format check:

```yaml
- name: Security Scan (Bandit)
  working-directory: backend/${{ matrix.service }}
  run: |
    pip install bandit[toml]
    bandit -r . -f json -o bandit-report.json || true
    bandit -r . -f screen
  continue-on-error: true  # Start as warning-only

- name: Upload Bandit Report
  if: always()
  uses: actions/upload-artifact@v4
  with:
    name: bandit-${{ matrix.service }}
    path: backend/${{ matrix.service }}/bandit-report.json
    retention-days: 7
    if-no-files-found: ignore
```

**Option B: Separate security workflow** (More organized)

Update your `.github/workflows/security-tests.yml` by adding this job:

```yaml
  bandit-scan:
    name: Python Security (Bandit)
    runs-on: ubuntu-latest
    strategy:
      matrix:
        service: [auth, projects, tasks, users, comments, project_utils_service, reports-service, subtasks, timesheet]
    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Setup Python
        uses: actions/setup-python@v5
        with:
          python-version: '3.11'

      - name: Install Bandit
        run: pip install bandit[toml]

      - name: Run Bandit Scan
        working-directory: backend/${{ matrix.service }}
        run: |
          echo "🔍 Scanning ${{ matrix.service }} for security issues..."
          bandit -r . -f json -o bandit-report.json -ll || true
          bandit -r . -ll
        continue-on-error: true

      - name: Upload Bandit Report
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: bandit-${{ matrix.service }}
          path: backend/${{ matrix.service }}/bandit-report.json
          retention-days: 7
          if-no-files-found: ignore
```

**Configuration (Optional):**

Create `.bandit` file in each backend service or a global one at project root:

```yaml
# .bandit
exclude_dirs:
  - /tests/
  - /__pycache__/
  - /venv/
  - /.venv/

tests:
  - B201  # flask_debug_true
  - B501  # request_with_no_cert_validation
  - B502  # ssl_with_bad_version
  - B503  # ssl_with_bad_defaults
  - B504  # ssl_with_no_version
  - B505  # weak_cryptographic_key
  - B506  # yaml_load
  - B507  # ssh_no_host_key_verification
  - B601  # paramiko_calls
  - B602  # shell_injection
  - B603  # subprocess_without_shell_equals_true
  - B604  # any_other_function_with_shell_equals_true
  - B605  # start_process_with_a_shell
  - B606  # start_process_with_no_shell
  - B607  # start_process_with_partial_path
```

**Testing:**
```powershell
cd backend/auth
pip install bandit
bandit -r . -ll  # -ll = medium and high severity only
```

---

## 4. Playwright E2E Tests (On-Demand)

**What it does:** Runs end-to-end browser tests using Playwright. Can be triggered manually or on pull requests.

### Implementation Steps

Create `.github/workflows/e2e-tests.yml`:

```yaml
name: E2E Tests (Playwright)

on:
  workflow_dispatch:  # Manual trigger - on demand
    inputs:
      browser:
        description: 'Browser to test'
        required: false
        default: 'chromium'
        type: choice
        options:
          - chromium
          - firefox
          - webkit
          - all
  pull_request:
    branches: [main]
    paths:
      - 'frontend/**'
      - 'playwright/**'
      - '.github/workflows/e2e-tests.yml'

jobs:
  playwright-tests:
    name: Playwright E2E Tests
    runs-on: ubuntu-latest
    timeout-minutes: 15
    
    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Setup Bun
        uses: oven-sh/setup-bun@v1
        with:
          bun-version: latest

      - name: Install dependencies
        working-directory: frontend
        run: bun install --frozen-lockfile

      - name: Install Playwright Browsers
        working-directory: frontend
        run: bunx playwright install --with-deps ${{ github.event.inputs.browser || 'chromium' }}

      - name: Build Frontend
        working-directory: frontend
        run: bun run build

      - name: Start Backend Services (Docker)
        run: |
          cd backend
          docker-compose up -d
          # Wait for services to be ready
          sleep 10
          docker-compose ps

      - name: Run Playwright Tests
        working-directory: frontend
        env:
          CI: true
        run: |
          if [ "${{ github.event.inputs.browser }}" = "all" ]; then
            bunx playwright test
          else
            bunx playwright test --project="${{ github.event.inputs.browser || 'chromium' }}"
          fi

      - name: Upload Playwright Report
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: playwright-report-${{ github.event.inputs.browser || 'chromium' }}
          path: frontend/playwright/reports/
          retention-days: 7

      - name: Upload Test Results
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: playwright-results
          path: frontend/playwright/results/
          retention-days: 7

      - name: Cleanup
        if: always()
        run: |
          cd backend
          docker-compose down -v

      - name: Test Summary
        if: always()
        run: |
          echo "## 🎭 Playwright E2E Test Results" >> $GITHUB_STEP_SUMMARY
          echo "" >> $GITHUB_STEP_SUMMARY
          echo "Browser: ${{ github.event.inputs.browser || 'chromium' }}" >> $GITHUB_STEP_SUMMARY
          echo "" >> $GITHUB_STEP_SUMMARY
          echo "Check the artifacts for detailed HTML report" >> $GITHUB_STEP_SUMMARY
```

**Alternative: Without Docker (if services are mocked)**

If you don't need real backend services:

```yaml
      - name: Run Playwright Tests
        working-directory: frontend
        env:
          CI: true
        run: bunx playwright test --project="${{ github.event.inputs.browser || 'chromium' }}"
```

**Testing:**
1. Go to GitHub → Actions → "E2E Tests (Playwright)"
2. Click "Run workflow"
3. Select browser (chromium/firefox/webkit/all)
4. Click "Run workflow"

**Local Testing:**
```powershell
cd frontend
bunx playwright test
bunx playwright show-report  # View HTML report
```

---

## 5. Container Scanning with Trivy

**What it does:** Scans Docker images for vulnerabilities in OS packages and application dependencies.

### Implementation Steps

**Option A: Add to existing workflow**

Add this job to `.github/workflows/security-tests.yml`:

```yaml
  trivy-scan:
    name: Container Scan (Trivy)
    runs-on: ubuntu-latest
    strategy:
      matrix:
        service: [auth, projects, tasks, users, comments, project_utils_service, reports-service, subtasks, timesheet]
    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Build Docker Image
        run: |
          cd backend/${{ matrix.service }}
          docker build -t fairprice-${{ matrix.service }}:test .

      - name: Run Trivy Vulnerability Scanner
        uses: aquasecurity/trivy-action@master
        with:
          image-ref: 'fairprice-${{ matrix.service }}:test'
          format: 'sarif'
          output: 'trivy-results-${{ matrix.service }}.sarif'
          severity: 'CRITICAL,HIGH'

      - name: Upload Trivy Results to GitHub Security
        uses: github/codeql-action/upload-sarif@v3
        if: always()
        with:
          sarif_file: 'trivy-results-${{ matrix.service }}.sarif'
          category: 'trivy-${{ matrix.service }}'

      - name: Run Trivy (Table Output)
        uses: aquasecurity/trivy-action@master
        with:
          image-ref: 'fairprice-${{ matrix.service }}:test'
          format: 'table'
          severity: 'CRITICAL,HIGH'

      - name: Upload Trivy Report
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: trivy-${{ matrix.service }}
          path: 'trivy-results-${{ matrix.service }}.sarif'
          retention-days: 7
```

**Option B: Separate on-demand workflow**

Create `.github/workflows/container-scan.yml`:

```yaml
name: Container Security Scan

on:
  workflow_dispatch:  # Manual trigger
    inputs:
      service:
        description: 'Service to scan (or "all")'
        required: true
        default: 'all'
        type: string
  schedule:
    - cron: '0 2 * * 0'  # Weekly on Sunday at 2 AM (optional)
  pull_request:
    branches: [main]
    paths:
      - 'backend/**/Dockerfile'
      - 'backend/**/requirements.txt'

jobs:
  determine-services:
    name: Determine Services to Scan
    runs-on: ubuntu-latest
    outputs:
      services: ${{ steps.set-matrix.outputs.services }}
    steps:
      - name: Set Matrix
        id: set-matrix
        run: |
          if [ "${{ github.event.inputs.service }}" = "all" ] || [ -z "${{ github.event.inputs.service }}" ]; then
            echo "services=[\"auth\",\"projects\",\"tasks\",\"users\",\"comments\",\"project_utils_service\",\"reports-service\",\"subtasks\",\"timesheet\"]" >> $GITHUB_OUTPUT
          else
            echo "services=[\"${{ github.event.inputs.service }}\"]" >> $GITHUB_OUTPUT
          fi

  trivy-scan:
    name: Trivy Scan - ${{ matrix.service }}
    needs: determine-services
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix:
        service: ${{ fromJson(needs.determine-services.outputs.services) }}
    
    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Build Docker Image
        run: |
          cd backend/${{ matrix.service }}
          docker build -t fairprice-${{ matrix.service }}:scan .

      - name: Run Trivy Scanner (SARIF)
        uses: aquasecurity/trivy-action@master
        with:
          image-ref: 'fairprice-${{ matrix.service }}:scan'
          format: 'sarif'
          output: 'trivy-${{ matrix.service }}.sarif'
          severity: 'CRITICAL,HIGH,MEDIUM'
          vuln-type: 'os,library'

      - name: Upload to GitHub Security
        uses: github/codeql-action/upload-sarif@v3
        if: always()
        with:
          sarif_file: 'trivy-${{ matrix.service }}.sarif'
          category: 'container-${{ matrix.service }}'

      - name: Run Trivy Scanner (JSON)
        uses: aquasecurity/trivy-action@master
        with:
          image-ref: 'fairprice-${{ matrix.service }}:scan'
          format: 'json'
          output: 'trivy-${{ matrix.service }}.json'
          severity: 'CRITICAL,HIGH,MEDIUM'

      - name: Run Trivy Scanner (Table)
        uses: aquasecurity/trivy-action@master
        with:
          image-ref: 'fairprice-${{ matrix.service }}:scan'
          format: 'table'
          severity: 'CRITICAL,HIGH'
          exit-code: '0'  # Don't fail on vulnerabilities (for now)

      - name: Parse Vulnerabilities
        if: always()
        run: |
          if [ -f trivy-${{ matrix.service }}.json ]; then
            CRITICAL=$(jq '[.Results[]?.Vulnerabilities[]? | select(.Severity=="CRITICAL")] | length' trivy-${{ matrix.service }}.json)
            HIGH=$(jq '[.Results[]?.Vulnerabilities[]? | select(.Severity=="HIGH")] | length' trivy-${{ matrix.service }}.json)
            MEDIUM=$(jq '[.Results[]?.Vulnerabilities[]? | select(.Severity=="MEDIUM")] | length' trivy-${{ matrix.service }}.json)
            
            echo "## 🔒 Trivy Scan - ${{ matrix.service }}" >> $GITHUB_STEP_SUMMARY
            echo "" >> $GITHUB_STEP_SUMMARY
            echo "| Severity | Count |" >> $GITHUB_STEP_SUMMARY
            echo "|----------|-------|" >> $GITHUB_STEP_SUMMARY
            echo "| 🔴 Critical | $CRITICAL |" >> $GITHUB_STEP_SUMMARY
            echo "| 🟠 High | $HIGH |" >> $GITHUB_STEP_SUMMARY
            echo "| 🟡 Medium | $MEDIUM |" >> $GITHUB_STEP_SUMMARY
            
            if [ "$CRITICAL" -gt 0 ]; then
              echo "::warning::Found $CRITICAL critical vulnerabilities in ${{ matrix.service }}"
            fi
          fi

      - name: Upload Trivy Reports
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: trivy-reports-${{ matrix.service }}
          path: |
            trivy-${{ matrix.service }}.sarif
            trivy-${{ matrix.service }}.json
          retention-days: 30

  summary:
    name: Scan Summary
    needs: trivy-scan
    runs-on: ubuntu-latest
    if: always()
    steps:
      - name: Summary
        run: |
          echo "# 🐳 Container Security Scan Complete" >> $GITHUB_STEP_SUMMARY
          echo "" >> $GITHUB_STEP_SUMMARY
          echo "Check individual service jobs for detailed vulnerability reports." >> $GITHUB_STEP_SUMMARY
          echo "" >> $GITHUB_STEP_SUMMARY
          echo "Reports available in:" >> $GITHUB_STEP_SUMMARY
          echo "- Artifacts (JSON + SARIF)" >> $GITHUB_STEP_SUMMARY
          echo "- Security tab → Code scanning alerts" >> $GITHUB_STEP_SUMMARY
```

**Testing:**
1. Go to GitHub → Actions → "Container Security Scan"
2. Click "Run workflow"
3. Enter service name (e.g., "auth") or "all"
4. Check results in:
   - Actions → Workflow run → Job logs
   - Security tab → Code scanning alerts (SARIF results)
   - Download artifacts for JSON reports

**Local Testing:**
```powershell
# Install Trivy
# Windows: choco install trivy
# Or download from: https://github.com/aquasecurity/trivy/releases

cd backend/auth
docker build -t fairprice-auth:test .
trivy image fairprice-auth:test --severity HIGH,CRITICAL
```

---

## 6. Update Summary Job

Update the `summary` job in `security-tests.yml` to include the new scans:

```yaml
  summary:
    name: Security Summary
    runs-on: ubuntu-latest
    needs: [gitleaks, hadolint, dependency-check, bandit-scan, trivy-scan]  # Add new jobs
    if: always()
    steps:
      - name: Summary
        run: |
          echo "# 🔒 Security Check Summary" >> $GITHUB_STEP_SUMMARY
          echo "" >> $GITHUB_STEP_SUMMARY
          echo "| Check | Status |" >> $GITHUB_STEP_SUMMARY
          echo "|-------|--------|" >> $GITHUB_STEP_SUMMARY
          echo "| Gitleaks (Secrets) | ${{ needs.gitleaks.result }} |" >> $GITHUB_STEP_SUMMARY
          echo "| Hadolint (Dockerfiles) | ${{ needs.hadolint.result }} |" >> $GITHUB_STEP_SUMMARY
          echo "| Dependencies | ${{ needs.dependency-check.result }} |" >> $GITHUB_STEP_SUMMARY
          echo "| Bandit (Python Security) | ${{ needs.bandit-scan.result }} |" >> $GITHUB_STEP_SUMMARY
          echo "| Trivy (Containers) | ${{ needs.trivy-scan.result }} |" >> $GITHUB_STEP_SUMMARY
          echo "" >> $GITHUB_STEP_SUMMARY
          echo "See individual jobs for details." >> $GITHUB_STEP_SUMMARY
```

---

## Implementation Checklist

Use this checklist to track your progress:

- [ ] **Dependabot**
  - [ ] Create `.github/dependabot.yml`
  - [ ] Commit and push
  - [ ] Verify in GitHub UI
  - [ ] Check for PRs created

- [ ] **Coverage Gates**
  - [ ] Update `core-ci.yml` threshold to 80%
  - [ ] Add coverage summary step
  - [ ] Test locally with `pytest --cov-fail-under=80`
  - [ ] Verify in CI

- [ ] **Bandit Security Scanning**
  - [ ] Choose Option A or B (recommend B - separate workflow)
  - [ ] Add bandit job to workflow
  - [ ] Optional: Create `.bandit` config
  - [ ] Test locally
  - [ ] Verify reports in CI artifacts

- [ ] **Playwright E2E Tests**
  - [ ] Create `.github/workflows/e2e-tests.yml`
  - [ ] Test locally: `cd frontend && bunx playwright test`
  - [ ] Trigger manually in GitHub Actions
  - [ ] Review HTML report in artifacts

- [ ] **Trivy Container Scanning**
  - [ ] Choose Option A or B (recommend B - separate workflow)
  - [ ] Create workflow file
  - [ ] Test locally with Trivy CLI
  - [ ] Trigger in GitHub Actions
  - [ ] Check Security tab for SARIF results

- [ ] **Update Documentation**
  - [ ] Update main README with new CI features
  - [ ] Document how to trigger on-demand workflows
  - [ ] Add badges to README (optional)

---

## GitHub Actions Badges (Optional)

Add these to your main README.md:

```markdown
![Core CI](https://github.com/shareeep/fairprice-chefs-spm-is212/workflows/Core%20CI/badge.svg)
![Security Tests](https://github.com/shareeep/fairprice-chefs-spm-is212/workflows/Security%20-%20Tests/badge.svg)
![E2E Tests](https://github.com/shareeep/fairprice-chefs-spm-is212/workflows/E2E%20Tests%20(Playwright)/badge.svg)
![Container Scan](https://github.com/shareeep/fairprice-chefs-spm-is212/workflows/Container%20Security%20Scan/badge.svg)
```

---

## Quick Start Commands

### Test Everything Locally

```powershell
# Backend service example (auth)
cd backend/auth

# Run tests with coverage
pytest -v --cov=. --cov-report=term-missing --cov-fail-under=80

# Run Bandit security scan
pip install bandit
bandit -r . -ll

# Build and scan Docker image
docker build -t fairprice-auth:test .
trivy image fairprice-auth:test --severity HIGH,CRITICAL

# Frontend E2E tests
cd ../../frontend
bunx playwright test
bunx playwright show-report
```

### Trigger Workflows Manually

1. Go to repository → Actions
2. Select workflow (E2E Tests or Container Scan)
3. Click "Run workflow"
4. Choose options (browser, service, etc.)
5. Click "Run workflow"

---

## Troubleshooting

### Coverage Below 80%
- Write more unit tests
- Check what's not covered: `pytest --cov=. --cov-report=html` then open `htmlcov/index.html`
- Temporarily lower threshold for services with low coverage

### Bandit False Positives
- Add `# nosec` comment to ignore specific line
- Configure `.bandit` file to exclude certain tests
- Use `bandit -ll` to only show medium/high severity

### Trivy Finding Too Many Issues
- Start with CRITICAL only: `severity: 'CRITICAL'`
- Gradually expand to HIGH and MEDIUM
- Use `exit-code: '0'` to not fail the build initially
- Update base images and dependencies

### Playwright Tests Failing in CI
- Check if backend services are running
- Increase timeout values
- Add wait conditions for elements
- Check browser compatibility
- Review screenshots/videos in artifacts

### Dependabot Creating Too Many PRs
- Reduce `open-pull-requests-limit`
- Change schedule to monthly: `interval: "monthly"`
- Group updates by service/type

---

## Next Steps

After implementing these features:

1. **Monitor and Adjust**
   - Review Dependabot PRs weekly
   - Check coverage trends
   - Triage security findings
   - Optimize workflow run times

2. **Gradual Rollout**
   - Start with warning-only mode
   - Gradually make checks blocking
   - Improve test coverage incrementally
   - Fix vulnerabilities over time

3. **Documentation**
   - Update team guidelines
   - Create runbooks for security issues
   - Document workflow triggers
   - Share CI metrics with team

4. **Advanced Features** (Future)
   - Performance testing
   - Load testing
   - Visual regression testing
   - Deployment automation
   - Release automation

---

## Support

Questions or issues? Check:
- GitHub Actions logs for detailed errors
- Workflow YAML syntax
- Service requirements.txt for missing dependencies
- Docker build logs for container issues

Good luck! 🚀
