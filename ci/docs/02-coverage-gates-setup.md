# Coverage Gates Setup Guide (80% Threshold)

## Overview

Enforce minimum 80% code coverage for all backend Flask services to ensure code quality and prevent untested code from being merged.

**Project Context:**
- Backend: Flask microservices in Docker containers
- Testing: pytest with pytest-cov
- Current threshold: 70% (will increase to 80%)

---

## What You'll Get

- ✅ Automatic coverage checks on every push
- ✅ Build fails if coverage < 80%
- ✅ Coverage reports uploaded as artifacts
- ✅ Coverage summary in GitHub Actions UI
- ✅ Per-service coverage tracking

---

## Current State

Your `core-ci.yml` already has coverage at 70%:

```yaml
pytest -v --tb=short --cov=. --cov-report=term-missing --cov-report=html --cov-fail-under=70
```

We'll update this to 80% and add better reporting.

---

## Implementation Steps

### Step 1: Update Coverage Threshold

Open `.github/workflows/core-ci.yml` and find the "Run Tests with Coverage" step in the `backend-checks` job.

**Find this code:**

```yaml
      - name: Run Tests with Coverage
        working-directory: backend/${{ matrix.service }}
        run: |
          # Check if there are actual test files (not just empty tests/ directory)
          if find tests -name 'test_*.py' -type f 2>/dev/null | grep -q . || ls test_*.py 2>/dev/null | grep -q .; then
            echo "Running tests with coverage for ${{ matrix.service }}..."
            pytest -v --tb=short --cov=. --cov-report=term-missing --cov-report=html --cov-fail-under=70
            TEST_EXIT_CODE=$?
            
            if [ $TEST_EXIT_CODE -ne 0 ]; then
              echo "::error::Tests failed or coverage below 70% for ${{ matrix.service }}"
              exit 1
            fi
          else
            echo "No tests found for ${{ matrix.service }} - skipping"
          fi
        continue-on-error: false  # Fail build if tests fail or coverage < 70%
```

**Replace with:**

```yaml
      - name: Run Tests with Coverage
        working-directory: backend/${{ matrix.service }}
        run: |
          # Check if there are actual test files (not just empty tests/ directory)
          if find tests -name 'test_*.py' -type f 2>/dev/null | grep -q . || ls test_*.py 2>/dev/null | grep -q .; then
            echo "Running tests with coverage for ${{ matrix.service }}..."
            pytest -v --tb=short --cov=. --cov-report=term-missing --cov-report=html --cov-report=json --cov-report=xml --cov-fail-under=80
            TEST_EXIT_CODE=$?
            
            if [ $TEST_EXIT_CODE -ne 0 ]; then
              echo "::error::Tests failed or coverage below 80% for ${{ matrix.service }}"
              exit 1
            fi
          else
            echo "No tests found for ${{ matrix.service }} - skipping"
            echo "::warning::No tests found for ${{ matrix.service }}"
          fi
        continue-on-error: false  # Fail build if tests fail or coverage < 80%
```

**Changes made:**
- `--cov-fail-under=70` → `--cov-fail-under=80`
- Added `--cov-report=json` for machine-readable output
- Added `--cov-report=xml` for compatibility with other tools
- Updated error messages

### Step 2: Add Coverage Summary Step

After the "Upload Coverage Report" step, add this new step:

```yaml
      - name: Upload Coverage Report
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: coverage-${{ matrix.service }}
          path: backend/${{ matrix.service }}/htmlcov/
          retention-days: 7
          if-no-files-found: ignore

      - name: Coverage Summary
        if: always()
        working-directory: backend/${{ matrix.service }}
        run: |
          if [ -f coverage.json ]; then
            echo "## 📊 Coverage Report - ${{ matrix.service }}" >> $GITHUB_STEP_SUMMARY
            echo "" >> $GITHUB_STEP_SUMMARY
            
            # Extract coverage percentage
            COVERAGE=$(python3 -c "import json; data=json.load(open('coverage.json')); print(f\"{data['totals']['percent_covered']:.1f}\")" 2>/dev/null || echo "N/A")
            COVERED=$(python3 -c "import json; data=json.load(open('coverage.json')); print(data['totals']['covered_lines'])" 2>/dev/null || echo "0")
            TOTAL=$(python3 -c "import json; data=json.load(open('coverage.json')); print(data['totals']['num_statements'])" 2>/dev/null || echo "0")
            MISSING=$(python3 -c "import json; data=json.load(open('coverage.json')); print(data['totals']['missing_lines'])" 2>/dev/null || echo "0")
            
            echo "| Metric | Value |" >> $GITHUB_STEP_SUMMARY
            echo "|--------|-------|" >> $GITHUB_STEP_SUMMARY
            echo "| Coverage | **${COVERAGE}%** |" >> $GITHUB_STEP_SUMMARY
            echo "| Threshold | 80% |" >> $GITHUB_STEP_SUMMARY
            echo "| Lines Covered | ${COVERED} / ${TOTAL} |" >> $GITHUB_STEP_SUMMARY
            echo "| Lines Missing | ${MISSING} |" >> $GITHUB_STEP_SUMMARY
            echo "" >> $GITHUB_STEP_SUMMARY
            
            # Status indicator
            if (( $(echo "$COVERAGE >= 80" | bc -l 2>/dev/null || echo "0") )); then
              echo "✅ **Status:** Coverage meets threshold" >> $GITHUB_STEP_SUMMARY
              echo "::notice::Coverage ${COVERAGE}% meets 80% threshold for ${{ matrix.service }}"
            else
              echo "❌ **Status:** Coverage below threshold" >> $GITHUB_STEP_SUMMARY
              echo "::error::Coverage ${COVERAGE}% is below 80% threshold for ${{ matrix.service }}"
            fi
            
            echo "" >> $GITHUB_STEP_SUMMARY
            echo "📁 [View detailed HTML report in artifacts](../artifacts)" >> $GITHUB_STEP_SUMMARY
          else
            echo "No coverage data found for ${{ matrix.service }}" >> $GITHUB_STEP_SUMMARY
          fi
```

