import { useState, useCallback } from 'react'
import { API_BASE_URL } from '../lib/supabase'
import { useAuth } from './useAuth'

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: Record<string, unknown> | unknown[]
  headers?: Record<string, string>
}

interface ApiResponse<T = unknown> {
  data: T | null
  error: string | null
  loading: boolean
}

export const useApi = () => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { getToken } = useAuth()

  // Generic API call function
  const callApi = useCallback(async <T = unknown>(
    endpoint: string, 
    options: ApiOptions = {}
  ): Promise<ApiResponse<T>> => {
    setLoading(true)
    setError(null)

    try {
      // Get authentication token
      const token = await getToken()
      if (!token) {
        throw new Error('Authentication required. Please log in.')
      }

      // Prepare request options
      const { method = 'GET', body, headers = {} } = options
      const requestOptions: RequestInit = {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
          ...headers
        }
      }

      // Add body for non-GET requests
      if (body && method !== 'GET') {
        requestOptions.body = JSON.stringify(body)
      }

      // Make the API request
      const response = await fetch(`${API_BASE_URL}${endpoint}`, requestOptions)
      
      // Parse response
      const responseData = await response.json()

      if (!response.ok) {
        throw new Error(responseData.error || `HTTP ${response.status}: ${response.statusText}`)
      }

      setLoading(false)
      return {
        data: responseData,
        error: null,
        loading: false
      }

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unexpected error occurred'
      setError(errorMessage)
      setLoading(false)
      
      return {
        data: null,
        error: errorMessage,
        loading: false
      }
    }
  }, [getToken])

  // Convenience methods for common HTTP methods
  const get = useCallback(<T = unknown>(endpoint: string, headers?: Record<string, string>) => 
    callApi<T>(endpoint, { method: 'GET', headers }), [callApi])

  const post = useCallback(<T = unknown>(endpoint: string, body?: Record<string, unknown> | unknown[], headers?: Record<string, string>) => 
    callApi<T>(endpoint, { method: 'POST', body, headers }), [callApi])

  const put = useCallback(<T = unknown>(endpoint: string, body?: Record<string, unknown> | unknown[], headers?: Record<string, string>) => 
    callApi<T>(endpoint, { method: 'PUT', body, headers }), [callApi])

  const del = useCallback(<T = unknown>(endpoint: string, headers?: Record<string, string>) => 
    callApi<T>(endpoint, { method: 'DELETE', headers }), [callApi])

  return {
    // Generic API call
    callApi,
    
    // HTTP method shortcuts
    get,
    post,
    put,
    delete: del,
    
    // State
    loading,
    error,
    
    // Utility
    getToken
  }
}