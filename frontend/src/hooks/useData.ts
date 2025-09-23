import { useState, useEffect, useCallback } from 'react'
import { useApi } from './useApi'

// Hook for user profile data
export const useProfile = () => {
  const { get, loading, error } = useApi()
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null)

  const fetchProfile = useCallback(async () => {
    const result = await get('/api/profile')
    if (result.data) {
      setProfile(result.data as Record<string, unknown>)
    }
  }, [get])

  useEffect(() => {
    fetchProfile()
  }, [fetchProfile])

  return { profile, loading, error, refetch: fetchProfile }
}