### Step 3: Update Service Summary

Find the "Service Summary" step and update it:

**Replace:**

```yaml
      - name: Service Summary
        if: always()
        run: |
          echo "### 🐍 Backend - ${{ matrix.service }}" >> $GITHUB_STEP_SUMMARY
          echo "Checks completed (see logs for details)" >> $GITHUB_STEP_SUMMARY
```

**With:**

```yaml
      - name: Service Summary
        if: always()
        run: |
          echo "### 🐍 Backend - ${{ matrix.service }}" >> $GITHUB_STEP_SUMMARY
          echo "" >> $GITHUB_STEP_SUMMARY
          echo "All checks completed. See coverage report above." >> $GITHUB_STEP_SUMMARY
```

### Step 4: Commit Changes

```powershell
git add .github/workflows/core-ci.yml
git commit -m "chore(ci): increase coverage threshold to 80%"
git push
```

---

## Testing Locally

Before pushing, test coverage locally for each service:

### Test Single Service

```powershell
cd backend/auth

# Install dependencies if not already installed
pip install -r requirements.txt
pip install pytest pytest-cov

# Run tests with 80% threshold
pytest -v --cov=. --cov-report=term-missing --cov-fail-under=80

# View detailed HTML report
pytest --cov=. --cov-report=html
start htmlcov/index.html  # Opens in browser
```

### Test All Services

```powershell
# From project root
cd ci
.\verify-local.ps1 all

# Or test specific service
.\verify-local.ps1 auth
```

---

## Improving Coverage

If a service fails the 80% threshold, here's how to improve it:

### Step 1: Identify Uncovered Code

```powershell
cd backend/auth
pytest --cov=. --cov-report=html
start htmlcov/index.html
```

The HTML report shows:
- ✅ Green: Covered lines
- ❌ Red: Uncovered lines
- ⚠️ Yellow: Partially covered (branches)

### Step 2: Write Tests for Uncovered Code

Example uncovered code:

```python
# auth.py - Uncovered function
def validate_token(token: str) -> bool:
    if not token:
        return False
    # TODO: Add test for this path
    if token.startswith("test_"):
        return False
    return verify_jwt(token)
```

Add test:

```python
# tests/test_auth.py
def test_validate_token_empty():
    assert validate_token("") is False

def test_validate_token_test_prefix():
    assert validate_token("test_12345") is False

def test_validate_token_valid():
    token = generate_jwt({"user_id": 1})
    assert validate_token(token) is True
```

### Step 3: Focus on High-Impact Areas

Priority order:
1. **Critical paths**: Authentication, authorization, data validation
2. **Business logic**: Core features, calculations
3. **Error handling**: Exception cases, edge cases
4. **Helper functions**: Utilities, formatters

### Step 4: Use Coverage Pragmas (Sparingly)

For code that's truly not testable or not worth testing:

```python
def debug_only_function():  # pragma: no cover
    """Only used in development"""
    print("Debug info")
```

**Use sparingly!** Only for:
- Debug/logging code
- Code that runs only in production
- Platform-specific code

---

## Handling Services with Low Coverage

### Option 1: Gradual Rollout (Recommended)

Keep some services at lower threshold temporarily:

```yaml
- name: Run Tests with Coverage
  working-directory: backend/${{ matrix.service }}
  run: |
    # Set threshold based on service maturity
    if [ "${{ matrix.service }}" = "auth" ] || [ "${{ matrix.service }}" = "projects" ]; then
      THRESHOLD=80
    else
      THRESHOLD=70  # Temporary for newer services
    fi
    
    pytest -v --cov=. --cov-report=term-missing --cov-report=json --cov-fail-under=$THRESHOLD
```

### Option 2: Create Coverage Plan

Track progress in a file:

```markdown
# Coverage Improvement Plan

## Target: 80% for all services by December 2025

| Service | Current | Target | Status | ETA |
|---------|---------|--------|--------|-----|
| auth | 75% | 80% | 🟡 In Progress | Nov 2025 |
| projects | 82% | 80% | ✅ Done | - |
| tasks | 68% | 80% | 🔴 Needs Work | Dec 2025 |
| users | 71% | 80% | 🟡 In Progress | Nov 2025 |
| comments | 85% | 80% | ✅ Done | - |
```

