# Authentication Guide for Developers

A comprehensive step-by-step guide for implementing JWT authentication in our hybrid Supabase + Flask system.

## 🔐 Authentication Flow Overview

Our system uses a **hybrid approach**:
1. **Supabase** handles user authentication (login/logout/session management)
2. **Flask Backend** handles data operations with JWT validation and role-based access control

```
User Login → Supabase Auth → JWT Token → Frontend → API Calls → Flask Backend → JWT Validation → Data Response
```

## 📁 What's Already Implemented vs Examples

This guide shows:
- **✅ IMPLEMENTED CODE**: Actual working code in our codebase (copy these patterns)
- **📝 EXAMPLE CODE**: Template code for you to customize for your features

Files that already exist and work:
- `frontend/src/hooks/useAuth.ts` ✅
- `frontend/src/hooks/useApi.ts` ✅  
- `frontend/src/hooks/useData.ts` ✅ (contains useProfile hook)
- `frontend/src/pages/Login.tsx` ✅
- `frontend/src/pages/Home.tsx` ✅
- `backend/app.py` ✅ (with /api/profile endpoint)
- `backend/auth/auth_helper.py` ✅ (all decorators)

## 🚀 Step-by-Step Implementation Guide

### Step 1: Frontend Authentication Setup

**1.1 User Login** ✅ **IMPLEMENTED** in `frontend/src/pages/Login.tsx`
```typescript
// This code already works in Login.tsx
import { supabase } from '../lib/supabase'

const { data, error } = await supabase.auth.signInWithPassword({
  email: formData.email,
  password: formData.password
})
// Session is automatically stored by Supabase
```

**1.2 Access User Session** ✅ **IMPLEMENTED** - Use this pattern in your components
```typescript
// This hook already exists in useAuth.ts - use it like this:
import { useAuth } from '../hooks/useAuth'

const MyComponent = () => {
  const { user, userRole, loading, logout } = useAuth()  // ✅ This hook works
  
  if (loading) return <div>Loading...</div>
  if (!user) return <div>Please log in</div>
  
  // ✅ user.email and userRole are real data from your system
  return <div>Welcome {user.email}! Role: {userRole}</div>
}
```

> **💡 Explanation**: The `useAuth()` hook connects to our AuthContext which automatically manages Supabase sessions. You get real user data including their role from the JWT token.

### Step 2: Making API Calls to Backend

**2.1 Simple API Call** ✅ **IMPLEMENTED** - `useApi` hook exists and works
```typescript
// ✅ This hook already exists in hooks/useApi.ts
import { useApi } from '../hooks/useApi'

const MyComponent = () => {
  const { get, post, loading, error } = useApi()  // ✅ Real working hook
  
  const fetchData = async () => {
    // ✅ WORKING EXAMPLE: /api/profile endpoint exists in backend
    const result = await get('/api/profile')
    if (result.data) {
      console.log('Profile data:', result.data)  // Real data from backend
    }
  }
  
  const createData = async () => {
    // 📝 EXAMPLE: You'll need to create this endpoint in backend
    const result = await post('/api/data', { name: 'John', role: 'staff' })
    if (result.data) {
      console.log('Created:', result.data)
    }
  }
  
  return (
    <div>
      <button onClick={fetchData}>Get Profile</button> {/* ✅ Works now */}
      <button onClick={createData}>Create Data</button> {/* 📝 Example */}
      {loading && <p>Loading...</p>} {/* ✅ Real loading state */}
      {error && <p>Error: {error}</p>} {/* ✅ Real error handling */}
    </div>
  )
}
```

> **💡 Explanation**: The `useApi()` hook automatically gets your JWT token from Supabase and includes it in all requests. The `/api/profile` endpoint actually exists and returns your user data. JWT token is automatically refreshed if needed.

**2.2 Manual API Call** ✅ **IMPLEMENTED** - Alternative if you don't want to use useApi
```typescript
import { useAuth } from '../hooks/useAuth'

const MyComponent = () => {
  const { getToken } = useAuth()  // ✅ This method exists and works
  
  const manualApiCall = async () => {
    const token = await getToken()  // ✅ Gets real JWT from Supabase
    
    // ✅ WORKING EXAMPLE: This exact API call works with our backend
    const response = await fetch('http://localhost:5000/api/profile', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,  // ✅ Real JWT token
        'Content-Type': 'application/json'
      }
    })
    
    const data = await response.json()  // ✅ Returns real user profile data
    console.log(data)
  }
  
  return <button onClick={manualApiCall}>Manual API Call</button>
}
```

> **💡 Explanation**: If you prefer not to use the `useApi` hook, you can manually get the token with `getToken()` and make fetch requests. This is the raw approach that `useApi` wraps for you.

### Step 3: Backend Endpoint Protection

