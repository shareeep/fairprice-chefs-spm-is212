# Playwright E2E Tests Setup Guide (On-Demand)

## Overview

Run end-to-end browser tests using Playwright to validate your React + Vite application works correctly from a user's perspective. Tests can be triggered on-demand via GitHub Actions.

**Project Context:**
- Frontend: React + Vite with Bun package manager
- Backend: Flask microservices in Docker containers
- Playwright already configured in `frontend/playwright.config.ts`
- Tests located in `frontend/playwright/tests/`

---

## What You'll Get

- ✅ On-demand E2E testing (manual trigger)
- ✅ Optional automatic runs on frontend changes
- ✅ Multiple browser support (Chromium, Firefox, WebKit)
- ✅ HTML test reports with screenshots/videos
- ✅ Parallel test execution
- ✅ Authenticated test scenarios

---

## Prerequisites Check

Your project already has:
- ✅ Playwright config at `frontend/playwright.config.ts`
- ✅ Tests in `frontend/playwright/tests/`
- ✅ Auth setup at `frontend/playwright/.auth/`

---

## Implementation Steps

### Create E2E Workflow

Create `.github/workflows/e2e-tests.yml`:

```yaml
name: E2E Tests (Playwright)

on:
  # Manual trigger - on demand (primary use case)
  workflow_dispatch:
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
      environment:
        description: 'Test environment'
        required: false
        default: 'local'
        type: choice
        options:
          - local
          - staging
  
  # Optional: Auto-run on frontend changes (comment out if not wanted)
  pull_request:
    branches: [main, dev]
    paths:
      - 'frontend/**'
      - 'playwright/**'
      - '.github/workflows/e2e-tests.yml'

jobs:
  playwright-e2e:
    name: Playwright E2E - ${{ github.event.inputs.browser || 'chromium' }}
    runs-on: ubuntu-latest
    timeout-minutes: 20
    
    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      # Setup Bun for React + Vite project
      - name: Setup Bun
        uses: oven-sh/setup-bun@v1
        with:
          bun-version: latest

      - name: Cache Bun dependencies
        uses: actions/cache@v3
        with:
          path: ~/.bun/install/cache
          key: ${{ runner.os }}-bun-${{ hashFiles('frontend/bun.lock') }}
          restore-keys: |
            ${{ runner.os }}-bun-

      - name: Install Frontend Dependencies
        working-directory: frontend
        run: bun install --frozen-lockfile

      # Install Playwright browsers
      - name: Install Playwright Browsers
        working-directory: frontend
        run: |
          BROWSER="${{ github.event.inputs.browser || 'chromium' }}"
          if [ "$BROWSER" = "all" ]; then
            bunx playwright install --with-deps
          else
            bunx playwright install --with-deps $BROWSER
          fi

      # Build frontend for production-like testing
      - name: Build Frontend
        working-directory: frontend
        run: bun run build

      # Start backend services with Docker Compose
      - name: Start Backend Services
        working-directory: backend
        run: |
          echo "🐳 Starting Docker containers..."
          docker-compose up -d
          
          echo "⏳ Waiting for services to be ready..."
          sleep 15
          
          echo "📊 Service status:"
          docker-compose ps
          
          # Health check (adjust ports as needed)
          echo "🏥 Health checks:"
          curl -f http://localhost:5001/health || echo "Auth service not responding"
          curl -f http://localhost:5002/health || echo "Projects service not responding"

      # Run Playwright tests
      - name: Run Playwright Tests
        working-directory: frontend
        env:
          CI: true
          PLAYWRIGHT_BROWSER: ${{ github.event.inputs.browser || 'chromium' }}
        run: |
          echo "🎭 Running Playwright E2E tests..."
          
          BROWSER="${{ github.event.inputs.browser || 'chromium' }}"
          
          if [ "$BROWSER" = "all" ]; then
            echo "Running on all browsers (chromium, firefox, webkit)"
            bunx playwright test
          else
            echo "Running on $BROWSER only"
            bunx playwright test --project="$BROWSER"
          fi

      # Upload test results
      - name: Upload Playwright Report
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: playwright-report-${{ github.event.inputs.browser || 'chromium' }}-${{ github.run_number }}
          path: frontend/playwright/reports/
          retention-days: 7

      - name: Upload Test Results
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: playwright-results-${{ github.event.inputs.browser || 'chromium' }}-${{ github.run_number }}
          path: frontend/playwright/results/
          retention-days: 7

      # Upload failed test artifacts (screenshots, videos)
      - name: Upload Failure Artifacts
        if: failure()
        uses: actions/upload-artifact@v4
        with:
          name: playwright-failures-${{ github.event.inputs.browser || 'chromium' }}-${{ github.run_number }}
          path: |
            frontend/playwright/results/
            frontend/test-results/
          retention-days: 14

      # Cleanup
      - name: Stop Backend Services
        if: always()
        working-directory: backend
        run: |
          echo "🧹 Cleaning up Docker containers..."
          docker-compose down -v
          docker-compose ps

      # Generate summary
      - name: Test Summary
        if: always()
        run: |
          echo "## 🎭 Playwright E2E Test Results" >> $GITHUB_STEP_SUMMARY
          echo "" >> $GITHUB_STEP_SUMMARY
          echo "**Browser:** ${{ github.event.inputs.browser || 'chromium' }}" >> $GITHUB_STEP_SUMMARY
          echo "**Environment:** ${{ github.event.inputs.environment || 'local' }}" >> $GITHUB_STEP_SUMMARY
          echo "**Trigger:** ${{ github.event_name }}" >> $GITHUB_STEP_SUMMARY
          echo "" >> $GITHUB_STEP_SUMMARY
          
          if [ "${{ job.status }}" = "success" ]; then
            echo "✅ **All tests passed!**" >> $GITHUB_STEP_SUMMARY
          else
            echo "❌ **Some tests failed**" >> $GITHUB_STEP_SUMMARY
            echo "" >> $GITHUB_STEP_SUMMARY
            echo "Check the artifacts for:" >> $GITHUB_STEP_SUMMARY
            echo "- 📊 HTML test report" >> $GITHUB_STEP_SUMMARY
            echo "- 📸 Screenshots of failures" >> $GITHUB_STEP_SUMMARY
            echo "- 🎥 Videos of test runs" >> $GITHUB_STEP_SUMMARY
          fi
          echo "" >> $GITHUB_STEP_SUMMARY
          echo "📁 [Download artifacts](../artifacts)" >> $GITHUB_STEP_SUMMARY
```

