# Playwright Test Setup Guide

Complete guide for creating end-to-end tests in the FairPrice SPM project using Playwright.

---

## 📋 Table of Contents

1. [Prerequisites](#prerequisites)
2. [Understanding Auth State Persistence](#understanding-auth-state-persistence)
3. [Project Structure](#project-structure)
4. [Available Fixtures](#available-fixtures)
5. [Creating a New Test](#creating-a-new-test)
6. [Best Practices](#best-practices)
7. [Examples](#examples)

---

## Prerequisites

Before creating tests, ensure you have:

1. **Playwright installed** (already configured in this project)

2. **Auth states generated** - Run this first:

   ```bash
   bunx playwright test --project=setup
   ```

   This creates authentication session files in `playwright/.auth/`

   **Important:** You only need to run this once (or when sessions expire). The auth states persist between test runs and are reused automatically.

3. **Dev server running** (Playwright will auto-start it, but you can run manually):

   ```bash
   bun run dev
   ```

---

## Understanding Auth State Persistence

### How Auth States Work

The authentication system uses **saved session files** that persist between test runs:

1. **One-time generation:** Run `bunx playwright test --project=setup`
   - Logs in as manager, staff, and hr users
   - Saves session cookies/tokens to `playwright/.auth/*.json`
   - These files contain the complete authentication state

2. **Automatic reuse:** Every test run loads these saved files
   - No need to log in again
   - Tests start already authenticated
   - Fast test execution (no login overhead)

3. **When to regenerate:**
   - First time setup
   - After deleting `.auth/` folder
   - When sessions expire (see below)
   - After changing user credentials
   - After auth system changes

### Session Expiration

Auth states **will expire** based on your Supabase JWT configuration:

- **Access tokens:** ~1 hour (default)
- **Refresh tokens:** ~30 days (default)

**Signs your auth expired:**

- Tests fail with 401/403 errors
- Redirected to login page
- "Unauthorized" errors in test output

**Solution:** Just regenerate:

```bash
bunx playwright test --project=setup
```

### Recommended Workflow

```bash
# Day 1: Initial setup
bunx playwright test --project=setup

# Run tests as many times as you want
bunx playwright test
bunx playwright test
bunx playwright test  # Still using same auth!

# Next day: Regenerate if expired (or just run setup daily)
bunx playwright test --project=setup
bunx playwright test
```

### Best Practices

- **Daily testing:** Run `--project=setup` once at the start of your day
- **CI/CD:** Always run setup as first step in pipeline
- **Team sharing:** Don't commit `.auth/*.json` files (already in `.gitignore`)
- **Debugging:** If tests randomly fail, try regenerating auth first

---

## Project Structure

```
frontend/playwright/
├── .auth/                          # Auth session files (auto-generated)
│   ├── manager.json
│   ├── staff.json
│   └── hr.json
├── docs/                           # Documentation (you are here!)
├── reports/                        # HTML test reports
├── results/                        # Test artifacts (videos, screenshots)
└── tests/                          # All test files
    ├── auth.setup.ts               # Generates auth states
    ├── project-task-crud-1.spec.ts # Example: Full CRUD flow
    ├── project-task-crud-2.spec.ts # Example: Alternative flow
    ├── utils.ts                    # Helper functions
    └── fixtures/
        ├── auth-paths.ts           # Auth file path constants
        └── test-users.ts           # Test user credentials
```

---

## Available Fixtures

### 1. **Authentication States** (`fixtures/auth-paths.ts`)

Provides pre-authenticated sessions for three user roles:

```typescript
import { AUTH_PATHS } from './fixtures/auth-paths';

// Use in your test
test.use({ storageState: AUTH_PATHS.manager });  // Manager role
test.use({ storageState: AUTH_PATHS.staff });    // Staff role
test.use({ storageState: AUTH_PATHS.hr });       // HR role
```

**Available roles:**
- `AUTH_PATHS.manager` - Full admin access (manager@fairprice.com)
- `AUTH_PATHS.staff` - Staff member access (staff@fairprice.com)
- `AUTH_PATHS.hr` - HR access (hr@fairprice.com)

### 2. **Test Users** (`fixtures/test-users.ts`)

Test user credentials (used by `auth.setup.ts`):

```typescript
import { TEST_USERS } from './fixtures/test-users';

// Access user details
const managerEmail = TEST_USERS.manager.email;    // 'manager@fairprice.com'
const managerPassword = TEST_USERS.manager.password; // 'spm123'
```

### 3. **Helper Functions** (`utils.ts`)

```typescript
import { uniqueName, sleep } from './utils';

// Generate unique names for test data
const projectName = uniqueName('E2E Project'); // "E2E Project 1697123456789"

// Add delays when needed
await sleep(1000); // Wait 1 second
```

---

## Creating a New Test

### Step 1: Create Test File

Create a new file in `playwright/tests/` with the `.spec.ts` extension:

```bash
playwright/tests/my-feature.spec.ts
```

### Step 2: Import Required Dependencies

```typescript
import { test, expect } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';
```

### Step 3: Write Your Test

#### **Option A: Single Test (Independent)**

```typescript
import { test, expect } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';

test.describe('My Feature Tests', () => {
  // Use manager authentication
  test.use({ storageState: AUTH_PATHS.manager });

  test('should perform action successfully', async ({ page }) => {
    // Navigate to page
    await page.goto('/projects');
    
    // Interact with elements
    await page.getByRole('button', { name: 'Create' }).click();
    await page.getByRole('textbox', { name: 'Name' }).fill('Test Project');
    
    // Assert results
    await expect(page.getByText('Test Project')).toBeVisible();
  });
});
```

#### **Option B: Serial Tests (Dependent Steps)**

Use when tests must run in order (create → edit → delete):

```typescript
import { test, expect } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';

test.describe.serial('Project Lifecycle', () => {
  test.use({ storageState: AUTH_PATHS.manager });

  const PROJECT_NAME = 'E2E Test Project';

  test('Step 1: Create project', async ({ page }) => {
    await page.goto('/projects');
    await page.getByRole('button', { name: '+ New' }).click();
    await page.getByRole('textbox', { name: 'Project Name' }).fill(PROJECT_NAME);
    await page.getByRole('button', { name: 'Create Project' }).click();
    
    await expect(page.getByText(PROJECT_NAME)).toBeVisible();
  });

  test('Step 2: Edit project', async ({ page }) => {
    await page.goto('/projects');
    await page.getByText(PROJECT_NAME).click();
    // ... edit actions
  });

  test('Step 3: Delete project', async ({ page }) => {
    await page.goto('/projects');
    await page.getByText(PROJECT_NAME).click();
    // ... delete actions
  });
});
```

---

## Best Practices

### 1. **Use Exact Selectors from Codegen**

Generate selectors using Playwright's codegen tool:

```bash
bunx playwright codegen http://localhost:5173/projects
```

Then copy the generated selectors directly into your test.

### 2. **Always Clean Up Test Data**

```typescript
test.describe.serial('CRUD Flow', () => {
  const PROJECT_NAME = 'E2E Test';

  test('create', async ({ page }) => {
    // Create test data
  });

  test('cleanup - delete', async ({ page }) => {
    // Always delete at the end
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText(PROJECT_NAME)).toHaveCount(0);
  });
});
```

### 3. **Use Descriptive Test Names**

✅ Good:
```typescript
test('manager can create a project with name and description', async ({ page }) => {
```

❌ Bad:
```typescript
test('test1', async ({ page }) => {
```

### 4. **Add Timeouts for Dynamic Content**

```typescript
// Wait for element to appear
await expect(page.getByText('Loading...')).toBeVisible({ timeout: 5000 });

// Wait for network to settle
await page.waitForLoadState('networkidle');
```

### 5. **Use Fixed Names for Debugging**

```typescript
// ✅ Easier to debug - you can see "E2E Test Project" in the UI
const PROJECT_NAME = 'E2E Test Project';

// ❌ Harder to debug - random timestamps
const PROJECT_NAME = 'Project ' + Date.now();
```

### 6. **Test Multiple Roles**

```typescript
test.describe('Manager tests', () => {
  test.use({ storageState: AUTH_PATHS.manager });
  
  test('can delete projects', async ({ page }) => {
    // Test manager permissions
  });
});

test.describe('Staff tests', () => {
  test.use({ storageState: AUTH_PATHS.staff });
  
  test('cannot delete projects', async ({ page }) => {
    // Test staff limitations
  });
});
```

---

## Examples

### Example 1: Simple CRUD Test

```typescript
import { test, expect } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';

test.describe.serial('Project CRUD', () => {
  test.use({ storageState: AUTH_PATHS.manager });

  const PROJECT_NAME = 'E2E Simple Test';

  test('create project', async ({ page }) => {
    await page.goto('/projects');
    await page.getByRole('button', { name: '+ New' }).click();
    await page.getByRole('textbox', { name: 'Project Name' }).fill(PROJECT_NAME);
    await page.getByRole('textbox', { name: 'Description' }).fill('Test description');
    await page.getByRole('button', { name: 'Create Project' }).click();
    
    await expect(page.getByText(PROJECT_NAME)).toBeVisible({ timeout: 5000 });
  });

  test('delete project', async ({ page }) => {
    await page.goto('/projects');
    await page.getByText(PROJECT_NAME).click();
    await page.getByRole('button', { name: 'Edit Project' }).click();
    await page.getByRole('button', { name: 'Delete Project' }).click();
    await page.getByRole('button', { name: 'Yes, Delete' }).click();
    
    await expect(page.getByText(PROJECT_NAME)).toHaveCount(0);
  });
});
```

### Example 2: Multi-Role Test

```typescript
import { test, expect } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';

test.describe('Role-based access', () => {
  test('manager can access admin panel', async ({ page }) => {
    test.use({ storageState: AUTH_PATHS.manager });
    
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin/);
  });

  test('staff cannot access admin panel', async ({ page }) => {
    test.use({ storageState: AUTH_PATHS.staff });
    
    await page.goto('/admin');
    await expect(page).not.toHaveURL(/\/admin/);
  });
});
```

### Example 3: Using Helper Functions

```typescript
import { test, expect } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';
import { uniqueName, sleep } from './utils';

test('create project with unique name', async ({ page }) => {
  test.use({ storageState: AUTH_PATHS.manager });
  
  const projectName = uniqueName('E2E Project');
  
  await page.goto('/projects');
  await page.getByRole('button', { name: '+ New' }).click();
  await page.getByRole('textbox', { name: 'Project Name' }).fill(projectName);
  await page.getByRole('button', { name: 'Create Project' }).click();
  
  await sleep(500); // Give UI time to update
  await expect(page.getByText(projectName)).toBeVisible();
});
```

---

## Quick Reference

### Common Selectors

```typescript
// By role
page.getByRole('button', { name: 'Submit' })
page.getByRole('textbox', { name: 'Email' })
page.getByRole('combobox', { name: 'Status' })
page.getByRole('option', { name: 'Active' })

// By text
page.getByText('Welcome')
page.getByText('Project Name', { exact: true })

// By label
page.getByLabel('Email')
page.getByLabel('Password')

// By placeholder
page.getByPlaceholder('Enter email')

// By test ID (if you add them)
page.getByTestId('submit-button')
```

### Common Actions

```typescript
// Click
await page.getByRole('button', { name: 'Submit' }).click();

// Fill text
await page.getByRole('textbox', { name: 'Name' }).fill('John');

// Select dropdown
await page.getByRole('combobox').click();
await page.getByRole('option', { name: 'Option 1' }).click();

// Check checkbox
await page.getByRole('checkbox').check();

// Navigate
await page.goto('/projects');

// Wait
await page.waitForLoadState('networkidle');
await page.waitForURL(/\/projects/);
```

### Common Assertions

```typescript
// Visible
await expect(page.getByText('Success')).toBeVisible();

// Hidden
await expect(page.getByText('Loading')).toBeHidden();

// Count
await expect(page.getByRole('button')).toHaveCount(3);

// URL
await expect(page).toHaveURL(/\/projects/);

// Text content
await expect(page.getByRole('heading')).toHaveText('Dashboard');
```

---

## Next Steps

1. Read the [Testing Guide](./testing_guide.md) to learn how to run your tests
2. Look at existing tests in `playwright/tests/` for more examples
3. Use `bunx playwright codegen` to generate selectors for your tests

---

## Troubleshooting

### Auth states not found

**Error:** `ENOENT: no such file or directory, open '.../.auth/manager.json'`

**Solution:** Run the setup project first:
```bash
bunx playwright test --project=setup
```

### Element not found

**Error:** `Timeout waiting for selector...`

**Solutions:**
1. Increase timeout: `await expect(element).toBeVisible({ timeout: 10000 });`
2. Check selector with codegen: `bunx playwright codegen http://localhost:5173`
3. Wait for page load: `await page.waitForLoadState('networkidle');`

### Tests run in wrong order

**Problem:** Tests are independent but should run sequentially

**Solution:** Use `test.describe.serial()` instead of `test.describe()`

---

Happy testing! 🎭
