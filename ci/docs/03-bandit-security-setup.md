# Bandit Security Scanning Setup Guide

## Overview

Bandit scans Python code for common security issues like SQL injection, hardcoded passwords, insecure cryptography, and more. This helps catch security vulnerabilities before they reach production.

**Project Context:**
- Backend: Flask microservices in Docker containers
- Language: Python 3.11
- Framework: Flask with various extensions

---

## What You'll Get

- ✅ Automated security scans for all Python services
- ✅ Detects 40+ common security issues
- ✅ JSON reports uploaded as artifacts
- ✅ Integration with existing security-tests.yml workflow
- ✅ Configurable severity levels

---

## What Bandit Detects

Common security issues:
- **Injection**: SQL injection, shell injection, command injection
- **Cryptography**: Weak algorithms, insecure random, bad SSL/TLS
- **Authentication**: Hardcoded passwords, weak tokens
- **Dangerous functions**: exec(), eval(), pickle.loads()
- **Flask-specific**: Debug mode, insecure configurations
- **File operations**: Insecure file permissions, path traversal
- **And more**: 40+ security checks

---

## Implementation Steps

### Option 1: Add to Security Workflow (Recommended)

Update `.github/workflows/security-tests.yml` to add Bandit scanning alongside your existing security checks.

**Add this job after the `dependency-check` job:**

```yaml
  bandit-scan:
    name: Bandit Security Scan - ${{ matrix.service }}
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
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
        run: |
          pip install --upgrade pip
          pip install bandit[toml]

      - name: Run Bandit Security Scan
        working-directory: backend/${{ matrix.service }}
        run: |
          echo "🔍 Scanning ${{ matrix.service }} for security issues..."
          
          # Run with JSON output for artifacts
          bandit -r . -f json -o bandit-report.json -ll || true
          
          # Run with colored terminal output for logs
          echo ""
          echo "=== Security Scan Results ==="
          bandit -r . -f screen -ll || true
        continue-on-error: true  # Don't fail build initially - start as warning-only

      - name: Parse Bandit Results
        if: always()
        working-directory: backend/${{ matrix.service }}
        run: |
          if [ -f bandit-report.json ]; then
            # Count issues by severity
            HIGH=$(python3 -c "import json; data=json.load(open('bandit-report.json')); print(len([r for r in data.get('results', []) if r.get('issue_severity') == 'HIGH']))" 2>/dev/null || echo "0")
            MEDIUM=$(python3 -c "import json; data=json.load(open('bandit-report.json')); print(len([r for r in data.get('results', []) if r.get('issue_severity') == 'MEDIUM']))" 2>/dev/null || echo "0")
            LOW=$(python3 -c "import json; data=json.load(open('bandit-report.json')); print(len([r for r in data.get('results', []) if r.get('issue_severity') == 'LOW']))" 2>/dev/null || echo "0")
            
            echo "## 🔒 Bandit Scan - ${{ matrix.service }}" >> $GITHUB_STEP_SUMMARY
            echo "" >> $GITHUB_STEP_SUMMARY
            echo "| Severity | Count |" >> $GITHUB_STEP_SUMMARY
            echo "|----------|-------|" >> $GITHUB_STEP_SUMMARY
            echo "| 🔴 High | $HIGH |" >> $GITHUB_STEP_SUMMARY
            echo "| 🟡 Medium | $MEDIUM |" >> $GITHUB_STEP_SUMMARY
            echo "| ⚪ Low | $LOW |" >> $GITHUB_STEP_SUMMARY
            echo "" >> $GITHUB_STEP_SUMMARY
            
            if [ "$HIGH" -gt 0 ]; then
              echo "⚠️ Found $HIGH high-severity security issues" >> $GITHUB_STEP_SUMMARY
              echo "::warning::Found $HIGH high-severity security issues in ${{ matrix.service }}"
            elif [ "$MEDIUM" -gt 0 ]; then
              echo "ℹ️ Found $MEDIUM medium-severity security issues" >> $GITHUB_STEP_SUMMARY
            else
              echo "✅ No high or medium security issues found" >> $GITHUB_STEP_SUMMARY
            fi
            
            echo "" >> $GITHUB_STEP_SUMMARY
            echo "📁 Download detailed JSON report from artifacts" >> $GITHUB_STEP_SUMMARY
          fi

      - name: Upload Bandit Report
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: bandit-report-${{ matrix.service }}
          path: backend/${{ matrix.service }}/bandit-report.json
          retention-days: 30
          if-no-files-found: ignore

      - name: Check for Critical Issues (Optional - Enable Later)
        if: false  # Set to 'success()' to enable blocking builds
        working-directory: backend/${{ matrix.service }}
        run: |
          if [ -f bandit-report.json ]; then
            HIGH=$(python3 -c "import json; data=json.load(open('bandit-report.json')); print(len([r for r in data.get('results', []) if r.get('issue_severity') == 'HIGH']))")
            if [ "$HIGH" -gt 0 ]; then
              echo "::error::Build blocked: Found $HIGH high-severity security issues"
              exit 1
            fi
          fi
```

