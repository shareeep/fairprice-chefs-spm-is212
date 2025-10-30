import { useState, useEffect, useCallback } from 'react';

interface UserProfile {
  username: string;
  role: string;
  department: string;
  team: string;
}

// Mock user data for development/fallback
const mockUsers: Record<string, UserProfile> = {
  "66e2ede5-08e9-4014-8f1e-736b56b4c5e1": { username: "HR User", role: "HR", department: "Human Resources", team: "HR Team" },
  "f161f154-ce66-455b-8fda-fee527af6b77": { username: "Manager User", role: "Manager", department: "Engineering", team: "Development" },
  "e2eab292-7623-4ec1-9ad1-5e318b30ddfb": { username: "Staff User", role: "Staff", department: "Engineering", team: "Development" },
  "mock-manager-2": { username: "Diana Manager", role: "Manager", department: "Operations", team: "Management" },
  "mock-staff-2": { username: "Eva Staff", role: "Staff", department: "Design", team: "UX Team" }
};

// Cache for user data to avoid repeated API calls
const userCache = new Map<string, UserProfile>();

export const useUserService = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getUserById = useCallback(async (userId: string): Promise<UserProfile | null> => {
    // Check cache first
    if (userCache.has(userId)) {
      return userCache.get(userId) || null;
    }

    try {
      setLoading(true);
      setError(null);
      
      // Try to fetch from the users service
      const response = await fetch(`http://localhost:5710/get_user/${userId}`, {
        timeout: 3000 // 3 second timeout
      } as RequestInit);
      
      if (!response.ok) {
        if (response.status === 404) {
          // User not found in service, try mock data
          const mockUser = mockUsers[userId];
          if (mockUser) {
            userCache.set(userId, mockUser);
            return mockUser;
          }
          return null;
        }
        throw new Error(`Failed to fetch user: ${response.status}`);
      }
      
      const userData: UserProfile = await response.json();
      
      // Cache the result
      userCache.set(userId, userData);
      
      return userData;
    } catch (err) {
      // Fallback to mock data if service is unavailable
      console.warn('Users service unavailable, using mock data for user:', userId, err);
      const mockUser = mockUsers[userId];
      if (mockUser) {
        userCache.set(userId, mockUser);
        return mockUser;
      }
      
      setError(err instanceof Error ? err.message : 'Failed to fetch user');
      console.error('Error fetching user:', err);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const getUsersByIds = useCallback(async (userIds: string[]): Promise<Map<string, UserProfile>> => {
    const results = new Map<string, UserProfile>();
    
    // Process users in parallel
    const promises = userIds.map(async (userId) => {
      const user = await getUserById(userId);
      if (user) {
        results.set(userId, user);
      }
    });
    
    await Promise.all(promises);
    return results;
  }, [getUserById]);

  return {
    getUserById,
    getUsersByIds,
    loading,
    error
  };
};

// Custom hook for displaying user names in components
export const useUserNames = (userIds: string[]) => {
  const [userNames, setUserNames] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(false);
  const { getUsersByIds } = useUserService();

  // Create a stable key for the dependency array
  const userIdsKey = userIds.sort().join(',');

  useEffect(() => {
    if (userIds.length === 0) {
      setUserNames(new Map());
      return;
    }

    const fetchUsers = async () => {
      setLoading(true);
      try {
        const users = await getUsersByIds(userIds);
        const nameMap = new Map<string, string>();
        
        userIds.forEach(id => {
          const user = users.get(id);
          nameMap.set(id, user?.username || id); // Fallback to ID if username not found
        });
        
        setUserNames(nameMap);
      } catch (err) {
        console.error('Failed to fetch user names:', err);
        // Fallback to IDs if fetch fails
        const fallbackMap = new Map<string, string>();
        userIds.forEach(id => fallbackMap.set(id, id));
        setUserNames(fallbackMap);
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
    // Only depend on userIdsKey (stable string) to prevent infinite loops
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userIdsKey]);

  return { userNames, loading };
};

// Custom hook for displaying user names and roles in components
export const useUserProfiles = (userIds: string[]) => {
  const [userProfiles, setUserProfiles] = useState<Map<string, UserProfile>>(new Map());
  const [loading, setLoading] = useState(false);
  const { getUsersByIds } = useUserService();

  // Create a stable key for the dependency array
  const userIdsKey = userIds.sort().join(',');

  useEffect(() => {
    if (userIds.length === 0) {
      setUserProfiles(new Map());
      return;
    }

    const fetchUsers = async () => {
      setLoading(true);
      try {
        const users = await getUsersByIds(userIds);
        setUserProfiles(users);
      } catch (err) {
        console.error('Failed to fetch user profiles:', err);
        // Fallback to empty profiles
        setUserProfiles(new Map());
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
    // Only depend on userIdsKey (stable string) to prevent infinite loops
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userIdsKey]);

  return { userProfiles, loading };
};