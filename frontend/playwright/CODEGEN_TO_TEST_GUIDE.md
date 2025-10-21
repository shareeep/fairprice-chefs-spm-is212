# 🎯 Codegen to Test: Conversion Guide

**For LLMs and Developers:** Use this guide to convert Playwright codegen scripts into production-ready tests for the FairPrice SPM app.

**Reference Example:** Task Creation Test (`create-task.spec.ts`)

---

## 📋 Overview

When you use Playwright's codegen feature, it records raw browser interactions. These recordings are:
- ❌ **Fragile** (no explicit waits)
- ❌ **Flaky** (race conditions)
- ❌ **Not reusable** (hard-coded data)
- ❌ **Hard to debug** (no logging)

This guide shows how to transform them into **robust, maintainable tests**.

---

## 🔄 The Transformation Process

### **PHASE 1: Analysis** 📊

Before writing any code, analyze the codegen output:

```typescript
// Raw codegen example for task creation
test("test", async ({ page }) => {
  await page.goto("http://localhost:5173/login");
  await page.getByRole("textbox", { name: "Email" }).fill("manager@fairprice.com");
  await page.getByRole("textbox", { name: "Password" }).fill("spm123");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Task Board" }).click();
  await page.getByRole("button", { name: "＋" }).click();
  await page.getByRole("textbox", { name: "Title" }).fill("playwright test task");
  // ... more clicks
});
```

**Ask yourself:**
1. What's the actual feature being tested? (Task creation)
2. What data is hard-coded? (Login creds, task title, etc.)
3. What's redundant? (Multiple clicks on same element)
4. What waits are missing? (Modal opening, form loading)
5. How do we verify success? (What should we check?)

---

### **PHASE 2: Structure** 🏗️

**Step 1: Wrap in `test.describe()` with meaningful name**

```typescript
// ❌ BEFORE
test("test", async ({ page }) => {

// ✅ AFTER
test.describe('Task Creation', () => {
  test('Create and verify task', async ({ page }) => {
```

**Why?** Groups related tests, makes test reports readable.

---

**Step 2: Add JSDoc comment explaining what's tested**

```typescript
/**
 * Task Creation Test
 * - Creates a task with full details (title, description, project, priority, tags, due date)
 * - Verifies task is created and appears in the task board
 */
test.describe('Task Creation', () => {
```

**Why?** Future developers (and LLMs!) know exactly what this test does.

---

**Step 3: Extract test data to constants at the top**

```typescript
test.describe('Task Creation', () => {
  // ✅ Centralize all test data
  const timestamp = Date.now(); // Unique per run
  const TASK_TITLE = `Playwright Test Task ${timestamp}`;
  const TASK_DESCRIPTION = 'Test task created by Playwright';
  const TASK_TAGS = 'testing, automation';
  const TASK_DUE_DATE = '2025-10-24';
  const PROJECT_NAME = 'Personal Tasks';
  const TASK_PRIORITY = '5';

  test('Create and delete a task', async ({ page }) => {
    // Use constants throughout
    await page.getByRole('textbox', { name: 'Title' }).fill(TASK_TITLE);
  });
});
```

**Why?**
- ✅ Easy to modify test parameters
- ✅ Prevents conflicts (timestamp = unique data)
- ✅ Reusable across test variations
- ✅ Clear what the test is working with

---

### **PHASE 3: Authentication** 🔐

**REMOVE hard-coded login flow:**

```typescript
// ❌ BEFORE (codegen)
await page.goto("http://localhost:5173/login");
await page.getByRole("textbox", { name: "Email" }).click();
await page.getByRole("textbox", { name: "Email" }).fill("manager@fairprice.com");
await page.getByRole("textbox", { name: "Email" }).press("Tab");
await page.getByRole("textbox", { name: "Password" }).fill("spm123");
await page.getByRole("textbox", { name: "Password" }).press("Enter");
await page.getByRole("button", { name: "Continue" }).click();

// ✅ AFTER (production)
test.use({
  storageState: AUTH_PATHS.manager, // Cached authentication
});

test('...', async ({ page }) => {
  await page.goto('/board'); // Relative path, no full URL
  await page.waitForLoadState('domcontentloaded');
});
```

**Auth options:**
- `AUTH_PATHS.manager` - Manager role
- `AUTH_PATHS.staff` - Staff role
- `AUTH_PATHS.hr` - HR/Admin role

---

### **PHASE 4: Simplify Interactions** ⚡

**Step 1: Remove redundant clicks and presses**

