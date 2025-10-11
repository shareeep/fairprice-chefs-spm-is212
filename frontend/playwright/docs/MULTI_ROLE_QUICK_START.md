# 🎭 Multi-Role Authentication - Quick Start

## What Changed

Your Playwright tests now support **3 different user roles**!

```
✅ Manager  → manager@fairprice.com (default)
✅ Staff    → staff@fairprice.com
✅ HR       → hr@fairprice.com
```

All passwords: `spm123`

---

## Files Created

```
e2e/
├── fixtures/
│   ├── test-users.ts          # ✅ User credentials
│   └── auth-fixtures.ts       # ✅ Auth helpers
├── auth.setup.ts              # ✅ Updated: authenticates all 3 roles
├── project-edit.spec.ts       # ✅ Updated: shows role examples
└── MULTI_ROLE_GUIDE.md        # ✅ Complete guide
```

---

## How to Use

### Default (Manager)

```typescript
test('edit project', async ({ page }) => {
  // Logged in as manager by default
  await page.goto('/projects');
});
```

### Switch to Different Role

```typescript
test.describe('Staff Tests', () => {
  test.use({ storageState: './playwright/.auth/staff.json' });
  
  test('view projects', async ({ page }) => {
    // Now logged in as staff
    await page.goto('/projects');
  });
});
```

---

## Run Tests

```bash
# Authenticates all 3 roles, then runs tests
bun run test:e2e

# Run only manager tests
bun run test:e2e -- --grep "manager"

# Run only staff tests  
bun run test:e2e -- --grep "staff"

# Run only hr tests
bun run test:e2e -- --grep "hr"
```

---

## Example: Testing Permissions

```typescript
// Manager can delete
test('manager can delete projects', async ({ page }) => {
  await page.goto('/projects');
  await expect(page.getByRole('button', { name: 'Delete' }))
    .toBeVisible(); // ✅ Should see button
});

// Staff cannot delete
test.describe('Staff Permissions', () => {
  test.use({ storageState: './playwright/.auth/staff.json' });
  
  test('staff cannot delete projects', async ({ page }) => {
    await page.goto('/projects');
    await expect(page.getByRole('button', { name: 'Delete' }))
      .not.toBeVisible(); // ✅ Should NOT see button
  });
});
```

---

## What Happens During Setup

When you run tests, `auth.setup.ts`:

1. ✅ Logs in as **manager** → saves `playwright/.auth/manager.json`
2. ✅ Logs in as **staff** → saves `playwright/.auth/staff.json`
3. ✅ Logs in as **hr** → saves `playwright/.auth/hr.json`

Then all your tests reuse these saved states! 🚀

---

## Benefits

- ⚡ Test different user permissions
- 🎯 Verify role-based access control
- 🔒 Ensure staff can't access manager features
- 📊 Test complete user workflows per role

---

## Next Steps

1. **Run tests** to generate all 3 auth states:
   ```bash
   bun run test:e2e
   ```

2. **Use codegen** to record role-specific actions:
   ```bash
   bun run test:e2e:codegen
   ```
   
3. **Write permission tests** - verify what each role can/cannot do

4. **Read the full guide**: `e2e/MULTI_ROLE_GUIDE.md`

---

**You can now test as manager, staff, or HR with a single line of code!** 🎉
