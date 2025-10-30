import { test, expect } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';

/**
 * Helper function to generate a random number between min and max (inclusive)
 * that is different from the current value
 */
function generateDifferentRandomNumber(currentValue: number, min: number, max: number): number {
  let newValue: number;
  do {
    newValue = Math.floor(Math.random() * (max - min + 1)) + min;
  } while (newValue === currentValue);
  return newValue;
}

test.describe('Timesheet and Hours Management', () => {
  test.use({ 
    storageState: AUTH_PATHS.manager,
  });

  test('manager logs hours in timesheet and checks hours summary', async ({ page, browserName }) => {
    // Skip if not chromium
    test.skip(browserName !== 'chromium', 'This test only runs on Chromium');

    console.log(`\n🚀 Starting timesheet and hours management test for Manager user\n`);

    // STEP 1: Navigate to projects page (already authenticated as manager)
    console.log('📍 STEP 1: Navigate to Projects');
    console.log('   → Navigating to projects page');
    await page.goto('/projects');
    await page.waitForLoadState('domcontentloaded');
    console.log('   ✓ Navigated to /projects as manager');

    // STEP 2: Navigate to Timesheet page
    console.log('\n⏱️  STEP 2: Navigate to Timesheet');
    console.log('   → Navigating to timesheet page');
    await page.goto('/timesheet');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(500);
    console.log('   ✓ Navigated to /timesheet');
    
    await expect(page.getByRole('row', { name: 'Collaborative Project Demo!' })).toBeVisible();
    console.log('   ✓ Project row is visible');

    // STEP 3: Log hours in timesheet
    console.log('\n📝 STEP 3: Log Hours in Timesheet');
    console.log('   → Getting current hours value');
    const hoursInput = page.getByRole('textbox', { name: /^\d+$/ }).first();
    await hoursInput.click();
    const currentValue = await hoursInput.inputValue();
    const currentHours = parseFloat(currentValue);
    console.log(`   ✓ Current hours: ${currentHours}`);

    // Generate a different random number between 10 and 48
    const newHours = generateDifferentRandomNumber(currentHours, 10, 48);
    console.log(`   → Updating hours to: ${newHours}`);

    // Clear and fill with new random hours
    await hoursInput.clear();
    await hoursInput.fill(newHours.toString());
    console.log('   ✓ Entered new hours value');

    // Save the changes
    console.log('   → Saving timesheet changes');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('tbody')).toContainText('Saved');
    console.log('   ✅ Timesheet saved successfully!');

    // STEP 4: Navigate to Hours Summary tab
    console.log('\n📊 STEP 4: Check Hours Reports');
    console.log('   → Navigating to Hours Reports');
    await page.getByRole('button', { name: 'Hours Reports' }).click();
    await page.waitForTimeout(500);
    await expect(page.getByRole('heading', { name: 'Hours Reports' })).toBeVisible();
    console.log('   ✓ Hours Reports page loaded');

    // STEP 5: Select project and verify hours summary
    console.log('\n🔍 STEP 5: Verify Hours Summary');
    console.log('   → Selecting project from dropdown');
    await page.getByRole('combobox').click();
    await page.getByRole('option', { name: 'Collaborative Project Demo!' }).click();
    await page.waitForTimeout(300);
    console.log('   ✓ Selected "Collaborative Project Demo!"');

    // Verify the Hours Reports page structure
    console.log('   → Verifying report structure');
    await expect(page.getByRole('heading', { name: 'Collaborative Project Demo!' })).toBeVisible();
    await expect(page.getByText('Total logged hours across all members in this project.')).toBeVisible();
    console.log('   ✓ Project report header visible');
    
    // Verify that hours are displayed in the summary table
    await expect(page.getByRole('table')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'User' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Hours' })).toBeVisible();
    console.log('   ✓ Hours table visible with headers');
    
    // Verify Max appears in the hours summary
    await expect(page.getByRole('cell', { name: 'Max' })).toBeVisible();
    console.log('   ✓ Manager "Max" appears in hours summary');
    
    // Verify that hours value is displayed (using regex to match any decimal number)
    await expect(page.locator('tbody').getByText(/\d+\.\d+/).first()).toBeVisible();
    console.log('   ✓ Hours values displayed in table');

    console.log('\n🎉 Timesheet and hours management test completed!\n');
  });
});
