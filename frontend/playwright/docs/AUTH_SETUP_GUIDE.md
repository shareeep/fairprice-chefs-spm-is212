# Authentication Setup Guide

## ✅ Setup Complete!

Your Playwright tests now use a **reusable authentication system** that logs in once and reuses the session for all tests!

## 📁 Files Created

```
frontend/
├── e2e/
│   ├── auth.setup.ts          # Authentication setup (runs once)
│   ├── project-edit.spec.ts   # Example authenticated test
│   └── example.spec.ts        # Basic example test
├── playwright/
│   └── .auth/
│       ├── .gitignore         # Protects sensitive auth data
│       └── user.json          # (Generated) Auth state file
└── playwright.config.ts       # Updated with auth configuration
```

---

## 🚀 How It Works

### 1. **Setup Phase** (runs once before all tests)
```typescript
// e2e/auth.setup.ts
- Logs in with manager@fairprice.com
- Saves cookies/tokens/localStorage to user.json
- All other tests reuse this saved state
```

### 2. **Test Phase** (all tests start logged in)
```typescript
// e2e/project-edit.spec.ts
test('edit project', async ({ page }) => {
  await page.goto('/projects');
  // You're already logged in! 🎉
  // No need to login again
});
```

---

## 🎯 Next Steps: Complete the Project Edit Test

Your `project-edit.spec.ts` has a skeleton - now fill it in!

### Option 1: Use Codegen (Recommended)

1. **Start your dev server** (in one terminal):
   ```bash
   bun run dev
   ```

2. **Start codegen** (in another terminal):
   ```bash
   bun run test:e2e:codegen
   ```

3. **Manually navigate to the projects page**:
   - In the opened browser, go to: `http://localhost:5173/projects`
   - You'll already be logged in! (The codegen browser uses your saved auth state)

4. **Record your actions**:
   - Click on a project
   - Click edit button
   - Change some fields
   - Save the changes
   - Verify success message

5. **Copy the generated code**:
   - Playwright Inspector shows the generated test code
   - Copy and paste it into `e2e/project-edit.spec.ts`
   - Replace the TODO section

### Option 2: Write It Manually

Open `e2e/project-edit.spec.ts` and fill in the test with your actual selectors:

```typescript
test('should edit a project successfully', async ({ page }) => {
  await page.goto('/projects');
  
  // Click first project (adjust selector to match your UI)
  await page.click('[data-testid="project-card"]:first-child');
  // or: await page.click('text=My Project Name');
  
  // Click edit button
  await page.getByRole('button', { name: 'Edit' }).click();
  
  // Update project name
  await page.getByLabel('Project Name').fill('Updated Project Name');
  
  // Save changes
  await page.getByRole('button', { name: 'Save' }).click();
  
  // Verify success
  await expect(page.getByText('Project updated successfully')).toBeVisible();
});
```

---

## 🏃 Running Tests

### Run all tests (with authentication):
```bash
bun run test:e2e
```

**What happens:**
1. ✅ Runs `auth.setup.ts` (logs in, saves state)
2. ✅ Runs all other tests (already logged in)
3. ✅ Each test starts authenticated!

### Run in UI mode (best for development):
```bash
bun run test:e2e:ui
```

### Run with browser visible:
```bash
bun run test:e2e:headed
```

### Debug a specific test:
```bash
bun run test:e2e:debug
```

---

## 🔍 Understanding the Flow

### First Run:
```
1. auth.setup.ts runs
   → Logs in to /login
   → Saves auth state to playwright/.auth/user.json
   
2. example.spec.ts runs
   → Loads user.json (already logged in!)
   → Tests homepage
   
3. project-edit.spec.ts runs
   → Loads user.json (already logged in!)
   → Tests project editing
```

### Subsequent Runs:
```
- If user.json exists and is fresh: Reuse it (fast!)
- If user.json is stale: Re-run auth.setup.ts
- All tests benefit from saved authentication
```

---

## 🎨 Benefits

### ⚡ Speed
- **Without auth setup**: Login 10x for 10 tests = 50 seconds
- **With auth setup**: Login 1x, reuse for 10 tests = 5 seconds

### 🎯 Reliability
- Login once in controlled environment
- Tests don't fail due to flaky auth
- Clear separation: auth vs feature tests

### 🔧 Maintainability
- Login logic in ONE place (`auth.setup.ts`)
- Update credentials in one location
- All tests automatically use updated auth

---

## 🛠️ Customization

### Use Different Credentials

Edit `e2e/auth.setup.ts`:
```typescript
await page.getByRole('textbox', { name: 'Email' }).fill('YOUR_EMAIL');
await page.getByRole('textbox', { name: 'Password' }).fill('YOUR_PASSWORD');
```

### Create Multiple Auth States

For testing different user roles:

```typescript
// e2e/auth-admin.setup.ts
await page.context().storageState({ path: './playwright/.auth/admin.json' });

// e2e/auth-user.setup.ts
await page.context().storageState({ path: './playwright/.auth/user.json' });

// In your test:
test.use({ storageState: './playwright/.auth/admin.json' });
```

### Adjust Wait Conditions

In `auth.setup.ts`, update the wait condition based on your app:
```typescript
// Option 1: Wait for URL
await page.waitForURL(/\/projects/);

// Option 2: Wait for element
await expect(page.getByRole('button', { name: 'Logout' })).toBeVisible();

// Option 3: Wait for network
await page.waitForLoadState('networkidle');
```

---

## 🐛 Troubleshooting

### "Authentication failed" error
- Check if credentials are correct in `auth.setup.ts`
- Verify the wait condition matches your app's behavior
- Check console logs for API errors

### Tests fail with "Not logged in"
- Delete `playwright/.auth/user.json` and re-run tests
- Check if auth state expired (session timeout)
- Verify `storageState` path in `playwright.config.ts`

### "user.json not found"
- Run tests at least once to generate the auth file
- Make sure `auth.setup.ts` runs before other tests

---

## 📚 Further Reading

- [Playwright Authentication Guide](https://playwright.dev/docs/auth)
- [Storage State Documentation](https://playwright.dev/docs/api/class-browsercontext#browser-context-storage-state)
- [Test Fixtures](https://playwright.dev/docs/test-fixtures)

---

## ✨ Summary

You now have:
- ✅ Reusable authentication setup
- ✅ Login happens once per test run
- ✅ All tests start already logged in
- ✅ Faster, more reliable tests
- ✅ Template for project edit test

**Next**: Use codegen to complete `project-edit.spec.ts` and add more authenticated tests! 🚀
