import { test as base, expect } from '@playwright/test';
import path from 'path';
import { TEST_USERS, type UserRole } from '../../../e2e/fixtures/test-users';

/**
 * Authentication helper function
 * Logs in with specified user role and saves auth state
 */
export async function authenticate(
  page: any,
  role: UserRole,
  authFilePath: string
) {
  const user = TEST_USERS[role];
  
  // Navigate to login page
  await page.goto('/login');
  
  // Fill in login credentials
  await page.getByRole('textbox', { name: 'Email' }).click();
  await page.getByRole('textbox', { name: 'Email' }).fill(user.email);
  await page.getByRole('textbox', { name: 'Email' }).press('Tab');
  await page.getByRole('textbox', { name: 'Password' }).fill(user.password);
  
  // Click login button
  await page.getByRole('button', { name: 'Continue' }).click();
  
  // Wait for successful login
  await page.waitForURL(/\/(projects|dashboard|home)/, { timeout: 10000 });
  
  // Verify we're actually logged in
  await expect(page.url()).not.toContain('/login');
  
  // Save signed-in state
  await page.context().storageState({ path: authFilePath });
  
  console.log(`✅ Authenticated as ${role} (${user.email}) - state saved to: ${authFilePath}`);
}

/**
 * Extended test with role-based authentication
 * Usage: test.use({ role: 'manager' }) or test.use({ role: 'staff' })
 */
export const test = base.extend<{ role?: UserRole }>({
  role: ['manager', { option: true }], // Default to manager
  
  storageState: async ({ role }, use) => {
    const authDir = path.join(__dirname, '../playwright/.auth');
    const authFile = path.join(authDir, `${role}.json`);
    
    await use(authFile);
  },
});

export { expect };
