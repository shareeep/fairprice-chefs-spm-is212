import { test, expect, Page } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';

/**
 * Playwright E2E: Project Creation, Edit, and Deletion Test
 * - Tests full lifecycle of a project for HR user
 * - Creates a project, edits it, and deletes it
 * - Verifies each action completes successfully
 */

test.describe('Playwright E2E: Project Lifecycle - HR User', () => {
  test.use({
    storageState: AUTH_PATHS.hr,
  });

  // Use a unique timestamp to avoid conflicts
  const timestamp = Date.now();
  const PROJECT_NAME = `Playwright E2E HR Project ${timestamp}`;
  const PROJECT_DESC = 'Playwright E2E: Test project for HR user lifecycle testing';
  const EDITED_NAME = `Playwright E2E HR Project Edited ${timestamp}`;
  const EDITED_DESC = 'Playwright E2E: Updated description for HR test project';

  // ==========================================
  // HELPER FUNCTIONS
  // ==========================================

  async function navigateToProjects(page: Page) {
    console.log('   → Navigating to projects page');
    await page.goto('/projects');
    await page.waitForLoadState('domcontentloaded');
    console.log('   ✓ Navigated to /projects');
  }

  async function createProject(page: Page, name: string, description: string) {
    console.log(`\n   → Opening create project dialog`);
    await page.getByRole('button', { name: '+ New' }).click();
    console.log('   ✓ Clicked "+ New" button');

    await expect(page.getByRole('dialog')).toBeVisible();
    console.log('   ✓ Create dialog appeared');

    console.log(`   → Filling project form`);
    await page.getByRole('textbox', { name: 'Project Name' }).fill(name);
    await page.getByRole('textbox', { name: 'Description' }).fill(description);
    console.log('   ✓ Filled project form');

    console.log(`   → Submitting project creation`);
    await page.getByRole('button', { name: 'Create Project' }).click();
    console.log('   ✓ Clicked "Create Project"');

    await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 5000 });
    console.log('   ✓ Dialog closed');

    await page.waitForTimeout(500);

    // Click on the project card to navigate to it (in case app selects a different project)
    console.log(`   → Navigating to created project`);
    await page.getByRole('heading', { name, level: 3 }).click();
    await page.waitForTimeout(300);

    // Verify project creation by checking header contains the project name
    await expect(page.locator('h1')).toContainText(name, { timeout: 5000 });
    console.log('   ✅ Project created successfully!');
  }

  async function editProject(page: Page, newName: string, newDescription: string) {
    console.log(`\n   → Opening edit project dialog`);
    await page.getByRole('button', { name: 'Edit Project' }).click();
    console.log('   ✓ Clicked "Edit Project" button');

    await expect(page.getByRole('dialog')).toBeVisible();
    console.log('   ✓ Edit dialog appeared');

    console.log(`   → Updating project form`);
    await page.getByRole('textbox', { name: 'Project Name' }).clear();
    await page.getByRole('textbox', { name: 'Project Name' }).fill(newName);

    await page.getByRole('textbox', { name: 'Description' }).clear();
    await page.getByRole('textbox', { name: 'Description' }).fill(newDescription);
    console.log('   ✓ Updated project form');

    console.log(`   → Submitting project update`);
    await page.getByRole('button', { name: 'Update Project' }).click();
    console.log('   ✓ Clicked "Update Project"');

    await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 5000 });
    console.log('   ✓ Dialog closed');

    await page.waitForTimeout(1000);

    // Verify edit by checking if new name appears in the h1 header (wait for potential navigation)
    await expect(page.locator('h1')).toContainText(newName, { timeout: 5000 });
    console.log('   ✅ Project edited successfully!');
  }

  async function deleteProject(page: Page, projectName: string) {
    console.log(`\n   → Opening delete confirmation`);
    await page.getByRole('button', { name: 'Edit Project' }).click();
    console.log('   ✓ Clicked "Edit Project" button');

    await expect(page.getByRole('dialog')).toBeVisible();
    console.log('   ✓ Edit dialog appeared');

    console.log(`   → Requesting project deletion`);
    await page.getByRole('button', { name: 'Delete Project' }).click();
    console.log('   ✓ Clicked "Delete Project"');

    await expect(page.getByRole('dialog', { name: 'Confirm Delete' })).toBeVisible();
    console.log('   ✓ Confirmation dialog appeared');

    console.log(`   → Confirming deletion`);
    await page.getByRole('button', { name: 'Yes, Delete' }).click();
    console.log('   ✓ Confirmed deletion');

    await page.waitForTimeout(1000);

    // Verify project is deleted - should not find project card in the list
    await expect(page.getByRole('heading', { name: projectName, level: 3 })).not.toBeVisible({ timeout: 3000 });
    console.log('   ✅ Project deleted successfully!');
  }

  // ==========================================
  // MAIN TEST
  // ==========================================

  test('Create, edit, and delete a project', async ({ page, browserName }) => {
    // Skip if not chromium
    test.skip(browserName !== 'chromium', 'This test only runs on Chromium');

    console.log(`\n🚀 Starting project lifecycle test for HR user\n`);

    // STEP 1: Navigate to projects
    console.log('📍 STEP 1: Navigate to Projects');
    await navigateToProjects(page);

    // STEP 2: Create a project
    console.log(`\n📝 STEP 2: Create Project`);
    console.log(`   Project: "${PROJECT_NAME}"`);
    await createProject(page, PROJECT_NAME, PROJECT_DESC);

    // STEP 3: Edit the project
    console.log(`\n✏️  STEP 3: Edit Project`);
    console.log(`   New name: "${EDITED_NAME}"`);
    await editProject(page, EDITED_NAME, EDITED_DESC);

    // STEP 4: Delete the project
    console.log(`\n🗑️  STEP 4: Delete Project`);
    await deleteProject(page, EDITED_NAME);

    console.log('\n🎉 Project lifecycle test completed!\n');
  });
});

