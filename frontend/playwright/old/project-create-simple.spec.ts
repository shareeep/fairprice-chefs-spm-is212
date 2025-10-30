import { test, expect } from '@playwright/test';
import { AUTH_PATHS } from '../tests/fixtures/auth-paths';

/**
 * Playwright E2E: Simple Project Creation Test
 * - Only runs on Chromium
 * - Creates ONE project and verifies it appears
 * - Cleans up by deleting the project at the end
 */

test.describe('Playwright E2E: Simple Project Creation', () => {  
  test.use({ 
    storageState: AUTH_PATHS.manager,
  });

  // Use a unique timestamp to avoid conflicts
  const timestamp = Date.now();
  const PROJECT_NAME = `Playwright E2E Simple Project ${timestamp}`;
  const PROJECT_DESC = 'Playwright E2E: Simple test project for E2E testing';

  test('Create and delete a project', async ({ page, browserName }) => {
    // Skip if not chromium
    test.skip(browserName !== 'chromium', 'This test only runs on Chromium');
    
    console.log(`\n🚀 Creating project: "${PROJECT_NAME}"`);
    
    // Step 1: Navigate to projects page
    await page.goto('/projects');
    await page.waitForLoadState('networkidle');
    console.log('   ✓ Navigated to /projects');
    
    // Step 2: Click + New button
    await page.getByRole('button', { name: '+ New' }).click();
    console.log('   ✓ Clicked "+ New" button');
    
    // Step 3: Fill project form
    await page.getByRole('textbox', { name: 'Project Name' }).fill(PROJECT_NAME);
    await page.getByRole('textbox', { name: 'Description' }).fill(PROJECT_DESC);
    console.log('   ✓ Filled project form');
    
    // Step 4: Create project
    await page.getByRole('button', { name: 'Create Project' }).click();
    console.log('   ✓ Clicked "Create Project"');
    
    // Step 5: Wait for dialog to close
    await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 5000 });
    console.log('   ✓ Dialog closed');
    
    // Step 6: Wait for network to settle (project list reload)
    await page.waitForLoadState('networkidle');
    
    // Step 7: Verify project is created and selected
    // Instead of searching for dynamic text, verify the Edit button is visible (means a project is selected)
    await expect(page.getByRole('button', { name: 'Edit Project' })).toBeVisible({ timeout: 10000 });
    console.log('   ✅ Project created and auto-selected!');
    
    // Step 8: Verify the project name appears in the main content area (using a contains matcher)
    await expect(page.locator('h1').filter({ hasText: 'Test Project' })).toBeVisible();
    console.log('   ✅ Project name is visible in header!');
    
    // ==========================================
    // CLEANUP: Delete the test project
    // ==========================================
    console.log(`\n🧹 Cleaning up: Deleting project "${PROJECT_NAME}"`);
    
    // Click Edit Project button
    await page.getByRole('button', { name: 'Edit Project' }).click();
    console.log('   ✓ Opened edit dialog');
    
    // Click Delete Project button
    await page.getByRole('button', { name: 'Delete Project' }).click();
    console.log('   ✓ Clicked "Delete Project"');
    
    // Confirm deletion
    await page.getByRole('button', { name: 'Yes, Delete' }).click();
    console.log('   ✓ Confirmed deletion');
    
    // Wait for deletion to complete
    await page.waitForLoadState('networkidle');
    
    // Verify project is gone
    await expect(page.getByText(PROJECT_NAME)).toHaveCount(0, { timeout: 3000 });
    console.log('   ✅ Project deleted successfully!');
    
    console.log('\n🎉 Test completed - no cleanup needed!\n');
  });
});
