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
import { useAuth } from "@/hooks/useAuth" 
import { useAuthApi } from "@/hooks/useAuthApi"

const { user, loading, logout, getToken } = useAuth();
const userRole = user?.role;        // 'HR' | 'Manager' | 'Staff'
const userEmail = user?.email;      // 'user@example.com'
const userName = user?.username;    // 'john_doe'

// Make API calls to auth service (using hook)
const { get, post, put, delete: del } = useAuthApi();

// Simple API calls - token handled automatically
const response = await get('/api/users');            // Get all users
const userResponse = await get('/api/users/uuid');   // Get specific user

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

### Auth API Functions

#### useAuthApi Hook
```typescript
import { useAuthApi } from '@/hooks/useAuthApi';

const { get, post, put, delete: del, loading, error } = useAuthApi();

// Hook Features:
// ✅ Automatic token handling - no manual getToken() needed
// ✅ Built-in loading states - loading, error state management
// ✅ TypeScript generics - full type safety with <T>
// ✅ HTTP method shortcuts - get(), post(), put(), delete()
// ✅ Comprehensive error handling - network & API errors
```

#### Basic Usage Examples
```typescript
// Simple API calls (token handled automatically)
const { data, error } = await get('/api/users');
const { data, error } = await get('/api/users/user-uuid');

// With TypeScript generics for type safety
interface UsersResponse {
  users: User[];
  count: number;
}

const { data, error } = await get<UsersResponse>('/api/users');
if (data) {
  console.log('Users:', data.users, 'Count:', data.count);
}

// POST requests with body
const { data, error } = await post('/api/users', {
  username: 'new_user',
  role: 'Staff'
});

// PUT requests for updates  
const { data, error } = await put('/api/users/uuid', {
  role: 'Manager'
});

// DELETE requests
const { data, error } = await del('/api/users/uuid');
```

#### Component Integration
```typescript
import { useAuthApi } from '@/hooks/useAuthApi';
import { useState, useEffect, useCallback } from 'react';

interface User {
  user_id: string;
  role: string;
  username?: string;
  team?: string;
  department?: string;
}

const UsersComponent = () => {
  const [users, setUsers] = useState<User[]>([]);
  const { get } = useAuthApi();

  const loadUsers = useCallback(async () => {
    const { data, error } = await get<{users: User[]}>('/api/users');
    if (data) {
      setUsers(data.users);
    } else if (error) {
      console.error('Error:', error);
    }
  }, [get]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  return (
    <div>
      {users.map(user => (
        <div key={user.user_id}>{user.username}</div>
      ))}
    </div>
  );
};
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

### User Profile API Endpoints

**Base URL:** `http://localhost:5001`

#### Get All Users
```python
GET /api/users
# Returns all user profiles from user_profiles table
# Accessible to: HR, Manager, Staff (all authenticated users)

# Response:
{
  "users": [
    {
      "user_id": "uuid-string",
      "role": "Manager",
      "username": "john_doe",
      "team": "Engineering",
      "department": "Technology"
    }
  ],
  "count": 1
}
```

#### Get Specific User
```python
GET /api/users/<user_id>
# Returns specific user profile by user_id (UUID)
# Accessible to: HR, Manager, Staff (all authenticated users)

# Response:
{
  "user": {
    "user_id": "uuid-string", 
    "role": "Manager",
    "username": "john_doe",
    "team": "Engineering",
    "department": "Technology"
  }
}

# Error Response:
{
  "error": "User not found"  # HTTP 404
}
```

---

## 🔄 Request Flow

1. **Login** → Frontend stores JWT token via Supabase
2. **API Call** → `useAuthApi()` hook automatically adds `Authorization: Bearer <token>` header  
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

## 🔧 Cross-Service Integration (Docker)

### Shared Auth Module
The auth folder is mounted as a shared volume in all backend services:

```yaml
# docker-compose.yml
services:
  projects-api:
    volumes:
      - ./auth:/app/shared/auth  # Shared auth module
      
  tasks-api:
    volumes:
      - ./auth:/app/shared/auth  # Shared auth module
```

### Using Auth in Other Services
```python
# In projects/app.py or tasks/app.py
from shared.auth.auth_helper import require_role, get_authenticated_user
from shared.auth.config import Config

# Use decorators in other services
@app.route('/api/projects')
@require_role(['HR', 'Manager', 'Staff'])
def get_projects(user_data):
    # user_data contains authenticated user info
    user_role = user_data['role']
    return {'projects': [...]}
```

### Internal Backend API Calls
For backend-to-backend communication, services can make internal HTTP calls to the auth service:

```python
# Example: Projects service calling auth service internally
import requests

def get_user_profile_internal(user_id, service_token):
    """Internal API call from one service to auth service"""
    response = requests.get(
        f'http://auth-api:5001/api/users/{user_id}',
        headers={'Authorization': f'Bearer {service_token}'}
    )
    return response.json()

# Or validate tokens internally
def validate_user_token(token):
    """Validate user token via auth service"""
    response = requests.post(
        'http://auth-api:5001/validate-token',
        json={'token': token}
    )
    return response.json()
```

**Note:** Individual service teams will handle their own refactoring to implement shared auth integration.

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
- `useAuthApi()` - Make authenticated requests with automatic token handling
- `<ProtectedRoute>` - Protect frontend routes
- `@require_role()` - Protect backend endpoints

**Key Features:**
- 🔒 JWT-based authentication
- 👥 Role-based access control
- 🚀 Automatic token handling
- 📱 Seamless redirects

Start building protected features! 🎯