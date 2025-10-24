import type { Project } from '@/types/project';
import { supabase } from '@/lib/supabase';
import { projectRoutes, getServiceUrl } from '@/services/apiRoutes';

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

type ApiError = {
  code?: string;
  message?: string;
};

type ApiEnvelope<T> = {
  success: boolean;
  data?: T;
  message?: string;
  error?: ApiError;
};

function isEnvelope<T>(v: unknown): v is ApiEnvelope<T> {
  return typeof v === 'object' && v !== null && 'success' in (v as Record<string, unknown>);
}

export class ProjectsApiService {
  private base = getServiceUrl('projects'); // '' in dev (Vite proxy), full URL in prod if configured

  private async getHeaders(): Promise<Record<string, string>> {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (!token) {
      throw new Error('Authentication required. Please log in.');
    }
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    };
  }

  private async handleResponse<T>(response: Response, retryCount: number = 0): Promise<T> {
    if (!response.ok) {
      // Handle 401 with retry logic (auth token may not be ready yet)
      if (response.status === 401 && retryCount < 3) {
        // Refresh the session before retrying
        await supabase.auth.refreshSession();
        // Wait with exponential backoff: 100ms, 200ms, 400ms
        await new Promise(resolve => setTimeout(resolve, 450 * Math.pow(2, retryCount)));
        throw new Error('AUTH_RETRY_NEEDED');
      }
      
      // Try to extract a structured error from body
      const errBody: unknown = await response.json().catch(() => ({}));
      if (isEnvelope<unknown>(errBody) && errBody.error?.message) {
        throw new Error(errBody.error.message);
      }
      throw new Error(`HTTP error ${response.status}`);
    }

    const json: unknown = await response.json().catch(() => ({}));

    // Backend typically returns { success, data? }
    if (isEnvelope<T>(json)) {
      if (json.success === false) {
        throw new Error(json.error?.message || 'Request failed');
      }
      // For endpoints without data (e.g., create returns only message), this will be undefined which is fine for void
      return (json.data as T);
    }

    // In case a raw object (not wrapped) is returned
    return json as T;
  }

  // GET /api/projects
  async getProjects(opts?: { page?: number; limit?: number; status?: string; include_deleted?: boolean }): Promise<ProjectsResponse> {
    // Flask route is defined with a trailing slash ("/"), so call "/api/projects/" to avoid a redirect that may drop Authorization
    const params = new URLSearchParams();
    if (opts?.page) params.set('page', String(opts.page));
    if (opts?.limit) params.set('limit', String(opts.limit));
    if (opts?.status) params.set('status', String(opts.status));
    if (opts?.include_deleted) params.set('include_deleted', 'true');
    const qs = params.toString();
    const url = `${this.base}${projectRoutes.list}/${qs ? `?${qs}` : ''}`;

    // Retry logic for 401 errors (auth token not ready)
    for (let retryCount = 0; retryCount < 3; retryCount++) {
      try {
        const response = await fetch(url, {
          method: 'GET',
          headers: await this.getHeaders(),
        });
        return await this.handleResponse<ProjectsResponse>(response, retryCount);
      } catch (err) {
        if (err instanceof Error && err.message === 'AUTH_RETRY_NEEDED' && retryCount < 2) {
          continue; // Retry
        }
        throw err; // Give up or different error
      }
    }
    throw new Error('Failed to load projects after retries');
  }

  // GET /api/projects/:id
  async getProject(projectId: string): Promise<Project> {
    // Retry logic for 401 errors (auth token not ready)
    for (let retryCount = 0; retryCount < 3; retryCount++) {
      try {
        const response = await fetch(`${this.base}${projectRoutes.get(projectId)}`, {
          method: 'GET',
          headers: await this.getHeaders(),
        });
        return await this.handleResponse<Project>(response, retryCount);
      } catch (err) {
        if (err instanceof Error && err.message === 'AUTH_RETRY_NEEDED' && retryCount < 2) {
          continue; // Retry
        }
        throw err; // Give up or different error
      }
    }
    throw new Error('Failed to load project after retries');
  }

  // POST /api/projects
  async createProject(projectData: CreateProjectData): Promise<void> {
    // Create endpoint also lives at "/api/projects/" (trailing slash). Avoid redirect to preserve Authorization header.
    const response = await fetch(`${this.base}${projectRoutes.create}/`, {
      method: 'POST',
      headers: await this.getHeaders(),
      body: JSON.stringify(projectData),
    });
    return this.handleResponse<void>(response);
  }

  // PUT /api/projects/:id
  async updateProject(projectId: string, updates: UpdateProjectData): Promise<Project> {
    const response = await fetch(`${this.base}${projectRoutes.update(projectId)}`, {
      method: 'PUT',
      headers: await this.getHeaders(),
      body: JSON.stringify(updates),
    });
    return this.handleResponse<Project>(response);
  }

  // DELETE /api/projects/:id
  async deleteProject(projectId: string): Promise<void> {
    const response = await fetch(`${this.base}${projectRoutes.delete(projectId)}`, {
      method: 'DELETE',
      headers: await this.getHeaders(),
    });
    return this.handleResponse<void>(response);
  }

  // POST /api/projects/:id/restore (HR only)
  async restoreProject(projectId: string): Promise<Project> {
    const response = await fetch(`${this.base}/api/projects/${projectId}/restore`, {
      method: 'POST',
      headers: await this.getHeaders(),
    });
    return this.handleResponse<Project>(response);
  }

  // POST /api/projects/personal (idempotent; ensures personal project exists)
  async ensurePersonalProject(): Promise<Project> {
    const response = await fetch(`${this.base}/api/projects/personal`, {
      method: 'POST',
      headers: await this.getHeaders(),
    });
    return this.handleResponse<Project>(response);
  }

  // DELETE /api/projects/:id/members/:memberId
  async removeMember(projectId: string, memberId: string): Promise<void> {
    const url = `${this.base}/api/projects/${projectId}/members/${memberId}`;
    console.log(`🌐 Calling DELETE ${url}`);
    
    const response = await fetch(url, {
      method: 'DELETE',
      headers: await this.getHeaders(),
    });
    
    console.log(`📦 Response status: ${response.status} (${response.statusText})`);
    const result = await this.handleResponse<void>(response);
    console.log(`✅ removeMember API response:`, result);
    return result;
  }
}

export const projectsApi = new ProjectsApiService();
export default projectsApi;