---

## Testing Without Docker (Mocked Backend)

If you don't need real backend services, use this simpler version:

```yaml
      # Instead of starting Docker services:
      - name: Run Playwright Tests (No Backend)
        working-directory: frontend
        env:
          CI: true
          VITE_API_URL: "http://localhost:3000/api"  # Mock server or similar
        run: |
          bunx playwright test --project="${{ github.event.inputs.browser || 'chromium' }}"
```

Or start a mock server:

```yaml
      - name: Start Mock API Server
        run: |
          cd frontend
          bun run mock-server &  # If you have a mock server script
          sleep 5
```

---

## Running Tests Manually

### From GitHub Actions UI

1. Go to your repository on GitHub
2. Click **Actions** tab
3. Select **"E2E Tests (Playwright)"** from the workflows list
4. Click **"Run workflow"** button (top right)
5. Select options:
   - **Browser**: chromium / firefox / webkit / all
   - **Environment**: local / staging
6. Click **"Run workflow"**
7. Wait for results (usually 5-10 minutes)
8. Download HTML report from artifacts

### Using GitHub CLI

```powershell
# Trigger workflow
gh workflow run e2e-tests.yml -f browser=chromium -f environment=local

# Check status
gh run list --workflow=e2e-tests.yml

# View logs
gh run view --log

# Download artifacts
gh run download <RUN_ID>
```

---

## Testing Locally

### Run All Tests