// ==========================================
// MANAGER USER TEST SUITE
// ==========================================

test.describe('Playwright E2E: Project Lifecycle - Manager User', () => {
  test.use({
    storageState: AUTH_PATHS.manager,
  });

  // Use a unique timestamp to avoid conflicts
  const timestamp = Date.now();
  const PROJECT_NAME = `Playwright E2E Manager Project ${timestamp}`;
  const PROJECT_DESC = 'Playwright E2E: Test project for Manager user lifecycle testing';
  const EDITED_NAME = `Playwright E2E Manager Project Edited ${timestamp}`;
  const EDITED_DESC = 'Playwright E2E: Updated description for Manager test project';

  // ==========================================
  // HELPER FUNCTIONS
  // ==========================================

  async function navigateToProjects(page: Page) {
    console.log('   → Navigating to projects page');
    await page.goto('/projects');
    await page.waitForLoadState('domcontentloaded');
    console.log('   ✓ Navigated to /projects');
  }

  async function createProject(page: Page, name: string, description: string) {
    console.log(`\n   → Opening create project dialog`);
    await page.getByRole('button', { name: '+ New' }).click();
    console.log('   ✓ Clicked "+ New" button');

    await expect(page.getByRole('dialog')).toBeVisible();
    console.log('   ✓ Create dialog appeared');

    console.log(`   → Filling project form`);
    await page.getByRole('textbox', { name: 'Project Name' }).fill(name);
    await page.getByRole('textbox', { name: 'Description' }).fill(description);
    console.log('   ✓ Filled project form');

    console.log(`   → Submitting project creation`);
    await page.getByRole('button', { name: 'Create Project' }).click();
    console.log('   ✓ Clicked "Create Project"');

    await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 5000 });
    console.log('   ✓ Dialog closed');

    await page.waitForTimeout(500);

    // Click on the project card to navigate to it (in case app selects a different project)
    console.log(`   → Navigating to created project`);
    await page.getByRole('heading', { name, level: 3 }).click();
    await page.waitForTimeout(300);

    // Verify project creation by checking header contains the project name
    await expect(page.locator('h1')).toContainText(name, { timeout: 5000 });
    console.log('   ✅ Project created successfully!');
  }

  async function editProject(page: Page, newName: string, newDescription: string) {
    console.log(`\n   → Opening edit project dialog`);
    await page.getByRole('button', { name: 'Edit Project' }).click();
    console.log('   ✓ Clicked "Edit Project" button');

    await expect(page.getByRole('dialog')).toBeVisible();
    console.log('   ✓ Edit dialog appeared');

    console.log(`   → Updating project form`);
    await page.getByRole('textbox', { name: 'Project Name' }).clear();
    await page.getByRole('textbox', { name: 'Project Name' }).fill(newName);

    await page.getByRole('textbox', { name: 'Description' }).clear();
    await page.getByRole('textbox', { name: 'Description' }).fill(newDescription);
    console.log('   ✓ Updated project form');

    console.log(`   → Submitting project update`);
    await page.getByRole('button', { name: 'Update Project' }).click();
    console.log('   ✓ Clicked "Update Project"');

    await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 5000 });
    console.log('   ✓ Dialog closed');

    await page.waitForTimeout(1000);

    // Verify edit by checking if new name appears in the h1 header (wait for potential navigation)
    await expect(page.locator('h1')).toContainText(newName, { timeout: 5000 });
    console.log('   ✅ Project edited successfully!');
  }

  async function deleteProject(page: Page, projectName: string) {
    console.log(`\n   → Opening delete confirmation`);
    await page.getByRole('button', { name: 'Edit Project' }).click();
    console.log('   ✓ Clicked "Edit Project" button');

    await expect(page.getByRole('dialog')).toBeVisible();
    console.log('   ✓ Edit dialog appeared');

    console.log(`   → Requesting project deletion`);
    await page.getByRole('button', { name: 'Delete Project' }).click();
    console.log('   ✓ Clicked "Delete Project"');

    await expect(page.getByRole('dialog', { name: 'Confirm Delete' })).toBeVisible();
    console.log('   ✓ Confirmation dialog appeared');

    console.log(`   → Confirming deletion`);
    await page.getByRole('button', { name: 'Yes, Delete' }).click();
    console.log('   ✓ Confirmed deletion');

    await page.waitForTimeout(1000);

    // Verify project is deleted - should not find project card in the list
    await expect(page.getByRole('heading', { name: projectName, level: 3 })).not.toBeVisible({ timeout: 3000 });
    console.log('   ✅ Project deleted successfully!');
  }

  // ==========================================
  // MAIN TEST
  // ==========================================

  test('Create, edit, and delete a project', async ({ page, browserName }) => {
    // Skip if not chromium
    test.skip(browserName !== 'chromium', 'This test only runs on Chromium');

    console.log(`\n🚀 Starting project lifecycle test for Manager user\n`);

    // STEP 1: Navigate to projects
    console.log('📍 STEP 1: Navigate to Projects');
    await navigateToProjects(page);

    // STEP 2: Create a project
    console.log(`\n📝 STEP 2: Create Project`);
    console.log(`   Project: "${PROJECT_NAME}"`);
    await createProject(page, PROJECT_NAME, PROJECT_DESC);

    // STEP 3: Edit the project
    console.log(`\n✏️  STEP 3: Edit Project`);
    console.log(`   New name: "${EDITED_NAME}"`);
    await editProject(page, EDITED_NAME, EDITED_DESC);

    // STEP 4: Delete the project
    console.log(`\n🗑️  STEP 4: Delete Project`);
    await deleteProject(page, EDITED_NAME);

    console.log('\n🎉 Project lifecycle test completed!\n');
  });
});

