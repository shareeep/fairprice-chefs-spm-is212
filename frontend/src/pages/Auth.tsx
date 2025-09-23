import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useApi } from '../hooks/useApi'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { authRoutes } from '../services/apiRoutes'

interface ApiData {
  profile?: Record<string, unknown>
}

const Auth = () => {
  const { user, userRole, loading, logout } = useAuth()
  const { get, loading: apiLoading, error: apiError } = useApi()
  const navigate = useNavigate()
  const [apiData, setApiData] = useState<ApiData>({})

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!user && !loading) {
      navigate('/login')
    }
  }, [user, loading, navigate])

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  // API demonstration functions
  const testProfileAPI = async () => {
    const result = await get(authRoutes.profile)
    if (result.data) {
      setApiData(prev => ({ ...prev, profile: result.data as Record<string, unknown> }))
    }
  }



  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return null // Will redirect to login via useEffect
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Authentication Testing</h1>
            <p className="text-gray-600">Test authentication and API functionality</p>
          </div>
          <Button variant="outline" onClick={handleLogout}>
            Sign Out
          </Button>
        </div>

        {/* User Info Card */}
        <div className="flex justify-center mb-8">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white font-semibold">
                  {user.email[0].toUpperCase()}
                </div>
                User Profile
              </CardTitle>
              <CardDescription>Current authenticated user information</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-sm font-medium text-gray-500">Email</p>
                <p className="text-sm text-gray-900">{user.email}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">User ID</p>
                <p className="text-sm text-gray-900 font-mono">{user.id}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Role</p>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  userRole === 'HR' ? 'bg-blue-100 text-blue-800' :
                  userRole === 'Manager' ? 'bg-yellow-100 text-yellow-800' :
                  userRole === 'Staff' ? 'bg-green-100 text-green-800' :
                  'bg-gray-100 text-gray-800'
                }`}>
                  {userRole || 'No role assigned'}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* API Testing Section */}
        <div className="mt-8">
          <Card>
            <CardHeader>
              <CardTitle>🔌 Backend API Testing</CardTitle>
              <CardDescription>
                Test the hybrid authentication flow - frontend auth with Supabase, backend APIs with JWT validation
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-center">
                {/* Profile API - Available to all */}
                <Button 
                  onClick={testProfileAPI}
                  disabled={apiLoading}
                  variant="outline"
                  className="h-auto p-4"
                >
                  <div className="text-center">
                    <div className="text-sm font-medium">Test Profile API</div>
                    <div className="text-xs text-gray-500 mt-1">All authenticated users</div>
                  </div>
                </Button>
              </div>

              {/* API Status */}
              {apiLoading && (
                <div className="flex items-center justify-center py-4">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                  <span className="ml-2 text-sm text-gray-600">Calling backend API...</span>
                </div>
              )}

              {apiError && (
                <div className="bg-red-50 border border-red-200 rounded-md p-3">
                  <p className="text-sm text-red-600">API Error: {apiError}</p>
                </div>
              )}

              {/* API Results */}
              {Object.keys(apiData).length > 0 && (
                <div className="bg-gray-50 rounded-md p-4">
                  <h4 className="text-sm font-medium text-gray-900 mb-2">API Response:</h4>
                  <pre className="text-xs text-gray-600 whitespace-pre-wrap overflow-auto max-h-40">
                    {JSON.stringify(apiData, null, 2)}
                  </pre>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default Auth