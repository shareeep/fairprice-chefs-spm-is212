import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

interface ProtectedRouteProps {
  children: React.ReactNode
  requiredRoles?: string[]
}

const ProtectedRoute = ({ children, requiredRoles }: ProtectedRouteProps) => {
  const { user, loading } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    // If not loading and no user, redirect to login
    if (!loading && !user) {
      navigate('/login', { replace: true })
      return
    }

    // If user exists but doesn't have required role, redirect to login
    if (!loading && user && requiredRoles && requiredRoles.length > 0) {
      const hasRequiredRole = requiredRoles.includes(user.role || '')
      if (!hasRequiredRole) {
        navigate('/login', { replace: true })
        return
      }
    }
  }, [user, loading, navigate, requiredRoles])

  // Show loading state while checking authentication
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

  // Don't render anything if not authenticated (redirect is in progress)
  if (!user) {
    return null
  }

  // If we have required roles but user doesn't have them, don't render
  if (requiredRoles && requiredRoles.length > 0) {
    const hasRequiredRole = requiredRoles.includes(user.role || '')
    if (!hasRequiredRole) {
      return null
    }
  }

  // User is authenticated and has required role, render the protected content
  return <>{children}</>
}

export default ProtectedRoute