```powershell
cd frontend

# Install dependencies
bun install

# Install Playwright browsers (one-time)
bunx playwright install --with-deps

# Run tests
bunx playwright test

# Run with UI (interactive mode)
bunx playwright test --ui

# Run specific browser
bunx playwright test --project=chromium
bunx playwright test --project=firefox
bunx playwright test --project=webkit
```

### Run Specific Tests

```powershell
# Run single test file
bunx playwright test tests/auth.spec.ts

# Run tests matching pattern
bunx playwright test --grep "login"

# Run in headed mode (see browser)
bunx playwright test --headed

# Debug mode
bunx playwright test --debug
```

### View Test Results

```powershell
# Open last HTML report
bunx playwright show-report

# Open specific report
bunx playwright show-report playwright/reports
```

---

## Configuration Customization

Your `playwright.config.ts` is already configured, but here are some tweaks:

### Increase Timeout for Slow Tests

```typescript
export default defineConfig({
  timeout: 60000,  // 60 seconds per test (default: 30s)
  expect: {
    timeout: 10000,  // 10 seconds for assertions (default: 5s)
  },
  // ... rest of config
});
```

### Add More Browsers

Uncomment in `playwright.config.ts`:

```typescript
{
  name: 'firefox',
  use: { 
    ...devices['Desktop Firefox'],
    storageState: './playwright/.auth/manager.json',
  },
  dependencies: ['setup'],
},
{
  name: 'webkit',
  use: { 
    ...devices['Desktop Safari'],
    storageState: './playwright/.auth/manager.json',
  },
  dependencies: ['setup'],
},
```

### Add Mobile Testing

```typescript
{
  name: 'Mobile Chrome',
  use: { 
    ...devices['Pixel 5'],
    storageState: './playwright/.auth/manager.json',
  },
  dependencies: ['setup'],
},
{
  name: 'Mobile Safari',
  use: { 
    ...devices['iPhone 12'],
    storageState: './playwright/.auth/manager.json',
  },
  dependencies: ['setup'],
},
```

---

## Writing New Tests

### Basic Test Structure

```typescript
// frontend/playwright/tests/example.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Feature Name', () => {
  test('should do something', async ({ page }) => {
    // Navigate
    await page.goto('/');
    
    // Interact
    await page.click('button[data-testid="login"]');
    
    // Assert
    await expect(page.locator('h1')).toContainText('Dashboard');
  });

  test('should handle errors', async ({ page }) => {
    await page.goto('/');
    await page.fill('input[name="email"]', 'invalid@email');
    await page.click('button[type="submit"]');
    await expect(page.locator('.error')).toBeVisible();
  });
});
```

### Using Authentication

Your project has auth setup. Use it:

```typescript
import { test as authenticatedTest } from '@playwright/test';

// This test runs as an authenticated manager
authenticatedTest('view projects', async ({ page }) => {
  await page.goto('/projects');
  await expect(page.locator('.project-list')).toBeVisible();
});
```

### Best Practices

1. **Use data-testid attributes**
   ```typescript
   // Good
   await page.click('[data-testid="submit-button"]');
   
   // Avoid
   await page.click('.btn.btn-primary.submit');
   ```

2. **Wait for elements properly**
   ```typescript
   // Good
   await expect(page.locator('#result')).toBeVisible();
   
   // Avoid
   await page.waitForTimeout(5000);
   ```

3. **Group related tests**
   ```typescript
   test.describe('User Management', () => {
     test('create user', async ({ page }) => { /* ... */ });
     test('edit user', async ({ page }) => { /* ... */ });
     test('delete user', async ({ page }) => { /* ... */ });
   });
   ```

4. **Use fixtures for setup**
   ```typescript
   test.beforeEach(async ({ page }) => {
     await page.goto('/');
     await page.fill('input[name="email"]', 'test@example.com');
   });
   ```

---

## Debugging Failed Tests

### In CI/CD

1. **Download artifacts**
   - Go to Actions → Failed workflow run
   - Scroll to "Artifacts" section
   - Download "playwright-failures-..." zip

