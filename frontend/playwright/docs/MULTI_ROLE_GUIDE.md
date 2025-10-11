# Multi-Role Authentication Guide

## 🎭 Overview

Your Playwright tests now support **multiple user roles** with separate authentication states!

## 👥 Available Test Users

| Role | Email | Password | Auth File |
|------|-------|----------|-----------|
| **Manager** | `manager@fairprice.com` | `spm123` | `manager.json` |
| **Staff** | `staff@fairprice.com` | `spm123` | `staff.json` |
| **HR** | `hr@fairprice.com` | `spm123` | `hr.json` |

All credentials are defined in: `e2e/fixtures/test-users.ts`

---

## 🚀 How It Works

### During Setup (runs once):

```bash
bun run test:e2e
```

The `auth.setup.ts` file creates **3 separate authentication states**:

1. ✅ Logs in as **manager** → saves to `playwright/.auth/manager.json`
2. ✅ Logs in as **staff** → saves to `playwright/.auth/staff.json`
3. ✅ Logs in as **hr** → saves to `playwright/.auth/hr.json`

### During Tests:

Tests can use **any role** by specifying the auth state!

---

## 📝 Writing Role-Specific Tests

### Option 1: Default Role (Manager)

By default, all tests use the **manager** role:

```typescript
import { test, expect } from '@playwright/test';

test('manager can edit projects', async ({ page }) => {
  // You're logged in as manager@fairprice.com
  await page.goto('/projects');
  
  // Test manager-specific actions
  await page.getByRole('button', { name: 'Delete Project' }).click();
});
```

### Option 2: Override Role Per Test Suite

Use `test.use()` to change roles for an entire describe block:

```typescript
import { test, expect } from '@playwright/test';

test.describe('Staff Tests', () => {
  // All tests in this block use staff credentials
  test.use({ storageState: './playwright/.auth/staff.json' });

  test('staff can view projects', async ({ page }) => {
    // You're logged in as staff@fairprice.com
    await page.goto('/projects');
    
    // Test staff-specific permissions
    await expect(page.getByRole('button', { name: 'Delete' }))
      .not.toBeVisible(); // Staff can't delete
  });

  test('staff can add tasks', async ({ page }) => {
    // Still logged in as staff
    await page.goto('/projects/123');
    // ...
  });
});
```

### Option 3: Override Role Per Individual Test

```typescript
test('hr can access payroll', async ({ page }) => {
  // Override just for this test
  await page.request.storageState('./playwright/.auth/hr.json');
  
  await page.goto('/payroll');
  // You're logged in as hr@fairprice.com
});
```

---

## 💡 Real-World Examples

### Example 1: Test Permission Differences

```typescript
test.describe('Project Deletion', () => {
  test('manager can delete projects', async ({ page }) => {
    // Default: logged in as manager
    await page.goto('/projects');
    
    const deleteBtn = page.getByRole('button', { name: 'Delete Project' });
    await expect(deleteBtn).toBeVisible();
    await deleteBtn.click();
    await expect(page.getByText('Project deleted')).toBeVisible();
  });

  test('staff cannot delete projects', async ({ page }) => {
    // Override to staff
    test.use({ storageState: './playwright/.auth/staff.json' });
    
    await page.goto('/projects');
    
    // Staff should not see delete button
    await expect(page.getByRole('button', { name: 'Delete Project' }))
      .not.toBeVisible();
  });
});
```

### Example 2: Role-Based Workflows

