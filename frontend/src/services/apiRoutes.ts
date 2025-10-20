/**
 * API Routing Configuration
 * 
 * This file defines which endpoints go to which backend services
 * and provides a centralized way to manage API routing.
 */

// Service endpoints mapping
export const API_ROUTES = {
  // Auth service endpoints (port 5001)
  auth: {
    profile: '/api/profile',
    login: '/api/auth/login',
    logout: '/api/auth/logout',
    refresh: '/api/auth/refresh',
  },
  
  // Projects service endpoints (port 5000)
  projects: {
    list: '/api/projects',
    create: '/api/projects',
    get: (id: string) => `/api/projects/${id}`,
    update: (id: string) => `/api/projects/${id}`,
    delete: (id: string) => `/api/projects/${id}`,
  },
  
  // Tasks service endpoints (port 5702)
  tasks: {
    list: (ownerId: string) => `/get_tasks/${ownerId}`,
    create: '/add_task',
    updateStatus: '/update_task_status',
    updateDetails: '/update_task_details',
    delete: (taskId: string) => `/delete_task/${taskId}`,
  },

  // Timesheets service endpoints (port 5705)
  timesheets: {
    list: '/api/timesheets',
    getByProject: (id: string) => `/api/timesheets/project/${id}`,
    upsert: '/api/timesheets',
    listAll: '/api/timesheets/all',
  },
  
  // Health checks
  health: {
    auth: '/health', // Will go to auth service via proxy
    projects: '/health', // Will go to projects service via proxy  
    tasks: '/health', // Will go to tasks service via proxy
  }
} as const

/**
 * Get the appropriate base URL for a service endpoint
 * In development, this uses the Vite proxy routing
 * In production, this could point to a proper API gateway
 */
export const getServiceUrl = (service: 'auth' | 'projects' | 'tasks' | 'timesheets') => {
  // In development, all requests go through Vite proxy
  if (import.meta.env.DEV) {
    return ''
  }
  
  // In production, you might have different service URLs
  const serviceUrls = {
    auth: import.meta.env.VITE_AUTH_SERVICE_URL || 'http://localhost:5001',
    projects: import.meta.env.VITE_PROJECTS_SERVICE_URL || 'http://localhost:5000',
    tasks: import.meta.env.VITE_TASKS_SERVICE_URL || 'http://localhost:5702',
    timesheets: import.meta.env.VITE_TIMESHEETS_SERVICE_URL || 'http://localhost:5705'
  }
  
  return serviceUrls[service]
}

// Export commonly used routes for convenience
export const authRoutes = API_ROUTES.auth
export const projectRoutes = API_ROUTES.projects
export const taskRoutes = API_ROUTES.tasks
export const timesheetRoutes = API_ROUTES.timesheets
