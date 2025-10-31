import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { usersApi, type User, type CreateUserRequest } from '@/services/usersApi';
import { Card } from '@/components/ui/card';

export default function Employees() {
  const { user } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState<CreateUserRequest>({
    email: '',
    username: '',
    role: 'Staff',
    department: '',
    team: '',
  });
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Check if user is HR
  const isHR = user?.role === 'HR';

  // Load all users on mount
  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    const response = await usersApi.getAllUsers();
    setLoading(false);

    if (response.error) {
      setError(response.error);
    } else {
      setUsers(response.data);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    // Validation
    if (!formData.email.trim() || !formData.username.trim() || !formData.department.trim() || !formData.team.trim()) {
      setFormError('All fields are required');
      return;
    }

    // Username validation - minimum 3 non-space characters, letters and numbers only (spaces allowed but don't count)
    const usernameWithoutSpaces = formData.username.replace(/\s/g, '');
    const usernameRegex = /^[a-zA-Z0-9\s]+$/;
    
    if (!usernameRegex.test(formData.username)) {
      setFormError('Username can only contain letters, numbers, and spaces');
      return;
    }
    
    if (usernameWithoutSpaces.length < 3) {
      setFormError('Username must have at least 3 characters');
      return;
    }

    // Email validation - must have proper format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      setFormError('Please enter a valid email address (e.g., user@company.com)');
      return;
    }

    setFormLoading(true);
    const response = await usersApi.createUser(formData);
    setFormLoading(false);

    if (response.error) {
      setFormError(response.error);
    } else if (response.data) {
      setSuccessMessage(
        `User ${response.data.username} created successfully!\n` +
        `Email: ${response.data.email}\n` +
        `Temporary Password: ${response.data.temp_password}`
      );
      setFormData({ email: '', username: '', role: 'Staff', department: '', team: '' });
      setShowCreateForm(false);

      // Reload users
      await loadUsers();

      // Clear success message after 8 seconds (longer to allow reading)
      setTimeout(() => setSuccessMessage(null), 10000);
    }
  };

  if (!isHR) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center text-red-600">
          <h1 className="text-2xl font-bold mb-4">Access Denied</h1>
          <p>Only HR staff can access this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-8">Employee Management</h1>

      {/* Success Message */}
      {successMessage && (
        <div className="mb-6 p-4 bg-green-100 text-green-700 rounded-md border border-green-300 whitespace-pre-line">
          {successMessage}
        </div>
      )}

      {/* Create User Section */}
      {isHR && (
        <Card className="mb-8 p-6">
          <h2 className="text-xl font-semibold mb-4">Create New Employee</h2>

          {!showCreateForm ? (
            <button
              onClick={() => setShowCreateForm(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition"
            >
              Create Employee
            </button>
          ) : (
            <form onSubmit={handleCreateUser} className="space-y-4">
              {formError && (
                <div className="p-3 bg-red-100 text-red-700 rounded-md border border-red-300">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="employee@company.com"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Username <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    placeholder="John Doe"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Role <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value as 'Staff' | 'HR' | 'Manager' })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  >
                    <option value="Staff">Staff</option>
                    <option value="Manager">Manager</option>
                    <option value="HR">HR</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Department <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    placeholder="IT, HR, etc."
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Team <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.team}
                    onChange={(e) => setFormData({ ...formData, team: e.target.value })}
                    placeholder="Team A, Team B, Team C etc."
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-4">
                <button
                  type="submit"
                  disabled={formLoading}
                  className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition disabled:bg-gray-400"
                >
                  {formLoading ? 'Creating...' : 'Create Employee'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateForm(false);
                    setFormError(null);
                  }}
                  className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400 transition"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </Card>
      )}

      {/* Users List Section */}
      <Card className="p-6">
        <h2 className="text-xl font-semibold mb-4">All Employees</h2>

        {error && (
          <div className="p-4 bg-red-100 text-red-700 rounded-md border border-red-300 mb-4">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-center py-8">
            <p className="text-gray-600">Loading employees...</p>
          </div>
        ) : users.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-600">No employees found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse">
              <thead>
                <tr className="border-b-2 border-gray-300 bg-gray-50">
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Username</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Email</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Role</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Department</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Team</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">User ID</th>
                </tr>
              </thead>
              <tbody>
                {users.map((employee) => (
                  <tr key={employee.user_id} className="border-b border-gray-200 hover:bg-gray-50">
                    <td className="px-6 py-3 text-sm text-gray-900">{employee.username}</td>
                    <td className="px-6 py-3 text-sm text-gray-900">{employee.email || '-'}</td>
                    <td className="px-6 py-3 text-sm">
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                        employee.role === 'HR' ? 'bg-red-100 text-red-800' :
                        employee.role === 'Manager' ? 'bg-blue-100 text-blue-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        {employee.role}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-sm text-gray-900">{employee.department}</td>
                    <td className="px-6 py-3 text-sm text-gray-900">{employee.team}</td>
                    <td className="px-6 py-3 text-sm text-gray-500 font-mono text-xs">{employee.user_id.substring(0, 8)}...</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