```typescript
// ❌ BEFORE (codegen does too much)
await page.getByRole("textbox", { name: "Email" }).click();
await page.getByRole("textbox", { name: "Email" }).fill("test@test.com");
await page.getByRole("textbox", { name: "Email" }).press("Tab");

// ✅ AFTER (simplified)
await page.getByRole("textbox", { name: "Email" }).fill("test@test.com");
```

**Why?** `.fill()` already focuses the element. Tab press is only needed for special cases.

---

**Step 2: Store selectors in variables**

```typescript
// ❌ BEFORE (repeated selectors)
await page.getByRole("button", { name: "Create" }).click();
if (await page.getByRole("button", { name: "Create" }).isVisible()) {
  await page.getByRole("button", { name: "Create" }).click();
}

// ✅ AFTER (store once, use multiple times)
const createButton = page.getByRole("button", { name: "Create" });
await createButton.click();
if (await createButton.isVisible()) {
  await createButton.click();
}
```

**Why?** Faster, more readable, easier to update selectors.

---

### **PHASE 5: Add Explicit Waits** ⏳

**Rule: Every interaction needs a wait**

```typescript
// ❌ BEFORE (no waits - flaky!)
await page.getByRole("button", { name: "＋" }).click();
await page.getByRole("textbox", { name: "Title" }).fill(TASK_TITLE);

// ✅ AFTER (explicit waits)
const addButton = page.getByRole("button", { name: "＋" });
await addButton.waitFor({ state: 'visible' }); // Wait for button to appear
await addButton.click();
await page.waitForTimeout(500); // Wait for modal animation

const titleField = page.getByRole("textbox", { name: "Title" });
await titleField.waitFor({ state: 'visible' }); // Wait for input to appear
await titleField.fill(TASK_TITLE);
```

**Common wait scenarios:**

| Scenario | Wait Strategy |
|----------|--------------|
| Page navigation | `await page.waitForLoadState('domcontentloaded')` |
| Modal opens | `await page.waitForTimeout(500)` + `page.getByRole('dialog')` |
| Modal closes | `await page.getByRole('dialog').waitFor({ state: 'hidden' })` |
| Element visible | `await element.waitFor({ state: 'visible' })` |
| Element clickable | `await expect(element).toBeEnabled()` |
| API response | Use specific selector for result instead of `networkidle` |

**Why?** Prevents "element not found" or "element not clickable" errors.

---

### **PHASE 6: Organize with Steps & Logging** 📝

**Break into logical steps with clear comments:**

```typescript
test('Create and delete a task', async ({ page }) => {
  console.log(`\n🚀 Creating task: "${TASK_TITLE}"`);

  // Step 1: Navigate to task board
  await page.goto('/board');
  await page.waitForLoadState('domcontentloaded');
  console.log('   ✓ Navigated to /board');

  // Step 2: Open create form
  const addButton = page.getByRole('button', { name: '＋' });
  await addButton.waitFor({ state: 'visible' });
  await addButton.click();
  await page.waitForTimeout(500);
  console.log('   ✓ Clicked "+ New" button');

  // Step 3: Fill form fields
  await page.getByRole('textbox', { name: 'Title' }).fill(TASK_TITLE);
  console.log('   ✓ Filled task title');

  await page.getByRole('textbox', { name: 'Description' }).fill(TASK_DESCRIPTION);
  console.log('   ✓ Filled task description');

  // Step 4: Submit form
  const createButton = page.getByRole('button', { name: 'Create Task' });
  await expect(createButton).toBeEnabled({ timeout: 2000 });
  await createButton.click();
  console.log('   ✓ Clicked "Create Task"');

  // Step 5: Verify success
  await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 5000 });
  console.log('   ✓ Modal closed');

  const taskCard = page.getByText(TASK_TITLE);
  await expect(taskCard).toBeVisible({ timeout: 3000 });
  console.log('   ✅ Task created and visible in task board!');
});
```

**Benefits:**
- 📖 Easy to read and follow
- 🐛 Easy to debug (logs show where it failed)
- 🔄 Easy to copy-paste to similar tests
- 🧠 Future devs know exactly what each step does

---

### **PHASE 7: Handle Form Interactions** 📋

**For dropdowns/comboboxes:**

```typescript
// ❌ BEFORE (just clicks)
await page.getByRole("combobox").filter({ hasText: "Select project" }).click();
await page.getByRole("option", { name: "Personal Tasks" }).click();

// ✅ AFTER (with waits and verification)
const projectSelect = page.getByRole("combobox").filter({ hasText: "Select project" });
await projectSelect.click();
await page.waitForTimeout(300); // Wait for dropdown animation

const option = page.getByRole("option", { name: PROJECT_NAME });
await option.waitFor({ state: 'visible' });
await option.click();
console.log(`✓ Selected project: ${PROJECT_NAME}`);
```

