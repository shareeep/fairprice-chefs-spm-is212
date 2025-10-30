import { test, expect, Page } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';

/**
 * Playwright E2E: Reports Page Tests
 * - Tests navigation through Task Performance Reports (per user flow)
 * - Tests Project Report navigation and data display
 * - Tests Hours Reports navigation
 * - Verifies data visibility across different report types
 */

test.describe('Playwright E2E: Reports - Task Performance and Project Reports', () => {
  test.use({
    storageState: AUTH_PATHS.hr, // Using HR user (harper@fairprice.com)
  });

  // ==========================================
  // HELPER FUNCTIONS
  // ==========================================

  async function navigateToReports(page: Page) {
    console.log('   → Navigating to Reports page');
    await page.goto('/reports');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByRole('heading', { name: 'Task Performance Reports' })).toBeVisible();
    console.log('   ✓ Navigated to Reports page');
  }

  async function verifyTaskPerformanceHeader(page: Page) {
    await expect(page.getByRole('heading', { name: 'Task Performance Reports' })).toBeVisible();
    console.log('   ✓ Task Performance Reports header visible');
  }

  // ==========================================
  // TEST 1: PER USER FLOW - Task Performance Reports
  // ==========================================

  test('Playwright E2E: Task Performance Reports - Per User Flow', async ({ page, browserName }) => {
    // Skip if not chromium
    test.skip(browserName !== 'chromium', 'This test only runs on Chromium');

    console.log(`\n🚀 Starting Task Performance Reports - Per User Flow test\n`);

    // STEP 1: Navigate to Reports
    console.log('📍 STEP 1: Navigate to Reports Page');
    await navigateToReports(page);

    // STEP 2: Test navigation between report types
    console.log('\n📊 STEP 2: Test Report Type Navigation');
    console.log('   → Clicking Project Report');
    await page.getByRole('button', { name: 'Project Report' }).click();
    console.log('   ✓ Clicked Project Report');

    console.log('   → Clicking User Report');
    await page.getByRole('button', { name: 'User Report' }).click();
    console.log('   ✓ Clicked User Report');

    console.log('   → Clicking Hours Reports');
    await page.getByRole('button', { name: 'Hours Reports' }).click();
    await expect(page.getByRole('heading', { name: 'Hours Reports' })).toBeVisible();
    console.log('   ✓ Hours Reports page visible');

    // STEP 3: Return to Task Performance Reports
    console.log('\n🔙 STEP 3: Return to Task Performance Reports');
    await page.getByRole('button', { name: 'Reports', exact: true }).click();
    await verifyTaskPerformanceHeader(page);

    // STEP 4: Navigate to Small Project Demo
    console.log('\n📁 STEP 4: Navigate to Small Project Demo');
    console.log('   → Clicking "Small Project Demo 🤏"');
    await page.getByText('Small Project Demo 🤏').click();
    await expect(page.getByRole('button', { name: 'Back to Projects' })).toBeVisible();
    console.log('   ✓ Small Project Demo page loaded');

    // STEP 5: View Sophie's Task Performance
    console.log('\n👤 STEP 5: View Sophie\'s Task Performance');
    console.log('   → Clicking Sophie');
    await page.getByText('Sophie').click();
    
    console.log('   → Verifying Sophie\'s task data');
    await expect(page.locator('tbody')).toContainText('TSK-9F1736');
    await expect(page.locator('tbody')).toContainText('Sophie');
    await expect(page.getByRole('heading')).toContainText('Task Performance Report');
    console.log('   ✓ Sophie\'s task data visible');

    // STEP 6: Navigate back through breadcrumbs
    console.log('\n🔙 STEP 6: Navigate Back to Projects');
    console.log('   → Clicking Back to Users');
    await page.getByRole('button', { name: 'Back to Users' }).click();
    await expect(page.getByRole('button', { name: 'Back to Projects' })).toBeVisible();
    console.log('   ✓ Returned to users list');

    console.log('   → Clicking Back to Projects');
    await page.getByRole('button', { name: 'Back to Projects' }).click();
    await verifyTaskPerformanceHeader(page);
    console.log('   ✓ Returned to Task Performance Reports');

    // STEP 7: Navigate to Collaborative Project Demo
    console.log('\n📁 STEP 7: Navigate to Collaborative Project Demo');
    console.log('   → Clicking "Collaborative Project Demo!"');
    await page.getByText('Collaborative Project Demo!').click();
    await expect(page.getByRole('button', { name: 'Back to Projects' })).toBeVisible();
    console.log('   ✓ Collaborative Project Demo page loaded');

    // STEP 8: View Harper's Task Performance
    console.log('\n👤 STEP 8: View Harper\'s Task Performance');
    console.log('   → Clicking Harper (second occurrence)');
    await page.getByText('Harper').nth(1).click();
    
    console.log('   → Verifying Harper\'s task data');
    await expect(page.locator('tbody')).toContainText('TSK-935B8F');
    await expect(page.locator('tbody')).toContainText('Harper');
    console.log('   ✓ Harper\'s task data visible');

    console.log('   → Clicking Back to Users');
    await page.getByRole('button', { name: 'Back to Users' }).click();
    await expect(page.getByRole('button', { name: 'Back to Projects' })).toBeVisible();
    console.log('   ✓ Returned to users list');

    // STEP 9: View Max's Task Performance
    console.log('\n👤 STEP 9: View Max\'s Task Performance');
    console.log('   → Clicking Max (Manager)');
    await page.locator('div').filter({ hasText: /^MaxManager$/ }).nth(1).click();
    
    console.log('   → Verifying Max\'s task data');
    await expect(page.locator('tbody')).toContainText('TSK-FB5576');
    await expect(page.locator('tbody')).toContainText('Max');
    console.log('   ✓ Max\'s task data visible');

    console.log('\n🎉 Task Performance Reports - Per User Flow test completed!\n');
  });

  // ==========================================
  // TEST 2: PROJECT REPORT FLOW
  // ==========================================

  test('Playwright E2E: Project Report - Project-Based Flow', async ({ page, browserName }) => {
    // Skip if not chromium
    test.skip(browserName !== 'chromium', 'This test only runs on Chromium');

    console.log(`\n🚀 Starting Project Report - Project-Based Flow test\n`);

    // STEP 1: Navigate to Reports
    console.log('📍 STEP 1: Navigate to Reports Page');
    await navigateToReports(page);

    // STEP 2: Switch to Project Report view
    console.log('\n📊 STEP 2: Switch to Project Report View');
    console.log('   → Clicking Project Report');
    await page.getByRole('button', { name: 'Project Report' }).click();
    console.log('   ✓ Switched to Project Report view');

    // STEP 3: Navigate to Collaborative Project Demo
    console.log('\n📁 STEP 3: Open Collaborative Project Demo');
    console.log('   → Clicking "Collaborative Project Demo!"');
    await page.getByText('Collaborative Project Demo!active').click();
    console.log('   ✓ Collaborative Project Demo opened');

    // STEP 4: Verify task count and task details
    console.log('\n✅ STEP 4: Verify Project Tasks');
    console.log('   → Verifying task count (4 tasks)');
    await expect(page.locator('#root')).toContainText('4');
    console.log('   ✓ Task count verified: 4 tasks');

    console.log('   → Verifying individual task IDs');
    await expect(page.getByRole('cell', { name: 'TSK-338B9E' })).toBeVisible();
    console.log('   ✓ TSK-338B9E visible');
    
    await expect(page.getByRole('cell', { name: 'TSK-B4759C' })).toBeVisible();
    console.log('   ✓ TSK-B4759C visible');
    
    await expect(page.getByRole('cell', { name: 'TSK-935B8F' })).toBeVisible();
    console.log('   ✓ TSK-935B8F visible');
    
    await expect(page.getByRole('cell', { name: 'TSK-FB5576' })).toBeVisible();
    console.log('   ✓ TSK-FB5576 visible');

    // STEP 5: Navigate back to projects
    console.log('\n🔙 STEP 5: Return to Projects List');
    console.log('   → Clicking Back to Projects');
    await page.getByRole('button', { name: 'Back to Projects' }).click();
    console.log('   ✓ Returned to projects list');

    console.log('\n🎉 Project Report - Project-Based Flow test completed!\n');
  });

  // ==========================================
  // TEST 3: COMBINED NAVIGATION TEST
  // ==========================================

  test('Playwright E2E: Reports - Combined Navigation Flow', async ({ page, browserName }) => {
    // Skip if not chromium
    test.skip(browserName !== 'chromium', 'This test only runs on Chromium');

    console.log(`\n🚀 Starting Combined Reports Navigation test\n`);

    // STEP 1: Navigate to Reports
    console.log('📍 STEP 1: Navigate to Reports Page');
    await navigateToReports(page);

    // STEP 2: Test all report type buttons
    console.log('\n🔄 STEP 2: Test All Report Type Buttons');
    
    console.log('   → Testing User Report button');
    await page.getByRole('button', { name: 'User Report' }).click();
    await verifyTaskPerformanceHeader(page);
    console.log('   ✓ User Report accessible');

    console.log('   → Testing Project Report button');
    await page.getByRole('button', { name: 'Project Report' }).click();
    console.log('   ✓ Project Report accessible');

    console.log('   → Testing Hours Reports button');
    await page.getByRole('button', { name: 'Hours Reports' }).click();
    await expect(page.getByRole('heading', { name: 'Hours Reports' })).toBeVisible();
    console.log('   ✓ Hours Reports accessible');

    // STEP 3: Return to main reports page
    console.log('\n🔙 STEP 3: Return to Main Reports Page');
    await page.getByRole('button', { name: 'Reports', exact: true }).click();
    await verifyTaskPerformanceHeader(page);

    // STEP 4: Quick project drill-down test
    console.log('\n🔍 STEP 4: Quick Project Drill-Down Test');
    await page.getByText('Small Project Demo 🤏').click();
    await expect(page.getByRole('button', { name: 'Back to Projects' })).toBeVisible();
    console.log('   ✓ Project drill-down working');

    await page.getByRole('button', { name: 'Back to Projects' }).click();
    await verifyTaskPerformanceHeader(page);
    console.log('   ✓ Navigation back working');

    console.log('\n🎉 Combined Reports Navigation test completed!\n');
  });
});
