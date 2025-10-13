import path from 'path';
import { fileURLToPath } from 'url';

// ESM-safe __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Compute absolute paths to auth state files
// These are used by tests via test.use({ storageState: AUTH_PATHS.manager })
export const AUTH_PATHS = {
  manager: path.join(__dirname, '..', '..', '.auth', 'manager.json'),
  staff: path.join(__dirname, '..', '..', '.auth', 'staff.json'),
  hr: path.join(__dirname, '..', '..', '.auth', 'hr.json'),
} as const;

export type UserRole = keyof typeof AUTH_PATHS;
