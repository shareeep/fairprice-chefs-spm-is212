# Playwright Testing Guide

Complete guide for running, debugging, and managing Playwright tests in the FairPrice SPM project.

---

## 📋 Table of Contents

1. [Quick Start](#quick-start)
2. [Running Tests](#running-tests)
3. [Test Development Tools](#test-development-tools)
4. [Debugging Tests](#debugging-tests)
5. [Viewing Reports](#viewing-reports)
6. [CI/CD Integration](#cicd-integration)
7. [Command Reference](#command-reference)

---

## Quick Start

### First Time Setup

1. **Install dependencies:**

   ```bash
   bun install
   ```

2. **Install browsers:**

   ```bash
   bunx playwright install
   ```

3. **Generate auth states:**

   ```bash
   bunx playwright test --project=setup
   ```

   **Note:** This only needs to be run once (or when sessions expire). See [Auth State Persistence](#auth-state-persistence) below.

4. **Run all tests:**

   ```bash
   bunx playwright test
   ```

### Auth State Persistence

**Important:** You don't need to regenerate auth before every test run!

The `--project=setup` command creates saved session files that persist between test runs:

- **One-time setup:** Run once when you first start testing
- **Reuse automatically:** All subsequent test runs use the saved auth
- **Regenerate when needed:**
  - Sessions expire (~1 hour for access tokens, ~30 days for refresh)
  - After deleting `.auth/` folder
  - After credential changes

**Typical workflow:**

```bash
# Monday morning: Generate auth once
bunx playwright test --project=setup

# Run tests all day without regenerating
bunx playwright test
bunx playwright test  # Still authenticated!
bunx playwright test  # No login needed!

# Tuesday: Regenerate if expired
bunx playwright test --project=setup
bunx playwright test
```

**Signs auth expired:**

- 401/403 errors in tests
- Redirected to login page
- "Unauthorized" errors

**Quick fix:** Just run setup again:

```bash
bunx playwright test --project=setup
```

---

## Running Tests

### Using Bun Commands (Recommended)

The project includes pre-configured scripts in `package.json`:

```bash
# Run all tests
bun run test:e2e

# Run tests in UI mode (interactive)
bun run test:e2e:ui

# Run setup only (generate auth states)
bun run test:e2e:setup

# Show HTML report
bun run test:e2e:report
```

### Using Playwright CLI Directly

```bash
# Run all tests
bunx playwright test

# Run specific test file
bunx playwright test project-task-crud-1

# Run tests matching a pattern
bunx playwright test project-task-crud

# Run in headed mode (see browser)
bunx playwright test --headed

# Run on specific browser
bunx playwright test --project=chromium
bunx playwright test --project=firefox
bunx playwright test --project=webkit

# Run with debugging
bunx playwright test --debug
```

### Running Specific Tests

```bash
# Run a single test file
bunx playwright test tests/project-task-crud-1.spec.ts

# Run tests with specific title
bunx playwright test -g "create project"

# Run all tests in a describe block
bunx playwright test -g "Project CRUD"

# Run setup project only
bunx playwright test --project=setup
```

### Parallel vs Serial Execution

```bash
# Run tests in parallel (default, max 5 workers)
bunx playwright test

# Run tests serially (one at a time)
bunx playwright test --workers=1

# Run with specific number of workers
bunx playwright test --workers=3
```

---

## Test Development Tools

### Playwright Codegen (Selector Generator)

Generate test code by recording your interactions:

```bash
# Open codegen with your dev server
bunx playwright codegen http://localhost:5173

# Codegen with specific browser
bunx playwright codegen --browser=firefox http://localhost:5173

# Codegen with saved auth state
bunx playwright codegen --load-storage=playwright/.auth/manager.json http://localhost:5173/projects
```

**Workflow:**

1. Run codegen command
2. Interact with your app (click, type, etc.)
3. Copy generated code from the Playwright Inspector
4. Paste into your `.spec.ts` file

**Pro tip:** Use exact selectors from codegen - they're reliable and role-based!

### UI Mode (Interactive Testing)

Run tests interactively with time-travel debugging:

```bash
# Open UI mode
bunx playwright test --ui

# Or use the npm script
bun run test:e2e:ui
```

**Features:**

- ⏯️ Run/pause tests with visual feedback
- 🔍 Inspect selectors by hovering
- ⏮️ Time-travel through test steps
- 📸 View screenshots/traces inline
- 🔄 Rerun failed tests instantly

### Show Trace Viewer

View detailed traces of test execution:

```bash
# View trace for failed tests
bunx playwright show-trace playwright/results/trace.zip

# View trace for specific test
bunx playwright show-trace playwright/results/project-task-crud-1-chromium/trace.zip
```

---

## Debugging Tests

### Method 1: Debug Mode (Playwright Inspector)

Best for step-by-step debugging:

```bash
# Debug all tests
bunx playwright test --debug

# Debug specific test
bunx playwright test project-task-crud-1 --debug

# Debug from specific line (in code, add: await page.pause())
bunx playwright test project-task-crud-1
```

**In your test code:**

```typescript
test('my test', async ({ page }) => {
  await page.goto('/projects');
  await page.pause(); // Pauses here and opens inspector
  await page.getByRole('button', { name: 'Create' }).click();
});
```

### Method 2: Headed Mode

See the browser while tests run:

```bash
# Run with visible browser
bunx playwright test --headed

# Slow down actions (ms delay)
bunx playwright test --headed --slow-mo=1000
```

### Method 3: Console Logs

Add console logs to your tests:

```typescript
test('debug test', async ({ page }) => {
  console.log('Navigating to projects page...');
  await page.goto('/projects');
  
  console.log('Clicking create button...');
  await page.getByRole('button', { name: '+ New' }).click();
  
  const title = await page.title();
  console.log('Current page title:', title);
});
```

### Method 4: Screenshots & Videos

Capture visual artifacts:

```typescript
test('capture screenshot', async ({ page }) => {
  await page.goto('/projects');
  
  // Take screenshot
  await page.screenshot({ path: 'screenshot.png' });
  
  // Screenshot specific element
  await page.locator('.project-card').screenshot({ path: 'project-card.png' });
});
```

**Auto-capture on failure** (already configured):

```typescript
// playwright.config.ts
screenshot: 'only-on-failure',
video: 'retain-on-failure',
```

### Method 5: VS Code Debugger

Set breakpoints in VS Code:

1. Add a breakpoint (click left of line number)
2. Run test with VS Code debugger:
   - Open Command Palette (Ctrl+Shift+P)
   - Select "Debug: JavaScript Debug Terminal"
   - Run: `bunx playwright test --debug`

---

## Viewing Reports

### HTML Report

View detailed test results in a browser:

```bash
# Show report (opens in browser)
bunx playwright show-report

# Or use the npm script
bun run test:e2e:report

# Report is saved at:
# playwright/reports/index.html
```

**Report includes:**

- ✅ Passed/failed tests
- ⏱️ Test duration
- 📸 Screenshots on failure
- 🎥 Videos on failure
- 📊 Test statistics
- 🔄 Retry information

### Terminal Report

See quick results in terminal (default):

```bash
bunx playwright test
# Shows:
# Running 10 tests using 5 workers
# ✓ 8 passed (5s)
# ✗ 2 failed (7s)
```

### JSON Report

Generate machine-readable report:

```bash
# Generate JSON report
bunx playwright test --reporter=json

# Save to file
bunx playwright test --reporter=json > test-results.json
```

---

## CI/CD Integration

### GitHub Actions

Example workflow:

```yaml
name: Playwright Tests

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - uses: oven-sh/setup-bun@v1
        with:
          bun-version: latest
      
      - name: Install dependencies
        run: bun install
      
      - name: Install Playwright browsers
        run: bunx playwright install --with-deps
      
      - name: Run Playwright tests
        run: bun run test:e2e
      
      - name: Upload test results
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: playwright-report
          path: frontend/playwright/reports/
```

### Running in Docker

```bash
# Use Playwright Docker image
docker run -v $(pwd):/work -w /work/frontend mcr.microsoft.com/playwright:v1.56.0-jammy bun install
docker run -v $(pwd):/work -w /work/frontend mcr.microsoft.com/playwright:v1.56.0-jammy bunx playwright test
```

---

## Command Reference

### Basic Commands

| Command | Description |
|---------|-------------|
| `bunx playwright test` | Run all tests |
| `bunx playwright test --project=setup` | Run setup only (generate auth) |
| `bunx playwright test --ui` | Open UI mode |
| `bunx playwright test --debug` | Debug tests with inspector |
| `bunx playwright test --headed` | Show browser while testing |
| `bunx playwright show-report` | View HTML report |
| `bunx playwright codegen <url>` | Generate test code |

### Test Selection

| Command | Description |
|---------|-------------|
| `bunx playwright test file.spec.ts` | Run specific file |
| `bunx playwright test -g "test name"` | Run tests matching pattern |
| `bunx playwright test --project=chromium` | Run on specific browser |
| `bunx playwright test --workers=1` | Run serially |

### Browser Control

| Command | Description |
|---------|-------------|
| `bunx playwright test --headed` | Show browser |
| `bunx playwright test --headed --slow-mo=1000` | Slow down by 1s |
| `bunx playwright test --browser=firefox` | Use specific browser |
| `bunx playwright test --project=webkit` | Run on WebKit |

### Output Control

| Command | Description |
|---------|-------------|
| `bunx playwright test --reporter=list` | Detailed output |
| `bunx playwright test --reporter=dot` | Minimal output |
| `bunx playwright test --reporter=html` | HTML report only |
| `bunx playwright test --reporter=json` | JSON output |

### Debugging Options

| Command | Description |
|---------|-------------|
| `bunx playwright test --debug` | Step through with inspector |
| `bunx playwright test --trace=on` | Record trace for all tests |
| `bunx playwright show-trace <file>` | View trace file |
| `bunx playwright test --max-failures=3` | Stop after 3 failures |

### Package Scripts

| Command | Description |
|---------|-------------|
| `bun run test:e2e` | Run all tests |
| `bun run test:e2e:ui` | Open UI mode |
| `bun run test:e2e:setup` | Generate auth states |
| `bun run test:e2e:report` | Show HTML report |

---

## Test Configuration

### Playwright Config Location

```text
frontend/playwright.config.ts
```

### Key Settings

```typescript
{
  testDir: './playwright/tests',           // Test location
  outputDir: './playwright/results',       // Artifacts (screenshots, videos)
  reporter: 'html',                        // HTML report
  reporterOptions: {
    outputFolder: './playwright/reports'   // Report location
  },
  use: {
    baseURL: 'http://localhost:5173',     // Dev server URL
    trace: 'on-first-retry',              // Trace on retry
    screenshot: 'only-on-failure',        // Screenshot on fail
    video: 'retain-on-failure'            // Video on fail
  },
  webServer: {
    command: 'bun run dev',               // Auto-start dev server
    url: 'http://localhost:5173',
    reuseExistingServer: true
  }
}
```

---

## Common Workflows

### Development Workflow

```bash
# 1. Generate auth states (first time or after changes)
bunx playwright test --project=setup

# 2. Create test using codegen
bunx playwright codegen --load-storage=playwright/.auth/manager.json http://localhost:5173

# 3. Write test in .spec.ts file

# 4. Run test in UI mode for quick feedback
bunx playwright test --ui

# 5. Run test normally
bunx playwright test my-test.spec.ts

# 6. View report if needed
bunx playwright show-report
```

### Debugging Workflow

```bash
# 1. Run failing test in debug mode
bunx playwright test failing-test --debug

# 2. Step through with inspector

# 3. Or run headed with slow-mo to see what happens
bunx playwright test failing-test --headed --slow-mo=500

# 4. Check HTML report for details
bunx playwright show-report

# 5. View trace if needed
bunx playwright show-trace playwright/results/trace.zip
```

### CI/CD Workflow

```bash
# Install (CI environment)
bun install
bunx playwright install --with-deps

# Run tests
bun run test:e2e

# Upload artifacts (reports, screenshots, videos)
# See playwright/reports/ and playwright/results/
```

---

## Troubleshooting

### Common Issues

#### "No tests found"

**Problem:** Playwright can't find your tests

**Solutions:**

```bash
# Check test file naming (must end with .spec.ts)
ls playwright/tests/*.spec.ts

# Check playwright.config.ts testDir setting
grep testDir playwright.config.ts

# List tests to verify
bunx playwright test --list
```

#### "Browser not installed"

**Problem:** Playwright browsers not installed

**Solution:**

```bash
bunx playwright install
```

#### "Auth state not found"

**Problem:** ENOENT error for `.auth/manager.json`

**Solution:**

```bash
bunx playwright test --project=setup
```

#### "Dev server not running"

**Problem:** Tests fail to connect to localhost:5173

**Solutions:**

```bash
# Let Playwright auto-start (default)
bunx playwright test

# Or manually start dev server
bun run dev
# Then in another terminal:
bunx playwright test
```

#### "Tests are flaky"

**Problem:** Tests pass/fail randomly

**Solutions:**

1. Add explicit waits:

   ```typescript
   await page.waitForLoadState('networkidle');
   await expect(element).toBeVisible({ timeout: 10000 });
   ```

2. Use more specific selectors:

   ```typescript
   // ✅ Specific
   page.getByRole('button', { name: 'Create Project' })
   
   // ❌ Generic
   page.locator('button')
   ```

3. Run tests serially:

   ```bash
   bunx playwright test --workers=1
   ```

---

## Performance Tips

### Speed Up Test Execution

```bash
# Increase parallel workers
bunx playwright test --workers=10

# Skip browser installations (if already installed)
# (no command needed, automatic)

# Disable video recording (edit playwright.config.ts)
video: 'off'

# Disable screenshots (edit playwright.config.ts)
screenshot: 'off'
```

### Reduce Flakiness

```typescript
// Use waitForLoadState
await page.waitForLoadState('networkidle');
await page.waitForLoadState('domcontentloaded');

// Use expect with timeout
await expect(page.getByText('Success')).toBeVisible({ timeout: 10000 });

// Wait for specific element
await page.waitForSelector('text=Dashboard');

// Wait for URL
await page.waitForURL(/\/projects/);
```

---

## Additional Resources

- [Playwright Documentation](https://playwright.dev)
- [Setup Guide](./setup_guide.md) - How to create tests
- [Best Practices](https://playwright.dev/docs/best-practices)
- [API Reference](https://playwright.dev/docs/api/class-playwright)

---

Happy testing! 🎭
