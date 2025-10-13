import { test, expect } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';

/**
 * Project CRUD Operations
 * Tests all project management operations on the Projects page
 * 
 * Steps:
 * 1. Create project
 * 2. Edit project description
 * 3. Update project status
 * 4. Delete project
 * 
 * This test focuses purely on project management without task interactions
 */
test.describe.serial('Project CRUD Operations', () => {
  test.use({ storageState: AUTH_PATHS.manager });
  
  // Skip if not chromium to avoid duplicate projects
  test.skip(({ browserName }) => browserName !== 'chromium', 'Only run on Chromium');

  const TIMESTAMP = Date.now();
  const PROJECT_NAME = `E2E Project CRUD ${TIMESTAMP}`;
  const PROJECT_DESC = 'Testing project CRUD operations';

  test('Step 1: Create project', async ({ page }) => {
    console.log(`\n🚀 [Step 1] Creating project: "${PROJECT_NAME}"`);
    await page.goto('/projects');
    await page.waitForLoadState('networkidle');
    
    // Click + New button
    await page.getByRole('button', { name: '+ New' }).click();
    console.log('   ✓ Clicked "+ New" button');
    
    // Fill project form
    await page.getByRole('textbox', { name: 'Project Name' }).fill(PROJECT_NAME);
    await page.getByRole('textbox', { name: 'Description' }).fill(PROJECT_DESC);
    console.log('   ✓ Filled project form');
    
    // Create project
    await page.getByRole('button', { name: 'Create Project' }).click();
    console.log('   ✓ Clicked "Create Project"');
    
    // Wait for dialog to close
    await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 5000 });
    console.log('   ✓ Dialog closed');
    
    // Wait for network to settle
    await page.waitForLoadState('networkidle');
    
    // Verify project is created and auto-selected
    await expect(page.getByRole('button', { name: 'Edit Project' })).toBeVisible({ timeout: 10000 });
    console.log('   ✅ Project created and auto-selected!\n');
  });

  test('Step 2: Edit project description', async ({ page }) => {
    console.log(`\n✏️  [Step 2] Editing project description`);
    await page.goto('/projects');
    await page.waitForLoadState('networkidle');
    
    // Verify project is loaded
    await expect(page.getByRole('button', { name: 'Edit Project' })).toBeVisible({ timeout: 5000 });
    console.log('   ✓ Project loaded');
    
    // Click Edit Project
    await page.getByRole('button', { name: 'Edit Project' }).click();
    console.log('   ✓ Opened edit form');
    
    // Update description
    await page.getByRole('textbox', { name: 'Description' }).click();
    await page.getByRole('textbox', { name: 'Description' }).fill(PROJECT_DESC + ' - Updated');
    console.log('   ✓ Updated description');
    
    // Save changes
    await page.getByRole('button', { name: 'Update Project' }).click();
    console.log('   ✓ Clicked "Update Project"');
    
    // Verify updated description appears
    await expect(page.getByText(PROJECT_DESC + ' - Updated')).toBeVisible({ timeout: 3000 });
    console.log('   ✅ Description updated successfully!\n');
  });

  test('Step 3: Update project status', async ({ page }) => {
    console.log(`\n🔄 [Step 3] Updating project status`);
    await page.goto('/projects');
    await page.waitForLoadState('networkidle');
    
    // Verify project is loaded
    await expect(page.getByRole('button', { name: 'Edit Project' })).toBeVisible({ timeout: 5000 });
    console.log('   ✓ Project loaded');
    
    // Click Edit Project
    await page.getByRole('button', { name: 'Edit Project' }).click();
    console.log('   ✓ Opened edit form');
    
    // Change status to In Progress
    await page.getByRole('combobox', { name: 'Status' }).click();
    await page.getByRole('option', { name: 'In Progress' }).click();
    console.log('   ✓ Selected "In Progress" status');
    
    // Save
    await page.getByRole('button', { name: 'Update Project' }).click();
    console.log('   ✓ Saved changes');
    
    // Wait for dialog to close
    await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 3000 });
    console.log('   ✓ Dialog closed');
    
    // Verify status changed (status badge)
    await expect(page.getByText('In Progress').first()).toBeVisible({ timeout: 3000 });
    console.log('   ✅ Status updated successfully!\n');
  });

  test('Step 4: Delete project', async ({ page }) => {
    console.log(`\n🗑️  [Step 4] Deleting project`);
    await page.goto('/projects');
    await page.waitForLoadState('networkidle');
    
    // Verify project is loaded
    await expect(page.getByRole('button', { name: 'Edit Project' })).toBeVisible({ timeout: 5000 });
    console.log('   ✓ Project loaded');
    
    // Click Edit Project
    await page.getByRole('button', { name: 'Edit Project' }).click();
    console.log('   ✓ Opened edit form');
    
    // Click Delete Project
    await page.getByRole('button', { name: 'Delete Project' }).click();
    console.log('   ✓ Clicked "Delete Project"');
    
    // Confirm deletion
    await page.getByRole('button', { name: 'Yes, Delete' }).click();
    console.log('   ✓ Confirmed deletion');
    
    // Verify we're back on projects page
    await expect(page).toHaveURL(/\/projects/, { timeout: 5000 });
    
    // Verify project is gone
    await expect(page.getByText(PROJECT_NAME)).toHaveCount(0, { timeout: 3000 });
    console.log('   ✅ Project deleted successfully!\n');
    console.log('🎉 Project CRUD operations completed successfully!\n');
  });
});