**Update the summary job** to include Bandit:

Find the `summary` job at the end of `security-tests.yml`:

```yaml
  summary:
    name: Security Summary
    runs-on: ubuntu-latest
    needs: [gitleaks, hadolint, dependency-check, bandit-scan]  # Add bandit-scan here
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
          echo "" >> $GITHUB_STEP_SUMMARY
          echo "See individual jobs for detailed reports." >> $GITHUB_STEP_SUMMARY
```

### Option 2: Separate Bandit Workflow

If you prefer a standalone workflow for security scanning:

Create `.github/workflows/bandit-scan.yml`:

```yaml
name: Python Security Scan (Bandit)

on:
  workflow_dispatch:  # Manual trigger
  push:
    branches: [main, dev, 'dev/ci']
    paths:
      - 'backend/**/*.py'
  pull_request:
    branches: [main, dev]
    paths:
      - 'backend/**/*.py'

jobs:
  bandit-scan:
    name: Bandit - ${{ matrix.service }}
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix:
        service:
          - auth
          - projects
          - tasks
          - users
          - comments
          - project_utils_service
          - reports-service
          - subtasks
          - timesheet
    
    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Setup Python
        uses: actions/setup-python@v5
        with:
          python-version: '3.11'

      - name: Install Bandit
        run: |
          pip install --upgrade pip
          pip install bandit[toml]

      - name: Run Bandit Scan
        working-directory: backend/${{ matrix.service }}
        run: |
          echo "🔍 Scanning ${{ matrix.service }} for security vulnerabilities..."
          echo ""
          
          # Create reports directory
          mkdir -p security-reports
          
          # JSON output for parsing
          bandit -r . -f json -o security-reports/bandit.json -ll || true
          
          # CSV output for spreadsheets
          bandit -r . -f csv -o security-reports/bandit.csv -ll || true
          
          # Terminal output for immediate viewing
          echo "=== Security Scan Results ==="
          bandit -r . -f screen -ll || true
          
          # Check if issues found
          if [ -f security-reports/bandit.json ]; then
            ISSUES=$(python3 -c "import json; print(len(json.load(open('security-reports/bandit.json')).get('results', [])))" || echo "0")
            if [ "$ISSUES" -gt 0 ]; then
              echo "::warning::Found $ISSUES security issues in ${{ matrix.service }}"
            fi
          fi

      - name: Generate Summary
        if: always()
        working-directory: backend/${{ matrix.service }}
        run: |
          if [ -f security-reports/bandit.json ]; then
            echo "## 🛡️ Security Scan - ${{ matrix.service }}" >> $GITHUB_STEP_SUMMARY
            echo "" >> $GITHUB_STEP_SUMMARY
            
            # Parse results
            HIGH=$(python3 -c "import json; data=json.load(open('security-reports/bandit.json')); print(len([r for r in data.get('results', []) if r.get('issue_severity') == 'HIGH']))" || echo "0")
            MEDIUM=$(python3 -c "import json; data=json.load(open('security-reports/bandit.json')); print(len([r for r in data.get('results', []) if r.get('issue_severity') == 'MEDIUM']))" || echo "0")
            LOW=$(python3 -c "import json; data=json.load(open('security-reports/bandit.json')); print(len([r for r in data.get('results', []) if r.get('issue_severity') == 'LOW']))" || echo "0")
            
            # Display table
            echo "| Severity | Issues |" >> $GITHUB_STEP_SUMMARY
            echo "|----------|--------|" >> $GITHUB_STEP_SUMMARY
            echo "| 🔴 High | $HIGH |" >> $GITHUB_STEP_SUMMARY
            echo "| 🟡 Medium | $MEDIUM |" >> $GITHUB_STEP_SUMMARY
            echo "| ⚪ Low | $LOW |" >> $GITHUB_STEP_SUMMARY
            echo "" >> $GITHUB_STEP_SUMMARY
            
            # Show top issues
            if [ "$HIGH" -gt 0 ] || [ "$MEDIUM" -gt 0 ]; then
              echo "### Top Issues:" >> $GITHUB_STEP_SUMMARY
              python3 << 'PYEOF' >> $GITHUB_STEP_SUMMARY
import json
data = json.load(open('security-reports/bandit.json'))
for i, issue in enumerate(data.get('results', [])[:5]):  # Top 5
    print(f"{i+1}. **{issue['test_id']}** - {issue['issue_text']}")
    print(f"   - File: `{issue['filename']}:{issue['line_number']}`")
    print(f"   - Severity: {issue['issue_severity']} / Confidence: {issue['issue_confidence']}")
    print()
PYEOF
            fi
          fi

      - name: Upload Reports
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: bandit-reports-${{ matrix.service }}
          path: backend/${{ matrix.service }}/security-reports/
          retention-days: 30

  summary:
    name: Overall Security Summary
    needs: bandit-scan
    runs-on: ubuntu-latest
    if: always()
    steps:
      - name: Summary
        run: |
          echo "# 🛡️ Python Security Scan Complete" >> $GITHUB_STEP_SUMMARY
          echo "" >> $GITHUB_STEP_SUMMARY
          echo "Bandit Status: ${{ needs.bandit-scan.result }}" >> $GITHUB_STEP_SUMMARY
          echo "" >> $GITHUB_STEP_SUMMARY
          echo "Download individual service reports from artifacts." >> $GITHUB_STEP_SUMMARY
```

