import type { Project } from '@/types/project';

// API configuration - use relative paths for proxy to work
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'; // This will be proxied to http://localhost:5000/api by Vite
const DEFAULT_USER_ID = import.meta.env.VITE_DEFAULT_USER_ID || '20001';
const DEFAULT_USER_ROLE = import.meta.env.VITE_DEFAULT_USER_ROLE || 'manager';

export interface CreateProjectData {
  name: string;
  description: string;
}

export interface UpdateProjectData {
  name?: string;
  description?: string;
  status?: string;
}

export interface ProjectsResponse {
  projects: Project[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

// API Service Class
export class ProjectsApiService {
  private getHeaders(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'X-User-Id': DEFAULT_USER_ID,
      'X-User-Role': DEFAULT_USER_ROLE,
    };
  }

  private async handleResponse<T>(response: Response): Promise<T> {
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `HTTP error ${response.status}`);
    }
    const data = await response.json();
    if (!data.success) {
      throw new Error(data.error?.message || 'Request failed');
    }
    // The backend returns data in a nested structure: { success: true, data: { projects: [...] } }
    return data.data || data;
  }

  /**
   * Get all projects for the current user
   */
  async getProjects(): Promise<ProjectsResponse> {
    const response = await fetch(`${API_BASE_URL}/projects/`, {
      method: 'GET',
      headers: this.getHeaders(),
    });
    return this.handleResponse<ProjectsResponse>(response);
  }

  /**
   * Get a specific project by ID
   */
  async getProject(projectId: string): Promise<Project> {
    const response = await fetch(`${API_BASE_URL}/projects/${projectId}`, {
      method: 'GET',
      headers: this.getHeaders(),
    });
    return this.handleResponse<Project>(response);
  }

  /**
   * Create a new project
   */
  async createProject(projectData: CreateProjectData): Promise<Project> {
    const response = await fetch(`${API_BASE_URL}/projects/`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(projectData),
    });
    return this.handleResponse<Project>(response);
  }

  /**
   * Update an existing project
   */
  async updateProject(projectId: string, updates: UpdateProjectData): Promise<Project> {
    const response = await fetch(`${API_BASE_URL}/projects/${projectId}`, {
      method: 'PUT',
      headers: this.getHeaders(),
      body: JSON.stringify(updates),
    });
    return this.handleResponse<Project>(response);
  }

  /**
   * Delete a project (soft delete)
   */
  async deleteProject(projectId: string): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/projects/${projectId}`, {
      method: 'DELETE',
      headers: this.getHeaders(),
    });
    return this.handleResponse<void>(response);
  }

  /**
   * Restore a deleted project (HR/Admin only)
   */
  async restoreProject(projectId: string): Promise<Project> {
    const response = await fetch(`${API_BASE_URL}/projects/${projectId}/restore`, {
      method: 'POST',
      headers: this.getHeaders(),
    });
    return this.handleResponse<Project>(response);
  }
}

// Default instance for easy importing
export const projectsApi = new ProjectsApiService();

// Default export
export default projectsApi;