### Option 3: Exclude Specific Files

If certain files shouldn't count toward coverage:

Create `.coveragerc` in each service:

```ini
[run]
omit =
    */tests/*
    */migrations/*
    */__pycache__/*
    */venv/*
    config.py
    setup.py

[report]
exclude_lines =
    pragma: no cover
    def __repr__
    raise AssertionError
    raise NotImplementedError
    if __name__ == .__main__.:
    if TYPE_CHECKING:
    @abstractmethod
```

Then update pytest command:

```yaml
pytest -v --cov=. --cov-config=.coveragerc --cov-report=term-missing --cov-fail-under=80
```

---

## Monitoring Coverage Over Time

### View Coverage Trends

1. **GitHub Actions Summary**: Each run shows coverage percentage
2. **Download artifacts**: Compare HTML reports between runs
3. **Use coverage badges**: Add to README

### Add Coverage Badge to README

Add to your main `README.md`:

```markdown
![Coverage](https://img.shields.io/badge/coverage-80%25-brightgreen)
```

Or use a dynamic badge service (requires setup):
- [Codecov](https://codecov.io/)
- [Coveralls](https://coveralls.io/)

### Track Service-by-Service

Create a coverage dashboard file:

```markdown
# Coverage Dashboard

Last updated: 2025-10-21

| Service | Coverage | Status |
|---------|----------|--------|
| auth | 78% | 🟡 |
| projects | 85% | ✅ |
| tasks | 72% | 🟡 |
| users | 81% | ✅ |
| comments | 90% | ✅ |
| subtasks | 76% | 🟡 |
| timesheet | 88% | ✅ |
| reports-service | 82% | ✅ |
| project_utils_service | 79% | 🟡 |

Legend:
- ✅ >= 80%
- 🟡 70-79%
- 🔴 < 70%
```

---

## Troubleshooting

### Tests Pass Locally but Fail in CI

**Causes:**
1. Different Python version
2. Missing environment variables
3. Database/service dependencies

**Fix:**
```yaml
# Add to workflow
- name: Setup Environment
  run: |
    export DATABASE_URL="sqlite:///test.db"
    export SECRET_KEY="test-secret-key"
```

### Coverage Calculation Differs Between Local and CI

**Causes:**
1. Different file paths
2. `.coveragerc` not committed
3. Different pytest-cov version

**Fix:**
```powershell
# Ensure .coveragerc is tracked
git add .coveragerc
git commit -m "chore: add coverage config"

# Pin pytest-cov version in requirements.txt
echo "pytest-cov==4.1.0" >> requirements.txt
```

### Build Fails for Services Without Tests

**Fix:**
The workflow already handles this with the `if` check. If you want to make tests required:

```yaml
if find tests -name 'test_*.py' -type f 2>/dev/null | grep -q . || ls test_*.py 2>/dev/null | grep -q .; then
  pytest --cov=. --cov-fail-under=80
else
  echo "::error::No tests found for ${{ matrix.service }} - tests are required"
  exit 1
fi
```

---

## Best Practices

### 1. Write Tests First (TDD)

```python
# 1. Write failing test
def test_new_feature():
    result = new_feature()
    assert result == expected

# 2. Implement feature
def new_feature():
    return expected

# 3. Run tests - should pass with coverage
```

### 2. Test Edge Cases

```python
def test_edge_cases():
    # Empty input
    assert process_data([]) == []
    
    # Null input
    with pytest.raises(ValueError):
        process_data(None)
    
    # Large input
    assert len(process_data(range(10000))) == 10000
```

### 3. Mock External Dependencies

```python
from unittest.mock import patch, MagicMock

@patch('auth.supabase_auth.verify_jwt')
def test_auth_with_mock(mock_verify):
    mock_verify.return_value = {"user_id": 1}
    result = authenticate("fake_token")
    assert result["user_id"] == 1
```

### 4. Use Fixtures for Common Setup

```python
import pytest

@pytest.fixture
def sample_user():
    return {"id": 1, "name": "Test User"}

def test_user_function(sample_user):
    result = process_user(sample_user)
    assert result is not None
```

---

## Success Metrics

After implementing 80% coverage:

- ✅ All services meet or exceed 80% coverage
- ✅ Coverage reports generated for every PR
- ✅ Fewer bugs in production
- ✅ Confidence in refactoring code
- ✅ Clear visibility of untested code

---

## Next Steps

1. **Run baseline**: Check current coverage for all services
2. **Create improvement plan**: Prioritize services below 80%
3. **Write tests incrementally**: Don't try to do everything at once
4. **Review coverage in PRs**: Make it part of code review
5. **Celebrate wins**: Acknowledge when services hit 80%

---

**Status:** Ready to implement ✅

**Time to complete:** 30 minutes (update) + ongoing (test writing)

**Difficulty:** Medium 🟡