---

## Bandit Configuration (Optional but Recommended)

Create `.bandit` file in your project root or in each backend service:

```yaml
# .bandit - Bandit security scanner configuration

# Exclude directories
exclude_dirs:
  - /tests/
  - /test/
  - /__pycache__/
  - /venv/
  - /.venv/
  - /htmlcov/
  - /migrations/
  - /docs/

# Tests to run (leave empty to run all)
# Uncomment and customize if you want to run specific tests only
# tests:
#   - B201
#   - B301

# Tests to skip
skips:
  # B101: assert_used - asserts are fine in tests
  - B101

# Severity levels: LOW, MEDIUM, HIGH
# Confidence levels: LOW, MEDIUM, HIGH

# Only report issues with at least MEDIUM severity
# severity: MEDIUM

# Only report issues with at least MEDIUM confidence
# confidence: MEDIUM
```

**Place this file:**

```powershell
# Option 1: Root level (applies to all services)
New-Item -Path .bandit -ItemType File

# Option 2: Per service
New-Item -Path backend/auth/.bandit -ItemType File
New-Item -Path backend/projects/.bandit -ItemType File
# ... repeat for each service
```

---

## Testing Locally

### Test Single Service

```powershell
cd backend/auth

# Install Bandit
pip install bandit[toml]

# Run scan (all severities)
bandit -r . -f screen

# Run scan (medium and high only - recommended)
bandit -r . -f screen -ll

# Generate JSON report
bandit -r . -f json -o bandit-report.json -ll

# Generate HTML report (if you want visual report)
pip install bandit[toml] jinja2
bandit -r . -f html -o bandit-report.html -ll
start bandit-report.html
```

