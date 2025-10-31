import { test, expect } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';

/**
 * Playwright E2E: Task Board Filter Functionality
 * - Tests priority filtering on the task board
 * - Verifies high, medium, and low priority filters
 */

test.describe('Playwright E2E: Task Board Filters - Manager User', () => {
  test.use({
    storageState: AUTH_PATHS.manager,
  });

  test('Test priority filters on task board', async ({ page, browserName }) => {
    // Skip if not chromium
    test.skip(browserName !== 'chromium', 'This test only runs on Chromium');

    console.log(`\n🚀 Starting task board filter test for Manager user\n`);

    // STEP 1: Navigate to projects page (already authenticated as manager)
    console.log('📍 STEP 1: Navigate to Projects');
    console.log('   → Navigating to projects page');
    await page.goto('/projects');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(500);
    console.log('   ✓ Navigated to /projects as manager');

    // STEP 2: Navigate to Task Board
    console.log('\n📋 STEP 2: Navigate to Task Board');
    console.log('   → Navigating to board page');
    await page.goto('/board');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(500);
    console.log('   ✓ Navigated to /board');

    // Verify board loaded with tasks
    await expect(page.getByRole('button', { name: 'To-Do TSK-935B8F Kickstart' }).first()).toBeVisible();
    console.log('   ✓ Task board loaded with tasks');

    // STEP 3: Open Filter Menu
    console.log('\n🔍 STEP 3: Open Filter Menu');
    console.log('   → Clicking filter button');
    await page.getByRole('button', { name: '⋮' }).click();
    await page.waitForTimeout(300);
    await expect(page.getByRole('heading', { name: 'Filter Tasks' })).toBeVisible();
    console.log('   ✓ Filter menu opened');

    // STEP 4: Test High Priority Filter
    console.log('\n🔴 STEP 4: Test High Priority Filter');
    console.log('   → Opening priority filter');
    await page.getByRole('button', { name: 'Priority Filter' }).click();
    await page.waitForTimeout(200);
    await expect(page.getByRole('button', { name: 'All Priorities' })).toBeVisible();
    console.log('   ✓ Priority filter menu opened');

    console.log('   → Selecting "High (8-10)"');
    await page.getByRole('button', { name: 'High (8-10)' }).click();
    await page.waitForTimeout(500);
    console.log('   ✓ High priority filter applied');
    
    // Close the filter menu by clicking the 3-dot button again
    console.log('   → Closing filter menu');
    await page.getByRole('button', { name: '⋮' }).click();
    await page.waitForTimeout(300);
    console.log('   ✓ Filter menu closed');

    // Verify high priority tasks are visible
    console.log('   → Verifying high priority tasks');
    await expect(page.locator('main').getByRole('button', { name: 'Done TSK-0FF50E Report for Mr.' }).first()).toBeVisible();
    await expect(page.locator('main').getByRole('button', { name: 'To-Do TSK-935B8F Kickstart Call' }).first()).toBeVisible();
    console.log('   ✅ High priority tasks displayed correctly');

    // STEP 5: Test Medium Priority Filter
    console.log('\n🟡 STEP 5: Test Medium Priority Filter');
    console.log('   → Opening filter menu (3 dots)');
    await page.getByRole('button', { name: '⋮' }).click();
    await page.waitForTimeout(300);
    await expect(page.getByRole('heading', { name: 'Filter Tasks' })).toBeVisible();
    console.log('   ✓ Filter menu opened (priority submenu already visible)');

    console.log('   → Selecting "Medium (4-7)"');
    await page.getByRole('button', { name: 'Medium (4-7)' }).click();
    await page.waitForTimeout(500);
    console.log('   ✓ Medium priority filter applied');
    
    // Close the filter menu
    console.log('   → Closing filter menu');
    await page.getByRole('button', { name: '⋮' }).click();
    await page.waitForTimeout(300);
    console.log('   ✓ Filter menu closed');

    // Verify medium priority tasks are visible
    console.log('   → Verifying medium priority tasks');
    await expect(page.locator('main').getByRole('button', { name: 'In Progress ↻ Every 15 days TSK-FB5576 Managers Ceremony' }).first()).toBeVisible();
    await expect(page.locator('main').getByRole('button', { name: 'To-Do TSK-338B9E Discuss Onboarding Process!' }).first()).toBeVisible();
    await expect(page.locator('main').getByRole('button', { name: 'Done TSK-C70C0F Check-in with Sophie' }).first()).toBeVisible();
    await expect(page.locator('main').getByRole('button', { name: 'Blocked TSK-37EE04 Report for Mr. Boss' }).first()).toBeVisible();
    await expect(page.locator('main').getByRole('button', { name: 'TSK-256B4E Mr. Boss\'s Boss Report' }).first()).toBeVisible();
    console.log('   ✅ Medium priority tasks displayed correctly');

    // STEP 6: Test Low Priority Filter
    console.log('\n🟢 STEP 6: Test Low Priority Filter');
    console.log('   → Opening filter menu (3 dots)');
    await page.getByRole('button', { name: '⋮' }).click();
    await page.waitForTimeout(300);
    await expect(page.getByRole('heading', { name: 'Filter Tasks' })).toBeVisible();
    console.log('   ✓ Filter menu opened (priority submenu already visible)');

    console.log('   → Selecting "Low (1-3)"');
    await page.getByRole('button', { name: 'Low (1-3)' }).click();
    await page.waitForTimeout(500);
    console.log('   ✓ Low priority filter applied');
    
    // Close the filter menu
    console.log('   → Closing filter menu');
    await page.getByRole('button', { name: '⋮' }).click();
    await page.waitForTimeout(300);
    console.log('   ✓ Filter menu closed');

    // Verify low priority tasks are visible
    console.log('   → Verifying low priority tasks');
    await expect(page.locator('main').getByRole('button', { name: 'In Progress TSK-B4759C Plan Team Lunch!' }).first()).toBeVisible();
    console.log('   ✅ Low priority tasks displayed correctly');

    // STEP 7: Verify filter menu still accessible
    console.log('\n✅ STEP 7: Final Verification');
    console.log('   → Verifying filter menu is still accessible');
    await page.getByRole('button', { name: '⋮' }).click();
    await page.waitForTimeout(300);
    await expect(page.getByRole('heading', { name: 'Filter Tasks' })).toBeVisible();
    console.log('   ✓ Filter menu accessible');

    console.log('\n🎉 Task board filter test completed!\n');
  });
});
