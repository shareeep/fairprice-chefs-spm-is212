import { test, expect } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';

/**
 * Playwright E2E: HR Master Access to All Projects
 * - Tests that HR can view other employees' personal projects
 * - Verifies the "All Employees" toggle functionality
 * - Ensures HR has proper permissions to see projects across the organization
 */

test.describe('Playwright E2E: HR Master Access to All Projects', () => {
  test.use({
    storageState: AUTH_PATHS.hr,
  });

  test('HR can view and edit other employees projects via All Employees toggle', async ({ page, browserName }) => {
    // Skip if not chromium
    test.skip(browserName !== 'chromium', 'This test only runs on Chromium');

    console.log(`\n🚀 Starting HR master access test\n`);

    // STEP 1: Navigate to projects page
    console.log('📍 STEP 1: Navigate to Projects Page');
    console.log('   → Going to /projects');
    await page.goto('/projects');
    await page.waitForLoadState('domcontentloaded');
    console.log('   ✓ Navigated to /projects');

    // STEP 2: Click the "All Employees" toggle
    console.log('\n👥 STEP 2: Enable "All Employees" Toggle');
    console.log('   → Clicking "All Employees" button');
    await page.getByRole('button', { name: 'All Employees' }).click();

    // Wait for the projects list to load
    await expect(page.locator('h3').first()).toBeVisible({ timeout: 5000 });
    console.log('   ✓ Clicked "All Employees" toggle and projects loaded');

    // STEP 2.5: Search through pagination to find "Small Project Demo 🤏"
    console.log('\n🔍 STEP 2.5: Search for "Small Project Demo 🤏" through pagination');
    const targetProjectName = 'Small Project Demo 🤏';
    let projectFound = false;
    let currentPage = 1;
    const maxPages = 10; // Safety limit

    while (!projectFound && currentPage <= maxPages) {
      console.log(`   → Checking page ${currentPage}...`);
      
      // Check if the project is visible on current page (with timeout to handle loading)
      const projectHeading = page.getByRole('heading', { name: targetProjectName });
      try {
        await projectHeading.waitFor({ state: 'visible', timeout: 2000 });
        projectFound = true;
        console.log(`   ✓ Found "${targetProjectName}" on page ${currentPage}`);
        break;
      } catch {
        // Project not on this page, continue to next
      }
      
      // Check if Next button is enabled
      const nextButton = page.getByRole('button', { name: 'Next →' });
      const isNextEnabled = await nextButton.isEnabled();
      
      if (!isNextEnabled) {
        console.log(`   ✗ Reached last page (${currentPage}), project not found`);
        break;
      }
      
      // Navigate to next page
      await nextButton.click();
      await page.waitForLoadState('domcontentloaded');
      // Wait for projects to reload
      await page.locator('h3').first().waitFor({ state: 'visible', timeout: 3000 });
      currentPage++;
    }

    if (!projectFound) {
      throw new Error(`Project "${targetProjectName}" not found in any of the ${currentPage} pages checked`);
    }

    // STEP 3: Navigate to "Small Project Demo 🤏"
    console.log('\n🔍 STEP 3: Navigate to "Small Project Demo 🤏" Project');
    console.log('   → Clicking project card');
    await page.getByRole('heading', { name: targetProjectName }).locator('..').click();
    console.log('   ✓ Clicked project card');

    // STEP 4: Edit the project description
    console.log('\n✏️  STEP 4: Edit Project Description');
    
    console.log('   → Opening edit dialog');
    await page.getByRole('button', { name: 'Edit Project' }).click();
    
    await expect(page.getByRole('dialog', { name: 'Edit Project' })).toBeVisible();
    console.log('   ✓ Edit dialog opened');

    console.log('   → Updating description');
    const descriptionField = page.getByRole('textbox', { name: 'Description' });
    await descriptionField.click();
    await descriptionField.fill('Sample project with just Max and Sophie (edited by HR!)');
    console.log('   ✓ Description updated');

    console.log('   → Submitting changes');
    await page.getByRole('button', { name: 'Update Project' }).click();
    console.log('   ✓ Update submitted');

    await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 5000 });
    console.log('   ✓ Dialog closed');

    // Wait for any navigation/state updates
    await page.waitForTimeout(500);

    // STEP 5: Verify the edit was successful
    console.log('\n✅ STEP 5: Verify Description Update');
    console.log('   → Navigating back to "Small Project Demo 🤏" to verify changes');
    
    // Bug workaround: After editing, HR gets redirected to personal tasks
    // Search through pagination again to find and click the project
    projectFound = false;
    currentPage = 1;
    
    while (!projectFound && currentPage <= maxPages) {
      const projectHeading = page.getByRole('heading', { name: targetProjectName });
      try {
        await projectHeading.waitFor({ state: 'visible', timeout: 2000 });
        projectFound = true;
        await projectHeading.locator('..').click();
        break;
      } catch {
        // Project not on this page, try next
      }
      
      const nextButton = page.getByRole('button', { name: 'Next →' });
      if (await nextButton.isEnabled()) {
        await nextButton.click();
        await page.waitForLoadState('domcontentloaded');
        await page.locator('h3').first().waitFor({ state: 'visible', timeout: 3000 });
        currentPage++;
      } else {
        break;
      }
    }
    console.log('   ✓ Navigated back to project');

    // Verify the edited description is now visible
    await expect(page.getByRole('main')).toContainText('Sample project with just Max and Sophie (edited by HR!)', { timeout: 5000 });
    console.log('   ✓ Description successfully updated and verified');

    // STEP 6: Revert the changes (cleanup)
    console.log('\n🔄 STEP 6: Revert Changes (Cleanup)');
    console.log('   → Opening edit dialog again');
    await page.getByRole('button', { name: 'Edit Project' }).click();
    
    await expect(page.getByRole('dialog', { name: 'Edit Project' })).toBeVisible();
    console.log('   ✓ Edit dialog opened');

    console.log('   → Restoring original description');
    const descriptionFieldRevert = page.getByRole('textbox', { name: 'Description' });
    await descriptionFieldRevert.click();
    await descriptionFieldRevert.clear();
    await descriptionFieldRevert.fill('Sample project with just Max and Sophie');
    console.log('   ✓ Original description restored');

    console.log('   → Submitting changes');
    await page.getByRole('button', { name: 'Update Project' }).click();
    console.log('   ✓ Update submitted');

    await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 5000 });
    console.log('   ✓ Dialog closed');

    // Wait for any navigation/state updates
    await page.waitForTimeout(500);

    // Navigate back to project to verify revert (same bug workaround)
    console.log('   → Navigating back to project to verify revert');
    
    // Search through pagination again to find and click the project
    projectFound = false;
    currentPage = 1;
    
    while (!projectFound && currentPage <= maxPages) {
      const projectHeading = page.getByRole('heading', { name: targetProjectName });
      try {
        await projectHeading.waitFor({ state: 'visible', timeout: 2000 });
        projectFound = true;
        await projectHeading.locator('..').click();
        await page.waitForLoadState('domcontentloaded');
        console.log('   ✓ Clicked project card');
        break;
      } catch {
        // Project not on this page, try next
      }
      
      const nextButton = page.getByRole('button', { name: 'Next →' });
      if (await nextButton.isEnabled()) {
        await nextButton.click();
        await page.waitForLoadState('domcontentloaded');
        await page.locator('h3').first().waitFor({ state: 'visible', timeout: 3000 });
        currentPage++;
      } else {
        break;
      }
    }

    // Verify we're on the correct project (Owner: Max)
    await expect(page.getByRole('main')).toContainText('Owner: Max', { timeout: 5000 });
    console.log('   ✓ Confirmed on "Small Project Demo 🤏" (Owner: Max)');

    // Verify revert was successful
    await expect(page.getByRole('main')).toContainText('Sample project with just Max and Sophie', { timeout: 5000 });
    await expect(page.getByRole('main')).not.toContainText('(edited by HR!)');
    console.log('   ✓ Changes successfully reverted');

    console.log('\n🎉 HR master access test completed!\n');
    console.log('✅ Verified: HR can access All Employees projects');
    console.log('✅ Verified: HR can view other employees\' projects');
    console.log('✅ Verified: HR can edit other employees\' projects');
    console.log('✅ Verified: Changes are properly persisted and reverted\n');
  });
});
