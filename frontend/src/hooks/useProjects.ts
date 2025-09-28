import { useState, useCallback } from 'react';
import type { Project } from '@/types/project';
import projectsApi from '@/services/projectsApi';
import { useAuth } from '@/hooks/useAuth';

export interface UseProjectsReturn {
  projects: Project[];
  setProjects: React.Dispatch<React.SetStateAction<Project[]>>;
  selectedProject: Project | null;
  setSelectedProject: React.Dispatch<React.SetStateAction<Project | null>>;
  loading: boolean;
  error: string | null;
  loadProjects: () => Promise<void>;
  createProject: (name: string, description: string) => Promise<void>;
  updateProject: (projectId: string, name: string, description: string, status: string) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  // RBAC helper functions
  canUserCreateProjects: boolean;
  canUserEditProject: (project: Project) => boolean;
  canUserDeleteProject: (project: Project) => boolean;
  getDeleteTooltipMessage: (project: Project) => string | null;
}

export const useProjects = (): UseProjectsReturn => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Current authenticated user (role/id for RBAC)
  const { user, getToken } = useAuth();
  const role = (user?.role || '').toString().toLowerCase();

  const isPersonal = (p: Project) =>
    (p.type && p.type.toLowerCase() === 'personal') || (p.project_id || '').startsWith('OWN-');

  const loadProjects = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // Ensure authenticated before calling backend
      const token = await getToken();
      if (!user?.id || !token) {
        setProjects([]);
        setLoading(false);
        return;
      }

      // Ensure personal project exists (idempotent; safe to call)
      try {
        await projectsApi.ensurePersonalProject();
      } catch {
        // Non-fatal: continue to load projects even if ensure call fails
      }

      // Strategy: probe for total, then fetch using a dynamic page size
      // 1) Cheap probe to get total accessible projects
      const probe = await projectsApi.getProjects({ page: 1, limit: 1 });
      const total = Math.max(0, probe.pagination?.total ?? 0);

      // 2) Choose an effective page size (bounded by backend max_limit=100)
      const perPage = Math.min(100, Math.max(1, total || 1));

      // 3) Fetch all pages based on total count
      const first = await projectsApi.getProjects({ page: 1, limit: perPage });
      let list: Project[] = Array.isArray(first.projects) ? [...first.projects] : [];
      const totalPages = Math.max(1, Math.ceil(total / perPage));

      for (let p = 2; p <= totalPages; p++) {
        const next = await projectsApi.getProjects({ page: p, limit: perPage });
        if (Array.isArray(next.projects)) {
          list.push(...next.projects);
        }
      }

      // 4) Deduplicate in case of overlaps and sort newest-first
      const uniqueMap = new Map<string, Project>(list.map(p => [p.project_id, p]));
      list = Array.from(uniqueMap.values());


      // Sort newest first (by created_date) so newly created projects show at the top
      list.sort((a, b) => {
        const aTime = new Date(a.created_date).getTime();
        const bTime = new Date(b.created_date).getTime();
        return bTime - aTime;
      });

      setProjects(list);

      // Keep selected project object in sync with backend data
      if (selectedProject) {
        const updated = list.find(p => p.project_id === selectedProject.project_id);
        if (updated) {
          setSelectedProject(updated);
        } else if (list.length > 0) {
          setSelectedProject(list[0]);
        }
      } else if (list.length > 0) {
        setSelectedProject(list[0]);
      }
    } catch (err) {
      console.error('Failed to load projects:', err);
      setError(err instanceof Error ? err.message : 'Failed to load projects');
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, [user?.id, role, getToken]);

  const createProject = useCallback(async (name: string, description: string) => {
    if (!name.trim()) return;

    // Frontend RBAC hint (backend enforces real permissions)
    if (!(role === 'hr' || role === 'manager')) {
      throw new Error(`${role || 'user'} users are not authorized to create projects`);
    }

    try {
      await projectsApi.createProject({ name: name.trim(), description: description.trim() });
      await loadProjects();
    } catch (err) {
      console.error('Failed to create project:', err);
      throw new Error(err instanceof Error ? err.message : 'Failed to create project');
    }
  }, [role, loadProjects]);

  const updateProject = useCallback(async (
    projectId: string,
    name: string,
    description: string,
    status: string
  ) => {
    if (!name.trim()) return;

    try {
      await projectsApi.updateProject(projectId, {
        name: name.trim(),
        description: description.trim(),
        status: status,
      });
      // Keep it simple: reload from backend as source of truth
      await loadProjects();
    } catch (err) {
      console.error('Failed to update project:', err);
      throw new Error(err instanceof Error ? err.message : 'Failed to update project');
    }
  }, [loadProjects]);

  const deleteProject = useCallback(async (projectId: string) => {
    try {
      await projectsApi.deleteProject(projectId);

      // If currently selected project was deleted, clear selection
      if (selectedProject?.project_id === projectId) {
        setSelectedProject(null);
      }

      await loadProjects();
    } catch (err) {
      console.error('Failed to delete project:', err);
      throw new Error(err instanceof Error ? err.message : 'Failed to delete project');
    }
  }, [selectedProject, loadProjects]);

  // RBAC helpers (frontend hints; backend is authoritative)
  const canUserCreateProjects = role === 'hr' || role === 'manager';

  const canUserEditProject = useCallback((project: Project): boolean => {
    if (!role) return false;
    // Align UI with backend route: only HR or Manager (owner) can edit
    if (role === 'hr') return true;
    if (role === 'manager' && project.owner_id === user?.id) return true;
    return false;
  }, [role, user?.id]);

  const canUserDeleteProject = useCallback((project: Project): boolean => {
    if (!role) return false;
    if (role === 'hr') return true;
    // Managers can delete only their own regular projects (not personal)
    if (role === 'manager' && project.owner_id === user?.id && !isPersonal(project)) {
      return true;
    }
    return false;
  }, [role, user?.id]);

  const getDeleteTooltipMessage = useCallback((project: Project): string | null => {
    if (!user?.id) return null;

    if (isPersonal(project) && role !== 'hr') {
      return 'Personal projects can only be deleted by HR';
    }
    if (project.owner_id !== user.id && role !== 'hr') {
      return 'Only project owner or HR can delete this project';
    }
    return null; // Can delete
  }, [user?.id, role]);

  return {
    projects,
    setProjects,
    selectedProject,
    setSelectedProject,
    loading,
    error,
    loadProjects,
    createProject,
    updateProject,
    deleteProject,
    // RBAC helpers
    canUserCreateProjects,
    canUserEditProject,
    canUserDeleteProject,
    getDeleteTooltipMessage,
  };
};
