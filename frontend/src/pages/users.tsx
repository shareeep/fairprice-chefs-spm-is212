import { useState, useEffect, useCallback } from 'react';
import { useAuthApi } from '@/hooks/useAuthApi';

// Simple TypeScript interfaces
interface User {
  user_id: string;
  role: string;
  username?: string;
  team?: string;
  department?: string;
}

interface UsersResponse {
  users: User[];
  count: number;
}

interface UserResponse {
  user: User;
}

const Users = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [userId, setUserId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const { get } = useAuthApi();

  // Function to get all users
  const loadAllUsers = useCallback(async () => {
    console.log('🔍 Fetching all users...');
    setLoading(true);
    setError(null);
    
    try {
      const { data, error: apiError } = await get<UsersResponse>('/api/users');
      
      if (data) {
        console.log('✅ Successfully fetched users:', data);
        setUsers(data.users || []);
      } else if (apiError) {
        console.error('❌ Error fetching users:', apiError);
        setError(apiError);
      }
    } catch (catchError) {
      const errorMessage = catchError instanceof Error ? catchError.message : 'Unknown error';
      console.error('❌ Caught error in try/catch:', catchError);
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [get]);

  // Load all users when component mounts
  useEffect(() => {
    loadAllUsers();
  }, [loadAllUsers]);

  // Function to get specific user
  const loadUser = async () => {
    if (!userId.trim()) {
      console.log('⚠️ No user ID provided');
      return;
    }

    console.log(`🔍 Fetching user with ID: ${userId}`);
    setLoading(true);
    setError(null);
    
    try {
      const { data, error: apiError } = await get<UserResponse>(`/api/users/${userId}`);
      
      if (data) {
        console.log('✅ Successfully fetched user:', data);
        setSelectedUser(data.user);
      } else if (apiError) {
        console.error('❌ Error fetching user:', apiError);
        setError(apiError);
        setSelectedUser(null);
      }
    } catch (catchError) {
      const errorMessage = catchError instanceof Error ? catchError.message : 'Unknown error';
      console.error('❌ Caught error:', catchError);
      setError(errorMessage);
      setSelectedUser(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Users Management</h1>
      
      {/* All Users Section */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">All Users ({users.length})</h2>
          <button
            onClick={loadAllUsers}
            disabled={loading}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50"
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>
        
        {users.length > 0 ? (
          <div className="grid gap-3">
            {users.map((user) => (
              <div key={user.user_id} className="p-4 border rounded-lg bg-gray-50">
                <div className="font-medium text-lg">
                  {user.username || 'No Username'}
                </div>
                <div className="text-sm text-gray-600 space-y-1">
                  <div>Role: <span className="font-medium">{user.role}</span></div>
                  <div>Team: {user.team || 'N/A'}</div>
                  <div>Department: {user.department || 'N/A'}</div>
                  <div className="text-xs text-gray-400">ID: {user.user_id}</div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-gray-500 text-center py-8">
            No users found
          </div>
        )}
      </div>

      {/* Single User Lookup */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-4">Find Specific User</h2>
        
        <div className="flex gap-2 mb-4">
          <input
            type="text"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            placeholder="Enter user ID (UUID)"
            className="flex-1 px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            onClick={loadUser}
            disabled={loading || !userId.trim()}
            className="px-6 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:opacity-50"
          >
            {loading ? 'Loading...' : 'Find User'}
          </button>
        </div>

        {selectedUser && (
          <div className="p-4 border rounded-lg bg-green-50">
            <h3 className="font-semibold text-lg mb-2">User Found:</h3>
            <div className="space-y-2">
              <div><strong>Username:</strong> {selectedUser.username || 'N/A'}</div>
              <div><strong>Role:</strong> {selectedUser.role}</div>
              <div><strong>Team:</strong> {selectedUser.team || 'N/A'}</div>
              <div><strong>Department:</strong> {selectedUser.department || 'N/A'}</div>
              <div><strong>User ID:</strong> {selectedUser.user_id}</div>
            </div>
          </div>
        )}
      </div>

      {/* Error Display */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* Debug Info */}
      <div className="mt-8 p-4 bg-gray-100 rounded-lg">
        <h3 className="font-semibold mb-2">Debug Info:</h3>
        <div className="text-sm space-y-1">
          <div>API Loading: {loading ? 'Yes' : 'No'}</div>
          <div>Users Count: {users.length}</div>
          <div>Selected User: {selectedUser ? selectedUser.username : 'None'}</div>
          <div>Last Error: {error || 'None'}</div>
        </div>
        <div className="mt-2 text-xs text-gray-600">
          Check browser console for detailed logs
        </div>
      </div>
    </div>
  );
};

export default Users;