2. **Extract and view**
   ```powershell
   Expand-Archive playwright-failures.zip
   cd playwright-failures
   start playwright-report/index.html
   ```

3. **Analyze**
   - Screenshots show visual state at failure
   - Videos show full test execution
   - Traces show step-by-step actions

### Locally

```powershell
# Run with trace
bunx playwright test --trace on

# Run with debug
bunx playwright test --debug

# Run specific failed test
bunx playwright test tests/failed-test.spec.ts --headed
```

---

## Performance Optimization

### Faster CI Runs

1. **Use Chromium only** (already configured)
   ```typescript
   projects: [
     { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
     // Comment out firefox, webkit for speed
   ]
   ```

2. **Parallel execution**
   ```typescript
   fullyParallel: true,  // Already enabled
   workers: process.env.CI ? 2 : undefined,  // Increase to 2-4
   ```

3. **Cache Playwright browsers**
   ```yaml
   - name: Cache Playwright Browsers
     uses: actions/cache@v3
     with:
       path: ~/.cache/ms-playwright
       key: ${{ runner.os }}-playwright-${{ hashFiles('frontend/bun.lock') }}
   ```

### Faster Local Runs

```powershell
# Run in parallel
bunx playwright test --workers=4

# Run only changed tests
bunx playwright test --only-changed

# Skip slow tests
bunx playwright test --grep-invert "@slow"
```

---

## Troubleshooting

### Tests Pass Locally but Fail in CI

**Common causes:**
- Timing differences
- Different screen resolution
- Missing environment variables
- Backend not ready

**Fixes:**
```typescript
// Increase timeouts
test.setTimeout(60000);

// Wait for network idle
await page.goto('/', { waitUntil: 'networkidle' });

// Wait for specific element
await page.waitForSelector('#app', { state: 'visible' });
```

### Backend Not Ready

```yaml
# Increase wait time
- name: Wait for Backend
  run: |
    sleep 30  # Increase from 15
    
    # Add retry logic
    for i in {1..10}; do
      if curl -f http://localhost:5001/health; then
        echo "Backend ready!"
        break
      fi
      echo "Waiting for backend... ($i/10)"
      sleep 5
    done
```

### Flaky Tests

```typescript
// Retry flaky tests
test('flaky test', async ({ page }) => {
  test.retry(2);  // Retry up to 2 times
  // ... test code
});

// Or globally in config
export default defineConfig({
  retries: process.env.CI ? 2 : 0,
});
```

### Browser Installation Fails

```yaml
# Use specific Playwright version
- name: Install Playwright
  run: bunx playwright@1.40.0 install --with-deps
```

---

## Success Metrics

After implementing E2E tests:

- ✅ Critical user flows tested automatically
- ✅ UI regressions caught before production
- ✅ Confidence in frontend changes
- ✅ Visual proof of functionality (screenshots/videos)
- ✅ Cross-browser compatibility verified

---

## Best Practices

1. **Test critical paths first**
   - User login/logout
   - Core features
   - Payment flows
   - Data submission

2. **Keep tests independent**
   - Don't rely on test order
   - Clean up after each test
   - Use isolated test data

3. **Use page objects** (for complex apps)
   ```typescript
   // pages/LoginPage.ts
   export class LoginPage {
     constructor(private page: Page) {}
     
     async login(email: string, password: string) {
       await this.page.fill('[name="email"]', email);
       await this.page.fill('[name="password"]', password);
       await this.page.click('[type="submit"]');
     }
   }
   ```

4. **Run tests regularly**
   - Before merging PRs
   - Before releases
   - After major changes
   - On a schedule (weekly)

---

## Next Steps

1. **Write more tests** for critical flows
2. **Add visual regression testing** (optional)
3. **Integrate with CI/CD** for PR checks
4. **Set up test coverage** tracking
5. **Add API testing** with Playwright

---

**Status:** Ready to implement ✅

**Time to complete:** 15 minutes

**Difficulty:** Easy 🟢 (since Playwright is already configured)