```typescript
// Manager creates a project
test.describe('Manager Workflows', () => {
  test('create and assign project', async ({ page }) => {
    await page.goto('/projects');
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.fill('[name="title"]', 'Test Project');
    await page.click('button:has-text("Create")');
    // ...
  });
});

// Staff works on assigned project
test.describe('Staff Workflows', () => {
  test.use({ storageState: './playwright/.auth/staff.json' });
  
  test('complete assigned tasks', async ({ page }) => {
    await page.goto('/projects');
    await page.click('text=Test Project'); // Assigned by manager
    await page.getByRole('checkbox', { name: 'Task 1' }).check();
    // ...
  });
});

// HR reviews project allocations
test.describe('HR Workflows', () => {
  test.use({ storageState: './playwright/.auth/hr.json' });
  
  test('view staff allocations', async ({ page }) => {
    await page.goto('/allocations');
    await expect(page.getByText('Test Project')).toBeVisible();
    // ...
  });
});
```

---

## 🎨 Best Practices

### 1. Organize Tests by Role

```
e2e/
├── manager/
│   ├── project-management.spec.ts
│   ├── user-administration.spec.ts
├── staff/
│   ├── task-completion.spec.ts
│   ├── time-tracking.spec.ts
├── hr/
│   ├── staff-allocation.spec.ts
│   ├── payroll.spec.ts
```

### 2. Test Permission Boundaries

Always test what users **can** and **cannot** do:

```typescript
test.describe('Permission Tests', () => {
  test('manager can delete', async ({ page }) => {
    await page.goto('/projects');
    await expect(page.getByRole('button', { name: 'Delete' }))
      .toBeVisible(); ✅
  });

  test('staff cannot delete', async ({ page }) => {
    test.use({ storageState: './playwright/.auth/staff.json' });
    await page.goto('/projects');
    await expect(page.getByRole('button', { name: 'Delete' }))
      .not.toBeVisible(); ✅
  });
});
```

### 3. Use Descriptive Test Names

```typescript
// ❌ Bad
test('test project editing', async ({ page }) => { ... });

// ✅ Good
test('manager can edit project details', async ({ page }) => { ... });
test('staff can view but not edit projects', async ({ page }) => { ... });
test('hr can view staff allocations on projects', async ({ page }) => { ... });
```

---

## 🔧 Adding New Roles

### 1. Add to test-users.ts

```typescript
export const TEST_USERS = {
  manager: { ... },
  staff: { ... },
  hr: { ... },
  admin: {  // New role!
    email: 'admin@fairprice.com',
    password: 'spm123',
    role: 'admin',
  },
} as const;
```

### 2. Add to auth.setup.ts

```typescript
setup('authenticate as admin', async ({ page }) => {
  const user = TEST_USERS.admin;
  const authFile = path.join(__dirname, '../playwright/.auth/admin.json');
  await authenticateUser(page, user.email, user.password, user.role, authFile);
});
```

### 3. Use in tests

```typescript
test.use({ storageState: './playwright/.auth/admin.json' });
```

---

## 🎯 Quick Reference

### Run all tests (all roles):
```bash
bun run test:e2e
```

### Run tests for specific role (using grep):
```bash
# Run only manager tests
bun run test:e2e -- --grep "manager"

# Run only staff tests
bun run test:e2e -- --grep "staff"

# Run only hr tests
bun run test:e2e -- --grep "hr"
```

### Debug a specific role:
```bash
# Set role in test, then:
bun run test:e2e:debug
```

---

## 📊 What You Can Test

### Manager Role Tests
- ✅ Create/edit/delete projects
- ✅ Assign staff to projects
- ✅ Approve timesheets
- ✅ Generate reports

### Staff Role Tests
- ✅ View assigned projects
- ✅ Complete tasks
- ✅ Log time
- ✅ Cannot delete projects
- ✅ Cannot access admin features

### HR Role Tests
- ✅ View all staff
- ✅ See project allocations
- ✅ Access payroll features
- ✅ Cannot edit projects directly

---

## 🎉 Summary

You now have:
- ✅ 3 authenticated user roles (manager, staff, hr)
- ✅ Separate auth states for each role
- ✅ Easy role switching via `test.use()`
- ✅ Template tests showing role-based testing
- ✅ Centralized credential management

**Test different user experiences and permissions with ease!** 🎭