### Test All Services

```powershell
# From project root
$services = @("auth", "projects", "tasks", "users", "comments", "subtasks", "timesheet", "reports-service", "project_utils_service")

foreach ($service in $services) {
    Write-Host "=== Scanning $service ===" -ForegroundColor Cyan
    Push-Location "backend/$service"
    bandit -r . -f screen -ll
    Pop-Location
    Write-Host ""
}
```

---

## Understanding Bandit Output

### Example Output

```
[main]	INFO	profile include tests: None
[main]	INFO	profile exclude tests: None
[main]	INFO	running on Python 3.11.0
Run started:2025-10-21 10:30:00.000000

Test results:
>> Issue: [B105:hardcoded_password_string] Possible hardcoded password: 'mysecretkey123'
   Severity: Low   Confidence: Medium
   Location: auth.py:45
   More Info: https://bandit.readthedocs.io/en/latest/plugins/b105_hardcoded_password_string.html
45	    SECRET_KEY = "mysecretkey123"
```

**Fields:**
- **Test ID**: B105 - References specific security check
- **Issue**: What was detected
- **Severity**: LOW, MEDIUM, HIGH
- **Confidence**: How sure Bandit is (LOW, MEDIUM, HIGH)
- **Location**: File and line number
- **More Info**: Link to documentation

### Severity Levels

- **HIGH**: Critical security issues, fix immediately
  - SQL injection vulnerabilities
  - Shell injection
  - Hardcoded passwords in production code
  - Insecure cryptography

- **MEDIUM**: Should be fixed
  - Weak random number generation
  - Using deprecated functions
  - Potential security risks

- **LOW**: Minor issues, review and decide
  - Test code issues
  - Overly broad exception catching
  - Minor code quality issues

---

## Fixing Common Issues

### 1. Hardcoded Passwords (B105, B106)

**Bad:**
```python
SECRET_KEY = "my-secret-key-123"
DATABASE_PASSWORD = "admin123"
```

**Good:**
```python
import os
SECRET_KEY = os.environ.get("SECRET_KEY")
DATABASE_PASSWORD = os.environ.get("DATABASE_PASSWORD")
```

### 2. SQL Injection (B608)

**Bad:**
```python
query = f"SELECT * FROM users WHERE id = {user_id}"
cursor.execute(query)
```

**Good:**
```python
query = "SELECT * FROM users WHERE id = %s"
cursor.execute(query, (user_id,))
```

### 3. Flask Debug Mode (B201)

**Bad:**
```python
app.run(debug=True)
```

**Good:**
```python
debug_mode = os.environ.get("FLASK_DEBUG", "False") == "True"
app.run(debug=debug_mode)
```

### 4. Shell Injection (B602, B603)

**Bad:**
```python
import subprocess
subprocess.call(f"rm -rf {user_input}")
```

**Good:**
```python
import subprocess
subprocess.call(["rm", "-rf", user_input])  # Use array, not string
# Better: Validate user_input first!
```

### 5. Weak Cryptography (B303, B304, B305)

**Bad:**
```python
import md5
hash = md5.new(data)
```

**Good:**
```python
import hashlib
hash = hashlib.sha256(data)
```

### 6. Assert Used (B101)

**Bad:**
```python
assert user.is_admin, "Not authorized"  # Asserts can be disabled
```

**Good:**
```python
if not user.is_admin:
    raise PermissionError("Not authorized")
```

---

## Suppressing False Positives