**3.1 Create Protected Endpoints** ✅ **IMPLEMENTED** + 📝 **EXAMPLES**
```python
# ✅ These imports already exist and work in backend/auth/auth_helper.py
from auth.auth_helper import require_hr, require_manager, require_staff, require_any_role

# ✅ IMPLEMENTED: This endpoint exists in backend/app.py and works
@app.route('/api/profile')
@require_any_role(['hr', 'manager', 'staff'])
def get_profile():
    # ✅ request.user_info is real - populated by the decorator from JWT
    user_id = request.user_info['user_id']      # Real Supabase user ID
    user_email = request.user_info['email']     # Real user email
    user_role = request.user_info['role']       # Real role (hr/manager/staff)
    
    return jsonify({
        'profile': {
            'user_id': user_id,
            'email': user_email,
            'role': user_role,
            'message': f'Hello {user_email}, you are a {user_role}'
        }
    })

# 📝 EXAMPLES: Copy these patterns to create your own endpoints
@app.route('/api/hr-data')
@require_hr
def get_hr_data():
    return jsonify({'data': 'Sensitive HR information'})

@app.route('/api/manager-data')
@require_manager
def get_manager_data():
    return jsonify({'data': 'Manager-level information'})

@app.route('/api/staff-data')
@require_any_role(['manager', 'staff'])
def get_staff_data():
    return jsonify({'data': 'Staff-accessible information'})
```

> **💡 Explanation**: The `/api/profile` endpoint actually exists and you can test it. The decorators automatically validate the JWT token and populate `request.user_info` with real user data. Other endpoints are examples for you to implement.

**3.2 Understanding the Decorators** ✅ **IMPLEMENTED** - All decorators work
```python
# ✅ All these decorators exist in backend/auth/auth_helper.py and work:
@require_hr          # Only 'hr' role can access
@require_manager     # Only 'manager' role can access
@require_staff       # Only 'staff' role can access
@require_any_role(['hr', 'manager'])  # Multiple roles allowed

# ✅ Inside decorated functions, request.user_info contains REAL data:
request.user_info = {
    'user_id': 'actual-supabase-uuid',     # Real user ID from Supabase
    'email': 'real@user.email',            # Real email from JWT
    'role': 'hr'                           # Real role: 'hr', 'manager', or 'staff'
}
```

> **💡 Explanation**: These decorators validate the JWT token automatically. If the token is invalid or the user doesn't have the required role, they return a 401/403 error. The user info comes directly from the JWT token payload.

### Step 4: Advanced Usage - Data Hooks

**4.1 Using useProfile Hook** ✅ **IMPLEMENTED** - Auto-fetches user data
```typescript
// ✅ This hook exists in hooks/useData.ts and works
import { useProfile } from '../hooks/useData'

const ProfileComponent = () => {
  const { profile, loading, error, refetch } = useProfile()  // ✅ Real hook
  
  if (loading) return <div>Loading profile...</div>  // ✅ Real loading state
  if (error) return <div>Error: {error}</div>        // ✅ Real error handling
  
  return (
    <div>
      <h2>Profile Information</h2>
      {/* ✅ Real data from /api/profile endpoint */}
      <p>Email: {profile?.profile?.email}</p>    
      <p>Role: {profile?.profile?.role}</p>
      <button onClick={() => refetch()}>Refresh Profile</button> {/* ✅ Real refetch */}
    </div>
  )
}
```

> **💡 Explanation**: The `useProfile()` hook automatically calls `/api/profile` when the component mounts and gives you real user data. You can see this working in `Home.tsx` where it's used to display profile info.

**4.2 Creating Your Own Data Hooks** 📝 **EXAMPLE TEMPLATE** - Copy this pattern
```typescript
// 📝 EXAMPLE: Add this to hooks/useData.ts following the useProfile pattern
import { useState, useEffect, useCallback } from 'react'
import { useApi } from './useApi'  // ✅ This hook exists and works

export const useEmployees = () => {
  const { get, loading, error } = useApi()  // ✅ Real useApi hook
  const [employees, setEmployees] = useState([])

  const fetchEmployees = useCallback(async () => {
    // 📝 EXAMPLE: You need to create /api/employees endpoint in backend
    const result = await get('/api/employees')
    if (result.data) {
      setEmployees(result.data.employees)
    }
  }, [get])

  useEffect(() => {
    fetchEmployees()
  }, [fetchEmployees])

  return { employees, loading, error, refetch: fetchEmployees }
}

// 📝 EXAMPLE: Usage in your components
const EmployeeList = () => {
  const { employees, loading, error, refetch } = useEmployees()
  
  if (loading) return <div>Loading employees...</div>
  if (error) return <div>Error: {error}</div>
  
  return (
    <div>
      {employees.map(emp => <div key={emp.id}>{emp.name}</div>)}
      <button onClick={refetch}>Refresh</button>
    </div>
  )
}
```

> **💡 Explanation**: This shows the pattern for creating data hooks. The `useApi` hook is real and works, but you need to create the backend endpoint (`/api/employees`) and define the data structure. Follow the `useProfile` hook as a working example.

### Step 5: Route Protection

