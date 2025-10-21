export interface User {
  user_id: string;
  username: string;
  role: string;
  department: string;
  team: string;
  email?: string;
}

export interface CreateUserRequest {
  email: string;
  username: string;
  role: 'Staff' | 'HR' | 'Manager';
  department: string;
  team: string;
}

export interface CreateUserResponse {
  user_id: string;
  email: string;
  username: string;
  temp_password: string;
}

export interface GetUsersResponse {
  data: User[];
  error?: string;
}

// Users service API calls
export const usersApi = {
  // Get all users
  getAllUsers: async (): Promise<GetUsersResponse> => {
    try {
      const response = await fetch(`http://localhost:5710/get_all_users`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        return {
          data: [],
          error: errorData.error || `HTTP ${response.status}`,
        };
      }

      const data: User[] = await response.json();
      return { data };
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Failed to fetch users';
      return {
        data: [],
        error,
      };
    }
  },

  // Create a new user
  createUser: async (payload: CreateUserRequest): Promise<{ data?: CreateUserResponse; error?: string }> => {
    try {
      const response = await fetch('http://localhost:5710/create_user', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        return {
          error: errorData.error || `HTTP ${response.status}`,
        };
      }

      const data: CreateUserResponse = await response.json();
      return { data };
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Failed to create user';
      return { error };
    }
  },
};