---

**For multiple similar interactions (priority, tags, date):**

```typescript
// ✅ GOOD - Store selectors and use constants
const prioritySelect = page.getByRole('combobox').filter({ hasText: '1' });
await prioritySelect.click();
await page.getByRole('option', { name: TASK_PRIORITY }).click();
console.log(`✓ Set priority to: ${TASK_PRIORITY}`);

const tagsInput = page.getByRole('textbox', { name: 'Tags (comma-separated)' });
await tagsInput.fill(TASK_TAGS);
console.log(`✓ Added tags: ${TASK_TAGS}`);

const dateInput = page.getByRole('textbox', { name: 'Due Date' });
await dateInput.fill(TASK_DUE_DATE);
console.log(`✓ Set due date to: ${TASK_DUE_DATE}`);
```

---

### **PHASE 8: Verify Success** ✅

**CRITICAL: Always add assertions**

```typescript
// ❌ BEFORE (no verification - how do we know it worked?)
await page.getByRole("button", { name: "Create" }).click();
// Test just ends... did it work?

// ✅ AFTER (explicit verification)
const createButton = page.getByRole("button", { name: "Create" });
await expect(createButton).toBeEnabled({ timeout: 2000 }); // Button is ready
await createButton.click();

// Wait for modal to close (action completed)
await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 5000 });

// Verify the created item appears
const taskCard = page.getByText(TASK_TITLE);
await expect(taskCard).toBeVisible({ timeout: 3000 });
console.log('   ✅ Task created successfully!');
```

**Verification types:**

| What to verify | How |
|---|---|
| Item created | `expect(page.getByText(TITLE)).toBeVisible()` |
| Item deleted | `expect(page.getByText(TITLE)).toHaveCount(0)` |
| Modal closed | `await page.getByRole('dialog').waitFor({ state: 'hidden' })` |
| Message appears | `expect(page.getByText(/success/i)).toBeVisible()` |
| URL changed | `expect(page).toHaveURL('/tasks')` |
| Redirect happened | `await page.waitForNavigation()` |

---

## 🎯 Real-World Example: DELETE TASK

If someone asks you to create a DELETE TASK test from codegen:

### **Raw Codegen Output:**
```typescript
test("test", async ({ page }) => {
  // [login codegen]
  await page.goto("http://localhost:5173/login");
  // ... login steps
  
  // [navigate to task]
  await page.getByRole("heading", { name: "My Task" }).click();
  
  // [delete task]
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
});
```

### **After Conversion (Following This Guide):**

```typescript
import { test, expect } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';

/**
 * Task Deletion Test
 * - Creates a test task
 * - Deletes it
 * - Verifies it's removed from task board
 */
test.describe('Task Deletion', () => {
  test.use({
    storageState: AUTH_PATHS.manager,
  });

  const timestamp = Date.now();
  const TASK_TITLE = `Delete Test Task ${timestamp}`;

  test('delete task', async ({ page }) => {
    console.log(`\n🚀 Testing task deletion: "${TASK_TITLE}"`);

    // SETUP: First create a task to delete
    await page.goto('/board');
    await page.waitForLoadState('domcontentloaded');
    console.log('   ✓ Navigated to board');

    // Create task (reuse logic)
    const addButton = page.getByRole('button', { name: '＋' });
    await addButton.waitFor({ state: 'visible' });
    await addButton.click();
    await page.waitForTimeout(500);

    await page.getByRole('textbox', { name: 'Title' }).fill(TASK_TITLE);
    const createButton = page.getByRole('button', { name: 'Create Task' });
    await createButton.click();
    await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 5000 });
    console.log('   ✓ Created task');

    // MAIN TEST: Delete the task
    console.log(`\n🗑️  Deleting task: "${TASK_TITLE}"`);

    // Step 1: Find and click the task
    const taskCard = page.getByText(TASK_TITLE);
    await taskCard.waitFor({ state: 'visible' });
    await taskCard.click();
    console.log('   ✓ Opened task');

    // Step 2: Click delete button
    const deleteButton = page.getByRole('button', { name: /delete|remove/i });
    await deleteButton.waitFor({ state: 'visible' });
    await deleteButton.click();
    console.log('   ✓ Clicked delete');

    // Step 3: Confirm deletion
    const confirmButton = page.getByRole('button', { name: /confirm|yes|delete/i }).nth(1);
    if (await confirmButton.isVisible()) {
      await confirmButton.click();
      console.log('   ✓ Confirmed deletion');
    }

    // Step 4: Verify deletion
    await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 5000 });
    const deletedTask = page.getByText(TASK_TITLE);
    await expect(deletedTask).toHaveCount(0, { timeout: 3000 });
    console.log('   ✅ Task deleted successfully!');
  });
});
```

