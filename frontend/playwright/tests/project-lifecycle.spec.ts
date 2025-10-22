import { test, expect, Page } from '@playwright/test';
import { AUTH_PATHS } from './fixtures/auth-paths';

/**
 * Project Creation, Edit, and Deletion Test
 * - Tests full lifecycle of a project for HR user
 * - Creates a project, edits it, and deletes it
 * - Verifies each action completes successfully
 */

test.describe('Project Lifecycle - HR User', () => {
  test.use({
    storageState: AUTH_PATHS.hr,
  });

  // Use a unique timestamp to avoid conflicts
  const timestamp = Date.now();
  const PROJECT_NAME = `HR Test Project ${timestamp}`;
  const PROJECT_DESC = 'Test project for HR user lifecycle testing';
  const EDITED_NAME = `HR Test Project Edited ${timestamp}`;
  const EDITED_DESC = 'Updated description for HR test project';

  // ==========================================
  // HELPER FUNCTIONS
  // ==========================================

  async function navigateToProjects(page: Page) {
    console.log('   → Navigating to projects page');
    await page.goto('/projects');
    await page.waitForLoadState('networkidle');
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

    await page.waitForLoadState('networkidle');

    // Verify project creation by checking header contains the project name
    await expect(page.locator('h1')).toContainText(name);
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

    await page.waitForLoadState('networkidle');

    // Verify edit by checking if new name appears in header
    await expect(page.locator('h1')).toContainText(newName);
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

    await page.waitForLoadState('networkidle');

    // Verify project is gone
    await expect(page.getByText(projectName)).toHaveCount(0, { timeout: 3000 });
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

test.describe('Project Lifecycle - Manager User', () => {
  test.use({
    storageState: AUTH_PATHS.manager,
  });

  // Use a unique timestamp to avoid conflicts
  const timestamp = Date.now();
  const PROJECT_NAME = `Manager Test Project ${timestamp}`;
  const PROJECT_DESC = 'Test project for Manager user lifecycle testing';
  const EDITED_NAME = `Manager Test Project Edited ${timestamp}`;
  const EDITED_DESC = 'Updated description for Manager test project';

  // ==========================================
  // HELPER FUNCTIONS
  // ==========================================

  async function navigateToProjects(page: Page) {
    console.log('   → Navigating to projects page');
    await page.goto('/projects');
    await page.waitForLoadState('networkidle');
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

    await page.waitForLoadState('networkidle');

    // Verify project creation by checking header contains the project name
    await expect(page.locator('h1')).toContainText(name);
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

    await page.waitForLoadState('networkidle');

    // Verify edit by checking if new name appears in header
    await expect(page.locator('h1')).toContainText(newName);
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

    await page.waitForLoadState('networkidle');

    // Verify project is deleted - text should not be found
    await expect(page.getByText(projectName)).toHaveCount(0, { timeout: 3000 });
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

test.describe('Project Access Control - Staff User', () => {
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
    await page.waitForLoadState('networkidle');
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

    console.log('\n✅ Staff user access control verified - cannot create projects!\n');
  });
});