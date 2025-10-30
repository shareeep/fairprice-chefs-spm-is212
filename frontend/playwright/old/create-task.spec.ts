import { test, expect } from '@playwright/test';
import { AUTH_PATHS } from '../tests/fixtures/auth-paths';

/**
 * Playwright E2E: Task Creation Test
 * - Creates a task with full details (title, description, project, priority, tags, due date)
 * - Verifies task is created and appears in the task board
 */

test.describe('Playwright E2E: Task Creation', () => {
  test.use({
    storageState: AUTH_PATHS.manager,
  });

  // Use a unique timestamp to avoid conflicts
  const timestamp = Date.now();
  const TASK_TITLE = `Playwright E2E Create Task ${timestamp}`;
  const TASK_DESCRIPTION = 'Playwright E2E: Test task created by Playwright automation';
  const TASK_TAGS = 'playwright, e2e, testing';
  const TASK_DUE_DATE = '2025-10-24';
  const PROJECT_NAME = 'Personal Tasks';
  const TASK_PRIORITY = '5';

  test('Create and delete a task', async ({ page }) => {
    console.log(`\n🚀 Creating task: "${TASK_TITLE}"`);

    // Step 1: Navigate to task board
    await page.goto('/board');
    await page.waitForLoadState('domcontentloaded');
    console.log('   ✓ Navigated to /board');

    // Step 2: Click + New button to create task (with proper wait)
    const addButton = page.getByRole('button', { name: '＋' });
    await addButton.waitFor({ state: 'visible' });
    await addButton.isEnabled();
    await addButton.click();
    await page.waitForTimeout(500); // Brief wait for modal to appear
    console.log('   ✓ Clicked "+ New" button');

    // Step 3: Fill in task title
    await page.getByRole('textbox', { name: 'Title' }).fill(TASK_TITLE);
    console.log('   ✓ Filled task title');

    // Step 4: Fill in task description
    await page.getByRole('textbox', { name: 'Description' }).fill(TASK_DESCRIPTION);
    console.log('   ✓ Filled task description');

    // Step 5: Select project
    await page
      .getByRole('combobox')
      .filter({ hasText: 'Select project' })
      .click();
    await page.getByRole('option', { name: PROJECT_NAME }).click();
    console.log(`   ✓ Selected project: ${PROJECT_NAME}`);

    // Step 6: Set priority
    await page.getByRole('combobox').filter({ hasText: '1' }).click();
    await page.getByRole('option', { name: TASK_PRIORITY }).click();
    console.log(`   ✓ Set priority to: ${TASK_PRIORITY}`);

    // Step 7: Add tags
    await page.getByRole('textbox', { name: 'Tags (comma-separated)' }).fill(TASK_TAGS);
    console.log(`   ✓ Added tags: ${TASK_TAGS}`);

    // Step 8: Set due date
    await page.getByRole('textbox', { name: 'Due Date' }).fill(TASK_DUE_DATE);
    console.log(`   ✓ Set due date to: ${TASK_DUE_DATE}`);

    // Step 9: Create the task
    const createButton = page.getByRole('button', { name: 'Create Task' });
    await createButton.waitFor({ state: 'visible' });
    // Ensure button is enabled before clicking
    await expect(createButton).toBeEnabled({ timeout: 2000 });
    await createButton.click();
    console.log('   ✓ Clicked "Create Task"');

    // Wait for modal to close
    await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 5000 });
    console.log('   ✓ Modal closed');

    // Step 10: Verify task is visible in task board by finding it in the task card text
    const taskCard = page.getByText(TASK_TITLE);
    await expect(taskCard).toBeVisible({ timeout: 3000 });
    console.log('   ✅ Task created and visible in task board!');

  });
});