**Key conversions applied:**
- ✅ Structured with `test.describe()` and descriptive name
- ✅ Used `AUTH_PATHS.manager` (no hard-coded login)
- ✅ Extracted constants (`TASK_TITLE` with timestamp)
- ✅ Added explicit waits before every interaction
- ✅ Stored selectors in variables
- ✅ Added step-by-step console logs
- ✅ Added verification assertions at end
- ✅ Removed redundant clicks/presses

---

## 📋 Conversion Checklist

When converting ANY codegen to test, verify:

- [ ] Wrapped in `test.describe()` with meaningful name
- [ ] Has JSDoc comment explaining what's tested
- [ ] All test data centralized at top as constants
- [ ] Uses `AUTH_PATHS.manager|staff|hr` (no hard-coded login)
- [ ] Uses relative paths (e.g., `/board` not `http://localhost:5173/board`)
- [ ] Page loads verified with `waitForLoadState('domcontentloaded')`
- [ ] Every interaction has explicit wait (`waitFor`, `isEnabled`, etc.)
- [ ] Redundant `.click()` + `.press()` removed
- [ ] Selectors stored in variables (not repeated)
- [ ] Step-by-step console logs with emojis
- [ ] Form submission verified (modal closes, button enabled, etc.)
- [ ] Success verified with assertions (`expect().toBeVisible()`, etc.)
- [ ] Timeouts are reasonable (3-5 seconds for UI)
- [ ] Test is self-documenting (future devs understand it)

---

## 🚀 Testing Your Converted Test

**Run the test with browser visible:**
```bash
bunx playwright test your-test.spec.ts --headed
```

**Run with debug mode:**
```bash
bunx playwright test your-test.spec.ts --headed --debug
```

**Run with UI (see detailed steps):**
```bash
bunx playwright test --ui
```

---

## 💡 Pro Tips

1. **Use semantic selectors:** `getByRole()` > `getByLabel()` > `getByPlaceholder()` > `getByText()` > CSS selectors
2. **Filter when needed:** `getByRole('option').filter({ hasText: 'value' })`
3. **Use regex for dynamic text:** `getByText(/create|add/i)` matches "Create", "Add", etc.
4. **Store complex selectors:** Avoid repeating long filter chains
5. **Use timestamps for data:** Prevents test data conflicts
6. **Log frequently:** Makes debugging 10x easier
7. **Test one thing:** Each test should verify one feature
8. **Verify before and after:** Check preconditions and results

---

## ❌ Common Mistakes to Avoid

| Mistake | ❌ Bad | ✅ Good |
|---------|--------|---------|
| Hard-coded data | `fill("My Task")` | `fill(TASK_TITLE)` |
| No waits | `click(); fill()` | `waitFor(); click(); fill()` |
| Full URLs | `goto("http://localhost:5173/tasks")` | `goto("/tasks")` |
| Hard-coded login | Login code in every test | Use `AUTH_PATHS` once |
| No assertions | Test just runs | `expect().toBeVisible()` |
| Fragile selectors | nth index: `.nth(5)` | Use `filter()`, `getByRole()` |
| No logging | Silent execution | Console.log at each step |
| Long tests | 100+ lines | Break into focused steps |

---

## 📚 For LLMs Using This Guide

If you're an LLM converting codegen:

1. **Always ask:** What's the feature being tested?
2. **Always extract:** Hard-coded values → Constants at top
3. **Always remove:** Hard-coded login → Use `AUTH_PATHS`
4. **Always add:** Waits, logs, assertions
5. **Always verify:** Follow the checklist before submitting

Example prompt for LLM:
```
I have Playwright codegen for [FEATURE]. Convert to production test following:
- Structure: test.describe() with meaningful name
- Auth: Use AUTH_PATHS.manager (don't hard-code login)
- Data: Extract constants with timestamps
- Waits: Add explicit waits before every interaction
- Logs: Step-by-step console logs with emojis
- Verify: Assert the result at the end
- Reference: Follow the pattern in create-task.spec.ts
```

---

## 🔗 References

- **Example Test:** `frontend/playwright/tests/create-task.spec.ts`
- **Playwright Docs:** https://playwright.dev/docs/intro
- **Selectors Guide:** https://playwright.dev/docs/locators
- **Best Practices:** https://playwright.dev/docs/best-practices
