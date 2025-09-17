# Role-Based Access Control (RBAC) Setup Guide

This guide explains how to set up custom claims and role-based access control in your Supabase project.

## Overview

The RBAC system provides:

- **4 Roles**: `staff`, `hr`, `manager`, `admin`
- **Custom JWT Claims**: Roles are embedded in the access token
- **Row Level Security**: Database-level permission enforcement
- **Frontend Helpers**: Easy permission checking in React components

## Setup Steps

### 1. Database Setup

Run these SQL files in your Supabase SQL Editor in order:

1. **`backend/sql/setup_rbac.sql`** - Creates tables, types, and basic RLS policies
2. **`backend/sql/auth_hook.sql`** - Creates the custom access token hook function  
3. **`backend/sql/authorization_helpers.sql`** - Creates helper functions for RLS policies

### 2. Configure Auth Hook in Supabase Dashboard

1. Go to your Supabase Dashboard
2. Navigate to **Authentication** → **Hooks**
3. Create a new **Custom Access Token Hook**
4. Set the **Hook URI** to: `pg-functions://postgres/public.custom_access_token_hook`
5. Enable the hook

### 3. Assign User Roles

After a user signs up, assign them a role by inserting into the `user_roles` table:

```sql
-- Assign admin role to a user
INSERT INTO public.user_roles (user_id, role) 
VALUES ('user-uuid-here', 'admin');

-- Assign hr role to a user  
INSERT INTO public.user_roles (user_id, role)
VALUES ('user-uuid-here', 'hr');
```

### 4. Test the Implementation

1. Sign up a new user
2. Assign them a role using the SQL above
3. Sign out and sign back in (to refresh the JWT)
4. Check the Dashboard - you should see role-based content

## How It Works

### 1. **Custom Claims in JWT**

When a user authenticates, the `custom_access_token_hook` function:

- Looks up the user's role in the `user_roles` table
- Adds it as `app_role` claim to the JWT
- Returns the modified token

**Resulting JWT payload:**

```json
{
  "sub": "user-uuid",
  "email": "user@example.com", 
  "role": "authenticated",
  "app_role": "admin",  // ← Your custom role!
  "aud": "authenticated",
  "exp": 1234567890
}
```

### 2. **Frontend Permission Checking**

The `AuthContext` provides helper functions:

```tsx
const { userRole, hasRole, hasPermission } = useAuth()

// Check specific role
if (hasRole('admin')) {
  // Show admin content
}

// Check specific permission
if (hasPermission('users.write')) {
  // Show edit button
}
```

### 3. **Database Row Level Security**

RLS policies use the JWT claims to enforce permissions:

```sql
-- Only admins can delete users
CREATE POLICY "Only admins can delete users" 
ON users FOR DELETE 
TO authenticated 
USING (
  (auth.jwt() ->> 'app_role')::app_role = 'admin'
);
```

## Role Permissions

| Role | Permissions |
|------|-------------|
| **staff** | `users.read` |
| **hr** | `users.read`, `users.write`, `hr.read`, `hr.write` |
| **manager** | `users.read`, `users.write`, `reports.read`, `reports.write` |
| **admin** | All permissions |

## Adding New Roles/Permissions

### 1. Update the Enum Types

```sql
-- Add new role
ALTER TYPE public.app_role ADD VALUE 'supervisor';

-- Add new permission  
ALTER TYPE public.app_permission ADD VALUE 'inventory.read';
```

### 2. Update Role Permissions

```sql
-- Give supervisors inventory access
INSERT INTO public.role_permissions (role, permission)
VALUES ('supervisor', 'inventory.read');
```

### 3. Update Frontend Types

```typescript
// In src/types/auth.ts
export type AppRole = 'staff' | 'admin' | 'hr' | 'manager' | 'supervisor';

export type AppPermission = 
  | 'users.read' 
  | 'users.write'
  | 'inventory.read' // ← Add new permission
  // ... other permissions
```

## Troubleshooting

### Hook Not Working

- Check that the hook is enabled in the Supabase Dashboard
- Verify the function exists and has proper permissions
- Check the Postgres logs for any errors

### Roles Not Appearing

- Make sure the user has a role assigned in `user_roles` table
- Sign out and sign back in to refresh the JWT
- Check browser dev tools for JWT content using jwt.io

### RLS Policies Not Working

- Ensure RLS is enabled on the table: `ALTER TABLE table_name ENABLE ROW LEVEL SECURITY;`
- Check that policies are created and active
- Test policies using different user accounts

## Security Notes

- Custom claims are **read-only** on the frontend
- Roles are **server-side validated** through RLS
- The auth hook function has **restricted permissions**
- Never expose the `service_role` key on the frontend

## Example Usage

See `src/components/RoleBasedComponent.tsx` for a complete example of how to use roles and permissions in your React components.