// ==========================================
// STAFF USER TEST SUITE
// ==========================================

test.describe('Playwright E2E: Project Access Control - Staff User', () => {
  test.use({
    storageState: AUTH_PATHS.staff,
  });

  test('Staff user cannot create projects - button is disabled', async ({ page, browserName }) => {
    // Skip if not chromium
    test.skip(browserName !== 'chromium', 'This test only runs on Chromium');

    console.log(`\n🚀 Starting project access control test for Staff user\n`);

    // STEP 1: Navigate to projects page
    console.log('📍 STEP 1: Navigate to Projects');
    await page.goto('/projects');
    await page.waitForLoadState('domcontentloaded');
    console.log('   ✓ Navigated to /projects');

    // STEP 2: Verify "+ New" button is disabled
    console.log('\n🔒 STEP 2: Verify "+ New" Button is Disabled');
    console.log('   → Checking button disabled state');
    
    const newButton = page.getByRole('button', { name: '+ New' });
    
    // Verify button exists
    await expect(newButton).toBeVisible();
    console.log('   ✓ "+ New" button is visible');
    
    // Verify button is disabled
    await expect(newButton).toBeDisabled();
    console.log('   ✓ "+ New" button is disabled');

    // STEP 3: Attempt to click and verify no dialog appears (or error message shows)
    console.log('\n🚫 STEP 3: Verify Clicking Does Nothing');
    console.log('   → Attempting to click disabled button');
    
    // Try to force click (should do nothing since it's disabled)
    await newButton.click({ force: true }).catch(() => {
      console.log('   ✓ Click blocked (expected behavior)');
    });
    
    // Verify no dialog appeared
    await expect(page.getByRole('dialog')).not.toBeVisible();
    console.log('   ✓ No dialog appeared');

    // Check if there's a toast/alert message (common pattern for permission errors)
    // Adjust the selector based on your actual toast/alert component
    const toast = page.locator('[role="alert"], [data-sonner-toast], .toast, [class*="toast"]').first();
    const hasToast = await toast.isVisible().catch(() => false);
    
    if (hasToast) {
      const toastText = await toast.textContent();
      console.log(`   ℹ️  Toast message: "${toastText}"`);
    } else {
      console.log('   ℹ️  No toast/alert message displayed');
    }

    console.log('\n✅ Staff user access control verified - cannot create projects!\n');
  });
});