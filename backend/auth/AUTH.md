# 🔐 Authentication System Documentation

## Overview

Supabase-based authentication with custom JWT claims and role-based access control.

**Architecture:**
- **Frontend**: React Context + TypeScript hooks
- **Backend**: Flask decorators with JWT validation  
- **Database**: PostgreSQL with custom JWT hooks
- **Tokens**: JWT with enhanced claims (role, username, team, department)

---

## 🎯 Quick Reference

### Frontend
```typescript
// Get user info & access attributes
import {userAuth} from "@/hooks/useAuth" 
import {useApi} from "@/hooks/useAPi" 

const { user, loading, logout } = useAuth();
const userRole = user?.role;        // 'HR' | 'Manager' | 'Staff'
const userEmail = user?.email;      // 'user@example.com'
const userName = user?.username;    // 'john_doe'

// Make API calls  
const api = useApi();
const { data, error } = await api.get('/api/projects');

// Protect routes
<ProtectedRoute requiredRoles={['Manager', 'HR']}>
  <AdminPanel />
</ProtectedRoute>
```

### Backend
```python
# Protect routes & access user attributes
from auth_helper import require_role

@app.route('/admin/users')
@require_role(['HR'])
def admin_users(user_data):
    user_id = user_data['id']          # 'uuid-string'
    user_role = user_data['role']      # 'Manager'
    user_email = user_data['email']    # 'user@example.com'
    return {'users': [...]}
```

---

## 🎨 Frontend Authentication

### useAuth Hook
```typescript
const { user, loading, login, logout, getToken } = useAuth();

// User object structure
interface User {
  id: string           // Supabase UUID
  email: string        
  role?: 'HR' | 'Manager' | 'Staff'
  username?: string    
  team?: string        
  department?: string  
}
```

### useApi Hook
```typescript
const api = useApi();

// HTTP methods - automatically include auth headers
await api.get('/api/projects');
await api.post('/api/projects', { name: 'New Project' });
await api.put('/api/projects/123', { name: 'Updated' });
await api.delete('/api/projects/123');

// Access loading/error states
if (api.loading) return <div>Loading...</div>;
if (api.error) return <div>Error: {api.error}</div>;
```

### ProtectedRoute Component
```typescript
// For entire pages (in router)
<Route path="/admin" element={
  <ProtectedRoute requiredRoles={['HR']}>
    <AdminPage />
  </ProtectedRoute>
} />

// For components within pages
<ProtectedRoute requiredRoles={['Manager', 'HR']}>
  <ManagementWidget />
</ProtectedRoute>

// Any authenticated user
<ProtectedRoute>
  <Dashboard />
</ProtectedRoute>

// Alternative: Conditional rendering for small elements
{user?.role === 'HR' && <HRButton />}
{['Manager', 'HR'].includes(user?.role || '') && <ReportsSection />}
```

---

## 🔧 Backend Authentication

### require_role Decorator
```python
from auth_helper import require_role

# Single role
@app.route('/admin')
@require_role(['HR'])
def admin_only(user_data):
    return {'message': 'HR access only'}

# Multiple roles
@app.route('/management')
@require_role(['HR', 'Manager'])  
def management_access(user_data):
    return {'user': user_data['username']}

# All authenticated users
@app.route('/profile')
@require_role(['HR', 'Manager', 'Staff'])
def user_profile(user_data):
    return {'profile': user_data}
```

---

## 🔄 Request Flow

1. **Login** → Frontend stores JWT token via Supabase
2. **API Call** → `useApi()` adds `Authorization: Bearer <token>` header  
3. **Backend** → `require_role()` validates token & extracts user data
4. **Route** → Function receives `user_data` parameter automatically
5. **Response** → Route processes with user context

**Headers Sent:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
Content-Type: application/json
```

**User Data Received:**
```python
{
    "id": "uuid", "email": "user@company.com", "role": "Manager",
    "username": "john_doe", "team": "Engineering", "department": "Technology"
}
```

---

## ⚙️ Setup

### Database (Run in Supabase SQL Editor)
```sql
-- Execute: backend/auth/updated_jwt_hook.sql
-- Creates custom JWT hook with enhanced claims
```

### Frontend Environment
```env
VITE_SUPABASE_URL=your-supabase-url
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_API_BASE_URL=http://localhost:5001
```

### Backend Environment  
```env
SUPABASE_JWT_SECRET=your-jwt-secret
AUTH_PORT=5001
```

---

## 🔍 Troubleshooting

**"Authentication required"**
- Check JWT token in Authorization header
- Verify Supabase JWT secret

**"Access denied" roles**  
- Check user role in `user_profile` table
- Ensure JWT hook is running

**Debug user info:**
```typescript
// Frontend
const { user } = useAuth();
console.log('Current user:', user);
```

```python
# Backend  
@app.route('/debug')
@require_role(['HR', 'Manager', 'Staff'])
def debug(user_data):
    return jsonify(user_data)
```

---

## 🎉 That's It!

**Core Components:**
- `useAuth()` - Get user info & auth state
- `useApi()` - Make authenticated requests  
- `<ProtectedRoute>` - Protect frontend routes
- `@require_role()` - Protect backend endpoints

**Key Features:**
- 🔒 JWT-based authentication
- 👥 Role-based access control
- 🚀 Automatic token handling
- 📱 Seamless redirects

Start building protected features! 🎯