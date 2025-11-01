import { test, expect, Page } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';

/**
 * Playwright E2E: Task Lifecycle Test
 * - Creates a task with basic details
 * - Edits the task title and description
 * - Deletes the task and verifies it's gone
 */

test.describe('Playwright E2E: Task Lifecycle - Create, Edit, Delete', () => {
  test.use({
    storageState: AUTH_PATHS.manager,
  });

  // Use a unique timestamp to avoid conflicts
  const timestamp = Date.now();
  const TASK_TITLE = `Playwright E2E Task ${timestamp}`;
  const TASK_DESCRIPTION = 'Playwright E2E: Original task description for lifecycle test';
  const EDITED_TITLE = `Playwright E2E Task Edited ${timestamp}`;
  const EDITED_DESCRIPTION = 'Playwright E2E: Updated task description for lifecycle test';
  const PROJECT_NAME = 'Personal Tasks';
  const TASK_DUE_DATE = '2025-11-15';
  const TASK_TAGS = 'playwright, e2e, testing';

  // ==========================================
  // HELPER FUNCTIONS
  // ==========================================

  async function navigateToBoard(page: Page) {
    console.log('   → Navigating to task board');
    await page.goto('/board');
    await page.waitForLoadState('domcontentloaded');
    console.log('   ✓ Navigated to /board');
  }

  async function createTask(page: Page, title: string, description: string) {
    console.log(`\n   → Opening create task dialog`);

    const addButton = page.getByRole('button', { name: '＋' });
    await addButton.waitFor({ state: 'visible' });
    await addButton.click();
    console.log('   ✓ Clicked "+ New" button');

    await page.waitForTimeout(500); // Brief wait for modal to appear

    console.log(`   → Filling task form`);

    // Fill title
    await page.getByRole('textbox', { name: 'Title' }).fill(title);
    console.log('   ✓ Filled task title');

    // Fill description
    await page.getByRole('textbox', { name: 'Description' }).fill(description);
    console.log('   ✓ Filled task description');

    // Select project
    await page
      .getByRole('combobox')
      .filter({ hasText: 'Select project' })
      .click();
    await page.getByRole('option', { name: PROJECT_NAME }).click();
    console.log(`   ✓ Selected project: ${PROJECT_NAME}`);

    console.log(`   → Setting due date`);

    // Set due date
    await page.getByRole('textbox', { name: 'Due Date' }).fill(TASK_DUE_DATE);
    console.log(`   ✓ Set due date to: ${TASK_DUE_DATE}`);

    console.log(`   → Adding tags`);

    // Add tags
    await page.getByRole('textbox', { name: 'Tags (comma-separated)' }).fill(TASK_TAGS);
    console.log(`   ✓ Added tags: ${TASK_TAGS}`);

    console.log(`   → Submitting task creation`);

    // Create the task
    const createButton = page.getByRole('button', { name: 'Create Task' });
    await createButton.waitFor({ state: 'visible' });
    await expect(createButton).toBeEnabled({ timeout: 2000 });
    await createButton.click();
    console.log('   ✓ Clicked "Create Task"');

    // Wait for modal to close
    await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 5000 });
    console.log('   ✓ Dialog closed');

    // Verify task is visible by title
    await expect(page.getByText(title).first()).toBeVisible({ timeout: 3000 });
    console.log('   ✅ Task created successfully!');
  }

  async function editTask(page: Page, oldTitle: string, newTitle: string, newDescription: string) {
    console.log(`\n   → Opening task for editing`);

    // Find and click the task to open details
    const taskCard = page.getByText(oldTitle).first();
    await taskCard.click();
    console.log('   ✓ Opened task details');

    await page.waitForTimeout(500); // Wait for dialog to open

    // Verify dialog is visible
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 3000 });
    console.log('   ✓ Task details dialog appeared');

    console.log(`   → Clicking Edit button`);

    // Click the Edit button within the dialog
    const editButton = page.getByRole('dialog').getByRole('button', { name: 'Edit', exact: true });
    await editButton.waitFor({ state: 'visible', timeout: 3000 });
    await editButton.click();
    console.log('   ✓ Clicked Edit button');

    await page.waitForTimeout(500); // Wait for edit mode to activate

    console.log(`   → Updating task form`);

    // Edit title
    const titleField = page.getByRole('textbox', { name: 'Title' });
    await titleField.clear();
    await titleField.fill(newTitle);
    console.log('   ✓ Updated task title');

    // Edit description
    const descField = page.getByRole('textbox', { name: 'Description' });
    await descField.clear();
    await descField.fill(newDescription);
    console.log('   ✓ Updated task description');

    console.log(`   → Saving task details`);

    // Click "Save Changes" button within the dialog
    const saveChangesButton = page.getByRole('button', { name: 'Save Changes' });
    await saveChangesButton.waitFor({ state: 'visible', timeout: 3000 });
    await saveChangesButton.click();
    console.log('   ✓ Clicked "Save Changes" button');
    
    await page.waitForTimeout(500); // Wait for save to complete

    // Wait a bit for any pending changes
    await page.waitForTimeout(1000);

    console.log(`   → Closing task modal`);

    // Verify new title is visible (use .first() to avoid toast notification conflict)
    await expect(page.getByText(newTitle).first()).toBeVisible({ timeout: 3000 });
    console.log('   ✅ Task edited successfully!');
  }

  async function deleteTask(page: Page, taskTitle: string) {
    console.log(`\n   → Clicking delete button for task: "${taskTitle}"`);

    // Find the task card by title and click its Delete button using Playwright best practices
    // Filter to get the specific task, then find the Delete button within that task
    await page
      .getByRole('button')
      .filter({ hasText: taskTitle })
      .getByRole('button', { name: 'Delete', exact: true })
      .click();
    console.log('   ✓ Clicked delete button');

    // Wait for confirmation dialog if present
    const confirmButton = page.getByRole('button', { name: 'Yes, Delete' });
    if (await confirmButton.isVisible({ timeout: 2000 }).catch(() => false)) {
      await confirmButton.click();
      console.log('   ✓ Confirmed deletion');
    }

    // Verify task is deleted - check only in main task board area (excludes toast notifications)
    await expect(page.locator('main').getByText(taskTitle)).toHaveCount(0, { timeout: 3000 });
    console.log('   ✅ Task deleted successfully!');
  }

  // ==========================================
  // MAIN TEST
  // ==========================================

  test('Playwright E2E: Create, edit, and delete a task', async ({ page, browserName }) => {
    // Skip if not chromium
    test.skip(browserName !== 'chromium', 'This test only runs on Chromium');

    console.log(`\n🚀 Starting Playwright E2E task lifecycle test\n`);

    // STEP 1: Navigate to board
    console.log('📍 STEP 1: Navigate to Task Board');
    await navigateToBoard(page);

    // STEP 2: Create task
    console.log(`\n📝 STEP 2: Create Task`);
    console.log(`   Task: "${TASK_TITLE}"`);
    await createTask(page, TASK_TITLE, TASK_DESCRIPTION);

    // STEP 3: Edit task
    console.log(`\n✏️  STEP 3: Edit Task`);
    console.log(`   New title: "${EDITED_TITLE}"`);
    await editTask(page, TASK_TITLE, EDITED_TITLE, EDITED_DESCRIPTION);

    // STEP 4: Delete task
    console.log(`\n🗑️  STEP 4: Delete Task`);
    await deleteTask(page, EDITED_TITLE);

    console.log('\n🎉 Task lifecycle test completed!\n');
  });
});
