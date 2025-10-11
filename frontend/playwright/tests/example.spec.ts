import { test, expect } from '@playwright/test';

test.describe('Homepage', () => {
  test('should load successfully', async ({ page }) => {
    await page.goto('/');
    
    // Check that the root element is visible
    await expect(page.locator('#root')).toBeVisible();
  });

  test('should have the correct title', async ({ page }) => {
    await page.goto('/');
    
    // Adjust this based on your actual page title
    await expect(page).toHaveTitle(/FairPrice|SPM/);
  });
});

test.describe('Navigation', () => {
  test('should be able to navigate', async ({ page }) => {
    await page.goto('/');
    
    // Wait for the app to load
    await page.waitForLoadState('networkidle');
    
    // Check that we can see the main content
    const root = page.locator('#root');
    await expect(root).toBeVisible();
    
    // Add more specific navigation tests based on your app structure
    // For example:
    // await page.click('text=Projects');
    // await expect(page).toHaveURL(/\/projects/);
  });
});
