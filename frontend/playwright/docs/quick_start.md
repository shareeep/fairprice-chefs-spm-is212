# Playwright Quick Start ⚡

Get Playwright tests running in **under 2 minutes**.

---

## 🚀 Setup (First Time Only)

Run these commands in the `frontend/` directory:

```bash
# 1. Install dependencies
bun install

# 2. Install browsers (takes ~30 seconds)
bunx playwright install

# 3. Generate auth states
bunx playwright test --project=setup

# 4. Run all tests
bunx playwright test
```

**Done!** Tests are running. 🎉

---

## 📝 Daily Usage

```bash
# Run all tests
bun run test:e2e

# Run with UI (recommended for development)
bun run test:e2e:ui

# View last test report
bun run test:e2e:report
```

---

## 🔧 Creating Your First Test

### Step 1: Record your actions

```bash
bunx playwright codegen --load-storage=playwright/.auth/manager.json http://localhost:5173
```

### Step 2: Create test file

Create `playwright/tests/my-test.spec.ts`:

```typescript
import { test, expect } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';

test.describe('My Feature', () => {
  test.use({ storageState: AUTH_PATHS.manager });

  test('should work', async ({ page }) => {
    await page.goto('/projects');
    
    // Paste your codegen actions here
    await page.getByRole('button', { name: '+ New' }).click();
    
    // Add assertions
    await expect(page.getByText('Create Project')).toBeVisible();
  });
});
```

### Step 3: Run your test

```bash
bunx playwright test my-test
```

---

## 💡 Common Commands

| What you want to do | Command |
|---------------------|---------|
| Run all tests | `bun run test:e2e` |
| Run in UI mode (interactive) | `bun run test:e2e:ui` |
| Run specific test | `bunx playwright test my-test` |
| Generate test code | `bunx playwright codegen http://localhost:5173` |
| View test report | `bun run test:e2e:report` |
| Debug a test | `bunx playwright test my-test --debug` |
| Run with visible browser | `bunx playwright test --headed` |

---

## 🔑 Available Auth Roles

Use these in your tests:

```typescript
import { AUTH_PATHS } from './fixtures/auth-paths';

test.use({ storageState: AUTH_PATHS.manager });  // Full access
test.use({ storageState: AUTH_PATHS.staff });    // Staff access
test.use({ storageState: AUTH_PATHS.hr });       // HR access
```

---

## 🐛 Troubleshooting

### Tests failing with auth errors?

```bash
bunx playwright test --project=setup
```

### Can't find a selector?

```bash
bunx playwright codegen http://localhost:5173
```

### Test is flaky?

Add waits:

```typescript
await page.waitForLoadState('networkidle');
await expect(element).toBeVisible({ timeout: 10000 });
```

---

## 📚 Learn More

- **Detailed setup guide:** [setup_guide.md](./setup_guide.md)
- **All commands & debugging:** [testing_guide.md](./testing_guide.md)
- **Official docs:** [playwright.dev](https://playwright.dev)

---

## 🎯 TL;DR

```bash
# First time only
bun install
bunx playwright install
bunx playwright test --project=setup  # Setup auth

# Daily workflow
bun run test:e2e:ui              # Develop tests
bun run test:e2e                 # Run tests
bun run test:e2e:report          # View results
```

**That's it!** You're ready to test. 🎭
