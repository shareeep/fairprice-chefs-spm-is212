import { test as setup, expect, Page } from "@playwright/test";
import path from "path";
import { fileURLToPath } from "url";
import { TEST_USERS } from "./fixtures/test-users";

// ESM-safe __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Authentication setup for multiple user roles
 * Creates separate auth states for manager, staff, and hr users
 */

// Helper function to authenticate a user
async function authenticateUser(
  page: Page,
  email: string,
  password: string,
  role: string,
  authFile: string
) {
  console.log(`🔐 Authenticating as ${role} (${email})...`);

  // Navigate to login page
  await page.goto("/login");

  // Fill in login credentials
  await page.getByRole("textbox", { name: "Email" }).click();
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("textbox", { name: "Email" }).press("Tab");
  await page.getByRole("textbox", { name: "Password" }).fill(password);

  // Click login button
  await page.getByRole("button", { name: "Continue" }).click();

  // Wait for successful login
  await page.waitForURL(/\/(projects|dashboard|home)/, { timeout: 10000 });

  // Verify we're actually logged in
  await expect(page.url()).not.toContain("/login");

  // Save signed-in state
  await page.context().storageState({ path: authFile });

  console.log(
    `✅ ${role} authentication successful - state saved to: ${authFile}`
  );
}

// Setup authentication for Manager
setup("authenticate as manager", async ({ page }) => {
  const user = TEST_USERS.manager;
  const authFile = path.join(__dirname, "../.auth/manager.json");
  await authenticateUser(page, user.email, user.password, user.role, authFile);
});

// Setup authentication for Staff
setup("authenticate as staff", async ({ page }) => {
  const user = TEST_USERS.staff;
  const authFile = path.join(__dirname, "../.auth/staff.json");
  await authenticateUser(page, user.email, user.password, user.role, authFile);
});

// Setup authentication for HR
setup("authenticate as hr", async ({ page }) => {
  const user = TEST_USERS.hr;
  const authFile = path.join(__dirname, "../.auth/hr.json");
  await authenticateUser(page, user.email, user.password, user.role, authFile);
});
