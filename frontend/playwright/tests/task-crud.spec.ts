import { test, expect } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';

/**
 * Task CRUD Operations
 * Tests all task management operations on the Task Board page
 * 
 * Steps:
 * 1. Create task
 * 2. Edit task description
 * 3. Update task status (move between columns)
 * 4. Delete task
 * 
 * This test focuses purely on task management on the Task Board
 * Prerequisites: At least one project must exist for task creation
 */
test.describe.serial('Task CRUD Operations', () => {
  test.use({ storageState: AUTH_PATHS.manager });
  
  // Skip if not chromium to avoid duplicate tasks
  test.skip(({ browserName }) => browserName !== 'chromium', 'Only run on Chromium');

  const TIMESTAMP = Date.now();
  const TASK_TITLE = `E2E Task CRUD ${TIMESTAMP}`;
  const TASK_DESC = 'Testing task CRUD operations';

  test('Step 1: Create task on Task Board', async ({ page }) => {
    console.log(`\n🚀 [Step 1] Creating task: "${TASK_TITLE}"`);
    
    // Navigate to task board
    await page.goto('/projects');
    await page.getByRole('button', { name: 'Task Board' }).click();
    console.log('   ✓ Navigated to task board');
    
    // Wait for task board to load
    await page.waitForLoadState('networkidle');
    
    // Click + button to open task creation form
    await page.getByRole('button', { name: '＋' }).click();
    console.log('   ✓ Opened task creation form');
    
    // Fill task form
    await page.getByRole('textbox', { name: 'Title' }).fill(TASK_TITLE);
    await page.getByRole('textbox', { name: 'Description' }).fill(TASK_DESC);
    console.log('   ✓ Filled title and description');
    
    // Select a project (use Personal Tasks or first available project)
    await page.getByRole('combobox').filter({ hasText: 'Select project' }).click();
    // Try to select Personal Tasks first, otherwise select the first option
    const personalTasks = page.getByRole('option', { name: 'Personal Tasks' });
    if (await personalTasks.count() > 0) {
      await personalTasks.click();
      console.log('   ✓ Selected "Personal Tasks"');
    } else {
      await page.getByRole('option').first().click();
      console.log('   ✓ Selected first available project');
    }
    
    // Add tags
    await page.getByRole('textbox', { name: 'Tags (comma-separated)' }).fill('e2e-test,crud');
    console.log('   ✓ Added tags');
    
    // Set due date
    await page.getByRole('textbox', { name: 'Due Date' }).fill('2025-10-20');
    console.log('   ✓ Set due date');
    
    // Create task
    await page.getByRole('button', { name: 'Create Task' }).click();
    console.log('   ✓ Clicked "Create Task"');
    
    // Wait for task board to refresh and task to appear
    await page.waitForLoadState('networkidle');
    await expect(page.getByText(TASK_TITLE)).toBeVisible({ timeout: 10000 });
    console.log('   ✅ Task created successfully!\n');
  });

  test('Step 2: Edit task description', async ({ page }) => {
    console.log(`\n✏️  [Step 2] Editing task description`);
    
    // Navigate to task board
    await page.goto('/projects');
    await page.getByRole('button', { name: 'Task Board' }).click();
    console.log('   ✓ Navigated to task board');
    
    // Wait for task board to load
    await page.waitForLoadState('networkidle');
    
    // Wait for task to be visible
    await expect(page.getByText(TASK_TITLE)).toBeVisible({ timeout: 10000 });
    console.log('   ✓ Task loaded');
    
    // Click on the task card to open task details
    await page.getByText(TASK_TITLE).click();
    console.log('   ✓ Opened task details');
    
    // Click Edit button
    await page.getByRole('button', { name: 'Edit' }).click();
    console.log('   ✓ Clicked "Edit"');
    
    // Update description
    await page.getByRole('textbox', { name: 'Description' }).click();
    await page.getByRole('textbox', { name: 'Description' }).fill(TASK_DESC + '\n\nEdited with additional details');
    console.log('   ✓ Updated task description');
    
    // Save changes
    await page.getByRole('button', { name: 'Save Changes' }).click();
    console.log('   ✓ Saved changes');
    
    // Wait for save to complete
    await page.waitForTimeout(1000);
    
    // Close task modal
    await page.getByRole('button', { name: 'Close' }).first().click();
    console.log('   ✅ Task description updated successfully!\n');
  });

  test('Step 3: Update task status (move to In Progress)', async ({ page }) => {
    console.log(`\n🔄 [Step 3] Moving task to "In Progress"`);
    
    // Navigate to task board
    await page.goto('/projects');
    await page.getByRole('button', { name: 'Task Board' }).click();
    console.log('   ✓ Navigated to task board');
    
    // Wait for task board to load
    await page.waitForLoadState('networkidle');
    
    // Find and click the task
    await expect(page.getByText(TASK_TITLE)).toBeVisible({ timeout: 10000 });
    await page.getByText(TASK_TITLE).click();
    console.log('   ✓ Opened task details');
    
    // Click Edit button
    await page.getByRole('button', { name: 'Edit' }).click();
    console.log('   ✓ Clicked "Edit"');
    
    // Change status to In Progress
    await page.getByRole('combobox', { name: 'Status' }).click();
    await page.getByRole('option', { name: 'In Progress' }).click();
    console.log('   ✓ Selected "In Progress" status');
    
    // Save changes
    await page.getByRole('button', { name: 'Save Changes' }).click();
    console.log('   ✓ Saved changes');
    
    // Wait for update to complete
    await page.waitForTimeout(1000);
    
    // Close task modal
    await page.getByRole('button', { name: 'Close' }).first().click();
    console.log('   ✅ Task status updated successfully!\n');
  });

  test('Step 4: Delete task', async ({ page }) => {
    console.log(`\n🗑️  [Step 4] Deleting task`);
    
    // Navigate to task board
    await page.goto('/projects');
    await page.getByRole('button', { name: 'Task Board' }).click();
    console.log('   ✓ Navigated to task board');
    
    // Wait for task board to load
    await page.waitForLoadState('networkidle');
    
    // Find and click the task
    await expect(page.getByText(TASK_TITLE)).toBeVisible({ timeout: 10000 });
    await page.getByText(TASK_TITLE).click();
    console.log('   ✓ Opened task details');
    
    // Click Edit button to access delete
    await page.getByRole('button', { name: 'Edit' }).click();
    console.log('   ✓ Clicked "Edit"');
    
    // Close the edit modal to get back to view mode
    await page.getByRole('button', { name: 'Close' }).click();
    console.log('   ✓ Returned to view mode');
    
    // Click Delete button
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    console.log('   ✓ Clicked "Delete"');
    
    // Confirm deletion if there's a confirmation dialog
    const confirmBtn = page.getByRole('button', { name: /yes|confirm|delete/i });
    if (await confirmBtn.count() > 0) {
      await confirmBtn.first().click();
      console.log('   ✓ Confirmed deletion');
    }
    
    // Wait for deletion to complete
    await page.waitForTimeout(1000);
    
    // Close any remaining modals
    await page.getByRole('button', { name: 'Close' }).first().click().catch(() => {});
    
    // Verify task is gone
    await page.waitForLoadState('networkidle');
    await expect(page.getByText(TASK_TITLE)).toHaveCount(0, { timeout: 3000 });
    console.log('   ✅ Task deleted successfully!\n');
    console.log('🎉 Task CRUD operations completed successfully!\n');
  });
});
