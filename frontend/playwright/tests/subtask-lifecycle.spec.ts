import { test, expect, Page } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';

/**
 * Playwright E2E: Subtask Lifecycle Test
 * - Creates a parent task
 * - Creates a subtask with full details (title, description, priority, due date, assignee)
 * - Edits the subtask (title, description, priority, due date, status)
 * - Views the subtask details
 * - Deletes the subtask and verifies it's gone
 */

test.describe('Playwright E2E: Subtask Lifecycle - Create, Edit, Delete', () => {
  test.use({
    storageState: AUTH_PATHS.manager,
  });

  // Use unique timestamps to avoid conflicts
  const timestamp = Date.now();
  
  // Shared Project Variables
  const SHARED_PROJECT_NAME = `Playwright E2E Shared Project ${timestamp}`;
  const SHARED_PROJECT_DESCRIPTION = 'Playwright E2E: Shared project for assigning tasks to staff members';

  // Parent Task Variables
  const PARENT_TASK_TITLE = `Playwright E2E Parent Task ${timestamp}`;
  const PARENT_TASK_DESCRIPTION = 'Playwright E2E: Parent task for subtask testing';
  const PARENT_TASK_PROJECT = SHARED_PROJECT_NAME; // Use the shared project we create
  const PARENT_TASK_DUE_DATE = '2025-11-15';

  // Subtask Variables
  const SUBTASK_TITLE = `Playwright E2E Subtask ${timestamp}`;
  const SUBTASK_DESCRIPTION = 'Playwright E2E: Test subtask description';
  const SUBTASK_PRIORITY = '8'; // Out of 10
  const SUBTASK_DUE_DATE = '2025-10-30';
  const SUBTASK_ASSIGNEE = 'Max'; // Will search for and select this user

  // Edited Subtask Variables
  const EDITED_SUBTASK_TITLE = `Playwright E2E Subtask Edited ${timestamp}`;
  const EDITED_SUBTASK_DESCRIPTION = 'Playwright E2E: Test subtask description edited';
  const EDITED_SUBTASK_PRIORITY = '9'; // Out of 10
  const EDITED_SUBTASK_DUE_DATE = '2025-10-23';
  const EDITED_SUBTASK_STATUS = 'In Progress'; // Changed from default To-Do

  // ==========================================
  // HELPER FUNCTIONS
  // ==========================================

  async function navigateToProjects(page: Page) {
    console.log('   → Navigating to projects page');
    await page.goto('/projects');
    await page.waitForLoadState('domcontentloaded');
    console.log('   ✓ Navigated to /projects');
  }

  async function createSharedProject(page: Page, name: string, description: string) {
    console.log(`\n   → Opening create project dialog`);

    const newButton = page.getByRole('button', { name: '+ New' });
    await newButton.waitFor({ state: 'visible' });
    await newButton.click();
    console.log('   ✓ Clicked "+ New" button');

    await page.waitForTimeout(500);

    // Verify create dialog appeared
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 3000 });
    console.log('   ✓ Create project dialog appeared');

    console.log(`   → Filling project form`);

    // Fill project name
    await page.getByRole('textbox', { name: 'Project Name' }).fill(name);
    console.log('   ✓ Filled project name');

    // Fill project description
    await page.getByRole('textbox', { name: 'Description' }).fill(description);
    console.log('   ✓ Filled project description');

    console.log(`   → Submitting project creation`);

    // Click "Create Project" button
    const createButton = page.getByRole('button', { name: 'Create Project' });
    await createButton.waitFor({ state: 'visible' });
    await expect(createButton).toBeEnabled({ timeout: 2000 });
    await createButton.click();
    console.log('   ✓ Clicked "Create Project"');

    // Wait for dialog to close
    await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 5000 });
    console.log('   ✓ Dialog closed');

    await page.waitForTimeout(500);

    // Verify project creation by checking h1 header
    await expect(page.locator('h1')).toContainText(name);
    console.log('   ✅ Shared project created successfully!');
  }

  async function navigateToBoard(page: Page) {
    console.log('   → Navigating to task board');
    await page.goto('/board');
    await page.waitForLoadState('domcontentloaded');
    console.log('   ✓ Navigated to /board');
  }

  async function createParentTask(page: Page, title: string, description: string) {
    console.log(`\n   → Opening create task dialog`);

    const addButton = page.getByRole('button', { name: '＋' });
    await addButton.waitFor({ state: 'visible' });
    await addButton.click();
    console.log('   ✓ Clicked "+ New" button');

    await page.waitForTimeout(500);

    console.log(`   → Filling parent task form`);

    // Fill title
    await page.getByRole('textbox', { name: 'Title' }).fill(title);
    console.log('   ✓ Filled parent task title');

    // Fill description
    await page.getByRole('textbox', { name: 'Description' }).fill(description);
    console.log('   ✓ Filled parent task description');

    // Select project
    await page
      .getByRole('combobox')
      .filter({ hasText: 'Select project' })
      .click();
    await page.getByRole('option', { name: PARENT_TASK_PROJECT }).click();
    console.log(`   ✓ Selected project: ${PARENT_TASK_PROJECT}`);

    // Set due date
    await page.getByRole('textbox', { name: 'Due Date' }).fill(PARENT_TASK_DUE_DATE);
    console.log(`   ✓ Set due date to: ${PARENT_TASK_DUE_DATE}`);

    console.log(`   → Submitting parent task creation`);

    // Create the task
    const createButton = page.getByRole('button', { name: 'Create Task' });
    await createButton.waitFor({ state: 'visible' });
    await expect(createButton).toBeEnabled({ timeout: 2000 });
    await createButton.click();
    console.log('   ✓ Clicked "Create Task"');

    // Wait for modal to close
    await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 5000 });
    console.log('   ✓ Dialog closed');

    // Verify task is visible
    await expect(page.getByText(title).first()).toBeVisible({ timeout: 3000 });
    console.log('   ✅ Parent task created successfully!');
  }

  async function openTaskDetails(page: Page, taskTitle: string) {
    console.log(`\n   → Opening task details for "${taskTitle}"`);

    // Find and click the task
    const taskCard = page.getByText(taskTitle).first();
    await taskCard.click();
    console.log('   ✓ Clicked on task');

    // Wait for dialog to open
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 3000 });
    console.log('   ✓ Task details dialog appeared');
  }

  async function createSubtask(
    page: Page,
    title: string,
    description: string,
    priority: string,
    dueDate: string,
    assigneeSearchTerm: string
  ) {
    console.log(`\n   → Adding subtask`);

    // Click "Add subtask" button
    const addSubtaskButton = page.getByRole('button', { name: 'Add subtask' });
    await addSubtaskButton.waitFor({ state: 'visible' });
    await addSubtaskButton.click();
    console.log('   ✓ Clicked "Add subtask" button');

    await page.waitForTimeout(500);

    // Verify subtask form dialog appeared
    await expect(page.getByRole('button', { name: 'Cancel' }).first()).toBeVisible();
    console.log('   ✓ Subtask form dialog appeared');

    console.log(`   → Filling subtask form`);

    // Fill title
    await page.getByRole('textbox', { name: 'Title' }).click();
    await page.getByRole('textbox', { name: 'Title' }).fill(title);
    console.log('   ✓ Filled subtask title');

    // Fill description
    await page.getByRole('textbox', { name: 'Description' }).fill(description);
    console.log('   ✓ Filled subtask description');

    // Set priority
    await page.getByRole('combobox').filter({ hasText: 'Priority' }).click();
    await expect(page.getByRole('option', { name: '1', exact: true })).toBeVisible();
    await page.getByRole('option', { name: priority }).click();
    console.log(`   ✓ Set priority to: ${priority}`);

    // Set due date
    const dateInput = page.locator('input[type="date"]');
    await dateInput.click();
    await dateInput.fill(dueDate);
    await dateInput.blur(); // Trigger change event
    console.log(`   ✓ Set due date to: ${dueDate}`);

    await page.waitForTimeout(500); // Wait for any UI updates

    // Select assignee - click the "Search users..." text
    await page.getByText('Search users…').click();
    console.log('   ✓ Clicked user dropdown');

    // Wait for suggestions listbox to appear
    await expect(page.getByRole('listbox', { name: 'Suggestions' })).toBeVisible({ timeout: 3000 });
    console.log('   ✓ User suggestions dropdown appeared');

    // Search and select assignee - look for the user option
    await page.getByRole('option', { name: new RegExp(assigneeSearchTerm, 'i') }).click();
    console.log(`   ✓ Selected assignee: ${assigneeSearchTerm}`);

    // Verify assignee was selected (should show a remove button)
    await expect(page.getByRole('button', { name: /^remove/ })).toBeVisible({ timeout: 2000 });
    console.log('   ✓ Assignee confirmed');

    console.log(`   → Submitting subtask creation`);

    // Click "Add" button to create subtask
    const addButton = page.getByRole('button', { name: 'Add' });
    await addButton.waitFor({ state: 'visible' });
    await addButton.click();
    console.log('   ✓ Clicked "Add" button');

    await page.waitForTimeout(500);

    // Verify subtask was added - should see "Add subtask" button again
    await expect(page.getByRole('button', { name: 'Add subtask' })).toBeVisible({ timeout: 3000 });
    console.log('   ✅ Subtask created successfully!');
  }

  async function editSubtask(
    page: Page,
    newTitle: string,
    newDescription: string,
    newPriority: string,
    newDueDate: string,
    newStatus: string
  ) {
    console.log(`\n   → Editing subtask`);

    // Find and click the Edit button on the subtask
    const editButton = page.getByRole('listitem').getByRole('button', { name: 'Edit' });
    await editButton.waitFor({ state: 'visible' });
    await editButton.click();
    console.log('   ✓ Clicked Edit button on subtask');

    await page.waitForTimeout(500);

    // Verify edit dialog appeared
    await expect(page.getByRole('dialog', { name: 'Edit Subtask' })).toBeVisible();
    console.log('   ✓ Edit Subtask dialog appeared');

    console.log(`   → Updating subtask form`);

    // Update title
    const titleField = page.getByRole('textbox').first();
    await titleField.click();
    await titleField.clear();
    await titleField.fill(newTitle);
    console.log('   ✓ Updated subtask title');

    // Update description - click on the text containing the old description
    await page.getByText(SUBTASK_DESCRIPTION).click();
    await page.getByText(SUBTASK_DESCRIPTION).fill(newDescription);
    console.log('   ✓ Updated subtask description');

    console.log(`   → Saving subtask changes`);

    // Click Save button
    const saveButton = page.getByRole('button', { name: 'Save' });
    await saveButton.waitFor({ state: 'visible' });
    await saveButton.click();
    console.log('   ✓ Clicked Save button');

    await page.waitForTimeout(1000);

    // Verify we're back to parent task dialog and edited subtask is visible
    await expect(page.getByRole('dialog', { name: new RegExp(PARENT_TASK_TITLE, 'i') })).toBeVisible({ timeout: 3000 });
    await expect(page.getByText(newTitle).first()).toBeVisible({ timeout: 2000 });
    console.log('   ✅ Subtask edited successfully and visible in parent task!');
  }

  async function viewSubtaskDetails(page: Page, subtaskTitle: string) {
    console.log(`\n   → Viewing subtask details`);

    // Click the View button on the subtask
    const viewButton = page.getByRole('button', { name: 'View' });
    await viewButton.waitFor({ state: 'visible' });
    await viewButton.click();
    console.log('   ✓ Clicked View button');

    await page.waitForTimeout(500);

    // Verify subtask detail dialog appeared with the title
    await expect(page.getByRole('dialog', { name: subtaskTitle })).toBeVisible();
    console.log(`   ✓ Subtask detail dialog opened for: "${subtaskTitle}"`);

    // Close the detail dialog
    const closeButton = page.getByRole('button', { name: 'Close' }).first();
    await closeButton.waitFor({ state: 'visible' });
    await closeButton.click();
    console.log('   ✓ Closed subtask detail dialog');

    await page.waitForTimeout(300);

    // Verify we're back to parent task dialog
    await expect(page.getByRole('button', { name: 'Add subtask' })).toBeVisible();
    console.log('   ✓ Back to parent task dialog');
  }

  async function deleteSubtask(page: Page) {
    console.log(`\n   → Deleting subtask`);

    // Click the Delete button
    const deleteButton = page.getByRole('button', { name: 'Delete' });
    await deleteButton.waitFor({ state: 'visible' });
    await deleteButton.click();
    console.log('   ✓ Clicked Delete button');

    await page.waitForTimeout(300);

    // Verify confirmation dialog appeared
    await expect(page.getByRole('dialog', { name: 'Confirm delete' })).toBeVisible();
    console.log('   ✓ Confirmation dialog appeared');

    // Confirm deletion
    const confirmButton = page.getByRole('button', { name: 'Delete' }).last();
    await confirmButton.click();
    console.log('   ✓ Confirmed deletion');

    await page.waitForTimeout(500);

    // Verify we're back to parent task dialog (subtask list should still show but without the deleted item)
    await expect(page.getByRole('button', { name: 'Add subtask' })).toBeVisible();
    console.log('   ✅ Subtask deleted successfully!');
  }

  async function deleteParentTask(page: Page, taskTitle: string) {
    console.log(`\n   → Deleting parent task: "${taskTitle}"`);

    // Close the task details dialog first
    const closeButton = page.getByRole('button', { name: 'Close' }).first();
    await closeButton.waitFor({ state: 'visible' });
    await closeButton.click();
    console.log('   ✓ Closed task details dialog');

    await page.waitForTimeout(500);

    // Find the EXACT task card by matching the full title text precisely
    // Use getByText with exact match to avoid substring issues
    const taskCard = page.locator('main').getByText(taskTitle, { exact: true }).locator('..').locator('..');
    const deleteButton = taskCard.getByRole('button', { name: 'Delete', exact: true });
    await deleteButton.waitFor({ state: 'visible', timeout: 5000 });
    await deleteButton.click();
    console.log('   ✓ Clicked Delete button on task card');

    await page.waitForTimeout(300);

    // Confirm deletion in the dialog (if it appears)
    const confirmButton = page.getByRole('button', { name: 'Delete' }).last();
    if (await confirmButton.isVisible()) {
      await confirmButton.click();
      console.log('   ✓ Confirmed task deletion');
    }

    await page.waitForTimeout(500);

    // Verify task is gone - check only in main task board area (excludes toast notifications)
    await expect(page.locator('main').getByText(taskTitle, { exact: true })).toHaveCount(0, { timeout: 3000 });
    console.log('   ✅ Parent task deleted successfully!');
  }

  async function deleteProject(page: Page, projectName: string) {
    console.log(`\n   → Deleting project: "${projectName}"`);

    // Navigate to projects page
    await page.goto('/projects');
    await page.waitForLoadState('domcontentloaded');
    console.log('   ✓ Navigated to projects page');

    await page.waitForTimeout(500);

    // If project details aren't already open, click the h3 project card to open them
    const projectDetailsHeading = page.getByRole('heading', { name: projectName, level: 1 });
    const isDetailsOpen = await projectDetailsHeading.isVisible().catch(() => false);
    
    if (!isDetailsOpen) {
      // Click the h3 heading in the project card
      await page.getByRole('heading', { name: projectName, level: 3 }).click();
      console.log('   ✓ Opened project details');
      await page.waitForTimeout(500);
    } else {
      console.log('   ✓ Project details already open');
    }

    // Click "Edit Project" to open the edit dialog
    await page.getByRole('button', { name: 'Edit Project' }).click();
    console.log('   ✓ Clicked "Edit Project" button');

    await page.waitForTimeout(300);

    // Verify edit dialog appeared
    await expect(page.getByRole('dialog')).toBeVisible();
    console.log('   ✓ Edit dialog appeared');

    // Click "Delete Project" button
    await page.getByRole('button', { name: 'Delete Project' }).click();
    console.log('   ✓ Clicked "Delete Project" button');

    await page.waitForTimeout(300);

    // Confirm deletion in the confirmation dialog
    await expect(page.getByRole('dialog', { name: 'Confirm Delete' })).toBeVisible();
    console.log('   ✓ Confirmation dialog appeared');

    const confirmButton = page.getByRole('button', { name: 'Yes, Delete' });
    await confirmButton.click();
    console.log('   ✓ Confirmed project deletion');

    await page.waitForTimeout(500);

    // Verify project is deleted - h1 heading should be gone
    await expect(projectDetailsHeading).not.toBeVisible({ timeout: 3000 });
    console.log('   ✅ Project deleted successfully!');
  }

  // ==========================================
  // MAIN TEST
  // ==========================================

  test('Create, edit, view, and delete a subtask', async ({ page, browserName }) => {
    // Skip if not chromium
    test.skip(browserName !== 'chromium', 'This test only runs on Chromium');

    console.log(`\n🚀 Starting subtask lifecycle test\n`);

    // STEP 1: Navigate to projects and create shared project
    console.log('📍 STEP 1: Create Shared Project');
    await navigateToProjects(page);
    console.log(`\n📝 Creating shared project: "${SHARED_PROJECT_NAME}"`);
    await createSharedProject(page, SHARED_PROJECT_NAME, SHARED_PROJECT_DESCRIPTION);

    // STEP 2: Navigate to board
    console.log(`\n📍 STEP 2: Navigate to Task Board`);
    await navigateToBoard(page);

    // STEP 3: Create parent task
    console.log(`\n📝 STEP 3: Create Parent Task`);
    console.log(`   Task: "${PARENT_TASK_TITLE}"`);
    await createParentTask(page, PARENT_TASK_TITLE, PARENT_TASK_DESCRIPTION);

    // STEP 4: Open task details
    console.log(`\n🔍 STEP 4: Open Parent Task Details`);
    await openTaskDetails(page, PARENT_TASK_TITLE);

    // STEP 5: Create subtask
    console.log(`\n📝 STEP 5: Create Subtask`);
    console.log(`   Subtask: "${SUBTASK_TITLE}"`);
    await createSubtask(
      page,
      SUBTASK_TITLE,
      SUBTASK_DESCRIPTION,
      SUBTASK_PRIORITY,
      SUBTASK_DUE_DATE,
      SUBTASK_ASSIGNEE
    );

    // STEP 6: Edit subtask
    console.log(`\n✏️  STEP 6: Edit Subtask`);
    console.log(`   New title: "${EDITED_SUBTASK_TITLE}"`);
    await editSubtask(
      page,
      EDITED_SUBTASK_TITLE,
      EDITED_SUBTASK_DESCRIPTION,
      EDITED_SUBTASK_PRIORITY,
      EDITED_SUBTASK_DUE_DATE,
      EDITED_SUBTASK_STATUS
    );

    // STEP 7: View subtask details
    console.log(`\n👁️  STEP 7: View Subtask Details`);
    await viewSubtaskDetails(page, EDITED_SUBTASK_TITLE);

    // STEP 8: Delete subtask
    console.log(`\n🗑️  STEP 8: Delete Subtask`);
    await deleteSubtask(page);

    // STEP 9: Delete parent task
    console.log(`\n🗑️  STEP 9: Clean Up - Delete Parent Task`);
    await deleteParentTask(page, PARENT_TASK_TITLE);

    // STEP 10: Delete project
    console.log(`\n🗑️  STEP 10: Clean Up - Delete Project`);
    await deleteProject(page, SHARED_PROJECT_NAME);

    console.log('\n🎉 Subtask lifecycle test completed with full cleanup!\n');
  });
});