Sometimes Bandit flags code that's actually safe. Use `# nosec` sparingly:

```python
# This is safe because we validate the input
password = "test_password_123"  # nosec B105

# Or with specific test ID
result = subprocess.call(safe_command)  # nosec B602

# With comment explaining why it's safe
token = os.environ.get("API_TOKEN", "default-for-testing")  # nosec - only used in tests
```

**Use sparingly!** Only when:
- You've verified the code is safe
- You've documented why it's safe
- There's no better way to fix it

---

## Integration with GitHub Security Tab

To send Bandit results to GitHub Security tab, use SARIF format:

```yaml
- name: Run Bandit with SARIF Output
  run: |
    pip install bandit[sarif]
    bandit -r . -f sarif -o bandit.sarif -ll || true

- name: Upload to GitHub Security
  uses: github/codeql-action/upload-sarif@v3
  if: always()
  with:
    sarif_file: bandit.sarif
    category: bandit-${{ matrix.service }}
```

Then view results: Repository → Security → Code scanning alerts

---

## Gradual Rollout Strategy

### Phase 1: Warning Only (Week 1-2)

```yaml
continue-on-error: true  # Don't fail builds
```

- Run scans
- Review results
- Create tickets for issues
- No build failures

### Phase 2: Block HIGH Severity (Week 3-4)

```yaml
- name: Check High Severity
  run: |
    HIGH=$(count high issues)
    if [ "$HIGH" -gt 0 ]; then
      exit 1
    fi
```

- Fix all HIGH severity issues first
- Block new HIGH severity issues
- Continue monitoring MEDIUM/LOW

### Phase 3: Block MEDIUM Severity (Month 2)

```yaml
bandit -r . -ll --exit-zero-on-low
```

- Fix MEDIUM severity issues
- Block new MEDIUM issues
- Review LOW issues case-by-case

### Phase 4: Continuous Monitoring (Ongoing)

- Regular scans
- Review new issues in PRs
- Keep security knowledge updated

---

## Best Practices

1. **Run locally before pushing**
   ```powershell
   bandit -r . -ll
   ```

2. **Review all HIGH severity issues immediately**

3. **Don't overuse `# nosec`** - Fix the issue properly

4. **Keep Bandit updated**
   ```powershell
   pip install --upgrade bandit
   ```

5. **Combine with other security tools**
   - Dependabot for dependency vulnerabilities
   - Trivy for container scanning
   - Gitleaks for secrets

6. **Educate the team**
   - Share Bandit reports
   - Discuss common issues
   - Learn secure coding practices

---

## Troubleshooting

### Bandit Not Finding Any Issues

**Possible causes:**
- No Python files in directory
- All files excluded
- Running wrong command

**Fix:**
```powershell
# Check what files Bandit sees
bandit -r . -f screen -v

# Don't exclude too much
bandit -r . --exclude "tests/" -f screen
```

### Too Many False Positives

**Fix:**
```yaml
# In .bandit file
skips:
  - B101  # assert_used
  - B601  # paramiko_calls (if using paramiko correctly)
```

### Scan Taking Too Long

**Fix:**
```powershell
# Scan only changed files
git diff --name-only --diff-filter=ACM main | grep '\.py$' | xargs bandit -ll
```

---

## Success Metrics

After implementing Bandit:

- ✅ Zero HIGH severity issues
- ✅ Decreasing MEDIUM severity issues
- ✅ Security awareness increased
- ✅ Vulnerabilities caught before production
- ✅ Regular security scans running

---

## Resources

- [Bandit Documentation](https://bandit.readthedocs.io/)
- [Complete Plugin List](https://bandit.readthedocs.io/en/latest/plugins/index.html)
- [OWASP Python Security](https://owasp.org/www-project-python-security/)

---

**Status:** Ready to implement ✅

**Time to complete:** 20 minutes (setup) + ongoing (fixing issues)

**Difficulty:** Easy 🟢