**5.1 Protecting Entire Pages** 📝 **EXAMPLE TEMPLATE** - Based on working auth
```typescript
// 📝 EXAMPLE: Create this component (or add to existing routing)
import { useAuth } from './hooks/useAuth'  // ✅ This hook exists and works
import { Navigate } from 'react-router-dom'

const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  const { user, userRole, loading } = useAuth()  // ✅ Real auth data
  
  if (loading) return <div>Loading...</div>  // ✅ Real loading state
  
  // ✅ user is real - null if not logged in
  if (!user) return <Navigate to="/login" />
  
  // ✅ userRole contains real role: 'HR', 'Manager', or 'Staff'
  if (allowedRoles.length > 0 && !allowedRoles.includes(userRole?.toLowerCase())) {
    return <Navigate to="/unauthorized" />
  }
  
  return children
}

// 📝 EXAMPLE: How to use in your App.tsx routing
<Routes>
  <Route path="/login" element={<Login />} />  {/* ✅ Login exists */}
  <Route path="/" element={
    <ProtectedRoute>
      <Home />  {/* ✅ Home exists and works */}
    </ProtectedRoute>
  } />
  <Route path="/hr-dashboard" element={
    <ProtectedRoute allowedRoles={['hr']}>
      <HRDashboard />  {/* 📝 Create this component */}
    </ProtectedRoute>
  } />
  <Route path="/manager-tools" element={
    <ProtectedRoute allowedRoles={['hr', 'manager']}>
      <ManagerTools />  {/* 📝 Create this component */}
    </ProtectedRoute>
  } />
</Routes>
```

> **💡 Explanation**: The `useAuth()` hook provides real authentication data. `Login` and `Home` components already exist. You need to create the `ProtectedRoute` component and any role-specific page components.

**5.2 Conditional Rendering Based on Role** ✅ **WORKING PATTERN** - See Home.tsx
```typescript
const Dashboard = () => {
  const { userRole } = useAuth()  // ✅ Real role: 'HR', 'Manager', or 'Staff'
  
  return (
    <div>
      <h1>Dashboard</h1>
      
      {/* ✅ Show to all authenticated users */}
      <UserProfile />
      
      {/* ✅ WORKING EXAMPLE: Check role (note: userRole is uppercase) */}
      {userRole === 'HR' && <HRSection />}
      
      {/* ✅ WORKING EXAMPLE: Multiple roles (convert to lowercase) */}
      {['hr', 'manager'].includes(userRole?.toLowerCase()) && <ManagementTools />}
      
      {/* ✅ WORKING EXAMPLE: All roles */}
      {['hr', 'manager', 'staff'].includes(userRole?.toLowerCase()) && <CommonTools />}
    </div>
  )
}
```

> **💡 Explanation**: The `userRole` from `useAuth()` returns uppercase values ('HR', 'Manager', 'Staff'). You can see this pattern working in `Home.tsx` where different UI elements are shown based on role. Convert to lowercase when comparing arrays.

## ✅ Valid Roles & Permissions

| Role | Access Level | Can Access |
|------|-------------|------------|
| `hr` | Highest | All endpoints, HR-specific data, employee management |
| `manager` | Medium | Manager tools, team data, some admin functions |
| `staff` | Basic | Personal profile, general staff tools |

## 🚨 Common Pitfalls & Troubleshooting

### 1. Token Expiration
```typescript
// The useApi hook automatically handles token refresh
// But if you need to check manually:
const { getToken } = useAuth()
const token = await getToken()
if (!token) {
  // User needs to log in again
  navigate('/login')
}
```

### 2. Role Case Sensitivity
```python
# Backend roles are lowercase: 'hr', 'manager', 'staff'
# Make sure your frontend checks match:
if (userRole?.toLowerCase() === 'hr') {
  // Correct way to check roles
}
```

### 3. API Error Handling
```typescript
const { get, error } = useApi()

const fetchData = async () => {
  const result = await get('/api/data')
  
  if (result.error) {
    // Handle specific errors
    if (result.error.includes('401')) {
      // Unauthorized - redirect to login
      navigate('/login')
    } else if (result.error.includes('403')) {
      // Forbidden - show access denied message
      setMessage('You do not have permission to access this resource')
    }
  }
}
```

## 🎯 Quick Reference

### Frontend Hooks Available:
- `useAuth()` - Authentication state and methods
- `useApi()` - API calls with automatic JWT handling  
- `useProfile()` - Auto-fetching user profile data

### Backend Decorators Available:
- `@require_hr` - HR only
- `@require_manager` - Managers only
- `@require_staff` - Staff only
- `@require_any_role(['hr', 'manager'])` - Multiple roles

### Common Patterns:
1. **Login**: Use Supabase auth directly
2. **API Calls**: Use `useApi()` hook
3. **User Info**: Use `useAuth()` for basic info, `useProfile()` for detailed data
4. **Route Protection**: Use `ProtectedRoute` component
5. **Backend Protection**: Use role decorators on Flask routes