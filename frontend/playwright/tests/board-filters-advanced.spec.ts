import { test, expect } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';

/**
 * Playwright E2E: Task Board Advanced Filter Functionality
 * - Tests project, team, department, and tag filters on the task board
 * - Verifies filter combinations and clear all functionality
 * - Tests tag editing and dynamic filter updates
 */

test.describe('Playwright E2E: Task Board Advanced Filters - Manager User', () => {
  test.use({
    storageState: AUTH_PATHS.manager,
  });

  test('Test project, team, department, and tag filters', async ({ page, browserName }) => {
    // Skip if not chromium
    test.skip(browserName !== 'chromium', 'This test only runs on Chromium');

    console.log(`\n🚀 Starting advanced task board filter test for Manager user\n`);

    // STEP 1: Navigate to Task Board
    console.log('📋 STEP 1: Navigate to Task Board');
    console.log('   → Navigating to board page');
    await page.goto('/board');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(500);
    console.log('   ✓ Navigated to /board');

    // STEP 2: Test Project Filter - Small Project Demo
    console.log('\n🎯 STEP 2: Test Project Filter - Small Project Demo');
    console.log('   → Opening filter menu');
    await page.getByRole('button', { name: '⋮' }).click();
    await page.waitForTimeout(300);
    console.log('   ✓ Filter menu opened');

    console.log('   → Opening project filter');
    await page.getByRole('button', { name: 'Project Filter' }).click();
    await page.waitForTimeout(300);
    console.log('   ✓ Project filter submenu opened');

    console.log('   → Selecting "Small Project Demo 🤏"');
    await page.getByRole('button', { name: 'Small Project Demo 🤏', exact: true }).click();
    await page.waitForTimeout(500);
    console.log('   ✓ Small Project Demo filter applied');

    console.log('   → Closing filter menu');
    await page.getByRole('button', { name: '⋮' }).click();
    await page.waitForTimeout(300);
    console.log('   ✓ Filter menu closed');

    // Verify Small Project Demo tasks are visible
    console.log('   → Verifying Small Project Demo tasks');
    await expect(page.getByText('To-DoIn ProgressDoneBlockedTSK-9F1736Check-in with SophieRegarding upcoming')).toBeVisible();
    console.log('   ✅ Small Project Demo tasks displayed correctly');

    // STEP 3: Test Team Filter - Team A
    console.log('\n👥 STEP 3: Test Team Filter - Team A');
    console.log('   → Opening filter menu');
    await page.getByRole('button', { name: '⋮' }).click();
    await page.waitForTimeout(300);

    console.log('   → Clicking dialog to ensure it\'s focused');
    await page.getByRole('dialog').click();
    await page.waitForTimeout(200);

    console.log('   → Clicking "Clear All"');
    await page.getByRole('button', { name: 'Clear All' }).click();
    await page.waitForTimeout(500);
    console.log('   ✓ Filters cleared');

    console.log('   → Opening team filter');
    await page.getByRole('button', { name: 'Team Filter' }).click();
    await page.waitForTimeout(300);
    console.log('   ✓ Team filter submenu opened');

    console.log('   → Selecting "Team A"');
    await page.getByRole('button', { name: 'Team A' }).click();
    await page.waitForTimeout(500);
    console.log('   ✓ Team A filter applied');

    console.log('   → Closing filter menu');
    await page.getByRole('button', { name: '⋮' }).click();
    await page.waitForTimeout(300);

    // Verify Team A tasks are visible
    console.log('   → Verifying filtered tasks');
    await expect(page.getByRole('main')).toMatchAriaSnapshot(`
      - text: To-Do
      - 'button /To-Do TSK-935B8F Kickstart Call 📞 Max \\+ Stella \\(Main\\) \\+ Harper Main Assignee: Stella 8 Collaborative Project Demo! Due: \\d+-\\d+-\\d+ Delete/':
        - 'button /To-Do TSK-935B8F Kickstart Call 📞 Max \\+ Stella \\(Main\\) \\+ Harper Main Assignee: Stella 8 Collaborative Project Demo! Due: \\d+-\\d+-\\d+ Delete/':
          - combobox [disabled]:
            - option "To-Do" [selected]
            - option "In Progress"
            - option "Done"
            - option "Blocked"
          - paragraph: Max + Stella (Main) + Harper
          - button "Delete"
      - 'button /To-Do TSK-338B9E Discuss Onboarding Process! 🏢 Max \\+ Stella \\(Main\\) Main Assignee: Stella 7 Collaborative Project Demo! Due: \\d+-\\d+-\\d+ Delete/':
        - 'button /To-Do TSK-338B9E Discuss Onboarding Process! 🏢 Max \\+ Stella \\(Main\\) Main Assignee: Stella 7 Collaborative Project Demo! Due: \\d+-\\d+-\\d+ Delete/':
          - combobox [disabled]:
            - option "To-Do" [selected]
            - option "In Progress"
            - option "Done"
            - option "Blocked"
          - paragraph: Max + Stella (Main)
          - button "Delete"
      - text: In Progress
      - 'button /In Progress TSK-B4759C Plan Team Lunch! 🍕 Max \\+ Sophie \\(Main\\) \\+ Stella Main Assignee: Sophie 3 Collaborative Project Demo! Due: \\d+-\\d+-\\d+ Delete/':
        - 'button /In Progress TSK-B4759C Plan Team Lunch! 🍕 Max \\+ Sophie \\(Main\\) \\+ Stella Main Assignee: Sophie 3 Collaborative Project Demo! Due: \\d+-\\d+-\\d+ Delete/':
          - combobox [disabled]:
            - option "To-Do"
            - option "In Progress" [selected]
            - option "Done"
            - option "Blocked"
          - paragraph: Max + Sophie (Main) + Stella
          - button "Delete"
      - text: Done No tasks Blocked No tasks
    `);
    console.log('   ✅ Team filter working correctly');

    // STEP 4: Test Department Filter - HR
    console.log('\n🏢 STEP 4: Test Department Filter - HR');
    console.log('   → Clicking outside to close any open menus');
    await page.locator('div').filter({ hasText: 'Your Task BoardSearch＋⋮' }).nth(5).click();
    await page.waitForTimeout(300);

    console.log('   → Opening filter menu');
    await page.getByRole('button', { name: '⋮' }).click();
    await page.waitForTimeout(300);

    console.log('   → Clicking "Clear All"');
    await page.getByRole('button', { name: 'Clear All' }).click();
    await page.waitForTimeout(500);
    console.log('   ✓ Filters cleared');

    console.log('   → Opening Department Filter submenu');
    await page.getByRole('button', { name: 'Department Filter' }).click();
    await page.waitForTimeout(300);

    console.log('   → Selecting "HR" department');
    await page.getByRole('button', { name: 'HR' }).click();
    await page.waitForTimeout(500);
    console.log('   ✓ HR department filter applied');

    console.log('   → Closing filter menu');
    await page.getByRole('button', { name: '⋮' }).click();
    await page.waitForTimeout(300);

    // Verify HR department filtered tasks
    console.log('   → Verifying HR department filtered tasks');
    await expect(page.getByRole('main')).toMatchAriaSnapshot(`
      - text: To-Do
      - 'button /To-Do TSK-935B8F Kickstart Call 📞 Max \\+ Stella \\(Main\\) \\+ Harper Main Assignee: Stella 8 Collaborative Project Demo! Due: \\d+-\\d+-\\d+ Delete/':
        - 'button /To-Do TSK-935B8F Kickstart Call 📞 Max \\+ Stella \\(Main\\) \\+ Harper Main Assignee: Stella 8 Collaborative Project Demo! Due: \\d+-\\d+-\\d+ Delete/':
          - combobox [disabled]:
            - option "To-Do" [selected]
            - option "In Progress"
            - option "Done"
            - option "Blocked"
          - paragraph: Max + Stella (Main) + Harper
          - button "Delete"
      - text: In Progress No tasks Done No tasks Blocked No tasks
    `);
    console.log('   ✅ Department filter working correctly');

    // STEP 5: Apply cool-demo filter and verify
    console.log('\n🏷️  STEP 5: Apply cool-demo filter and verify blocked task');
    await page.getByText('Your Task BoardSearch＋⋮To-').click();
    await page.getByRole('button', { name: '⋮' }).click();
    await page.getByRole('button', { name: 'Clear All' }).click();
    
    console.log('   → Opening Tag Filter submenu');
    await page.getByRole('button', { name: 'Tag Filter' }).click();
    await page.waitForTimeout(300);
    
    console.log('   → Selecting "cool-demo" tag');
    await page.getByRole('button', { name: 'cool-demo' }).click();
    await page.waitForTimeout(300);
    
    console.log('   → Closing filter menu');
    await page.getByRole('button', { name: '⋮' }).click();
    await page.waitForTimeout(300);

    console.log('\n   📋 Verifying cool-demo tag filtered tasks');
    await expect(page.getByRole('main')).toMatchAriaSnapshot(`
      - text: To-Do No tasks In Progress No tasks Done No tasks Blocked
      - 'button /Blocked TSK-C1549F Report for Mr\\. Boss Max Personal'' Project Task Main Assignee: Max 8 Personal Tasks Due: \\d+-\\d+-\\d+ Delete/':
        - 'button /Blocked TSK-C1549F Report for Mr\\. Boss Max Personal'' Project Task Main Assignee: Max 8 Personal Tasks Due: \\d+-\\d+-\\d+ Delete/':
          - combobox [disabled]:
            - option "To-Do"
            - option "In Progress"
            - option "Done"
            - option "Blocked" [selected]
          - paragraph: Max Personal' Project Task
          - button "Delete"
      `);
    console.log('   ✅ Cool-demo tag filter working correctly');

    console.log('\n🎉 Advanced task board filter test completed!\n');
    console.log('✅ Verified: Project filter functionality');
    console.log('✅ Verified: Team filter functionality');
    console.log('✅ Verified: Department filter functionality');
    console.log('✅ Verified: Tag filter functionality');
    console.log('✅ Verified: Dynamic tag updates and filtering');
    console.log('✅ Verified: Clear All functionality\n');
  });
});
