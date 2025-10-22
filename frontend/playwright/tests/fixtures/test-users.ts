/**
 * Test user credentials for different roles
 * These are test accounts - security is not a concern in test environments
 */

export const TEST_USERS = {
  manager: {
    email: 'max@fairprice.com',
    password: 'spm123',
    role: 'manager',
  },
  staff: {
    email: 'stella@fairprice.com',
    password: 'spm123',
    role: 'staff',
  },
  hr: {
    email: 'harper@fairprice.com',
    password: 'spm123',
    role: 'hr',
  },
} as const;

export type UserRole = keyof typeof TEST_USERS;

/**
 * Get test user credentials by role
 */
export function getTestUser(role: UserRole) {
  return TEST_USERS[role];
}
