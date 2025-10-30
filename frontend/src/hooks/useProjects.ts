import { useState, useCallback, useRef } from 'react';
import type { Project } from '@/types/project';
import projectsApi, { UpdateProjectData } from '@/services/projectsApi';
import { useAuth } from '@/hooks/useAuth';

export interface UseProjectsReturn {
  projects: Project[];
  setProjects: React.Dispatch<React.SetStateAction<Project[]>>;
  selectedProject: Project | null;
  setSelectedProject: React.Dispatch<React.SetStateAction<Project | null>>;
  loading: boolean;
  loadingDetails: boolean;
  creatingProject: boolean;
  error: string | null;
  // Load projects with optional limit override (0 means ALL pages)
  loadProjects: (limit?: number, page?: number) => Promise<void>;
  createProject: (name: string, description: string) => Promise<void>;
  updateProject: (projectId: string, name: string, description: string, status: string) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  loadProjectDetails: (projectId: string) => Promise<Project | null>;
  removeMember: (projectId: string, memberId: string) => Promise<void>;
  // Controls for sidebar filter
  projectLimit: number;
  setProjectLimit: React.Dispatch<React.SetStateAction<number>>;
  totalProjects: number;
  // Pagination controls
  currentPage: number;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  totalPages: number;
  // Prefetch progress for task counts
  isPrefetching: boolean;
  prefetchDone: number;
  prefetchCount: number;
  // HR-only filter controls
  isHRUser: boolean;
  filterMode: 'me' | 'all';
  setFilterMode: React.Dispatch<React.SetStateAction<'me' | 'all'>>;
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
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [creatingProject, setCreatingProject] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [projectLimit, setProjectLimit] = useState<number>(5);
  const [totalProjects, setTotalProjects] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [isPrefetching, setIsPrefetching] = useState<boolean>(false);
  const [prefetchDone, setPrefetchDone] = useState<number>(0);
  const [prefetchCount, setPrefetchCount] = useState<number>(0);
  
  // HR-only filter states
  const [filterMode, setFilterMode] = useState<'me' | 'all'>('me');

  // Track if we've already ensured personal project for this user session
  const personalProjectEnsured = useRef<string | null>(null);

  // Current authenticated user (role/id for RBAC)
  const { user, getToken } = useAuth();
  const role = (user?.role || '').toString().toLowerCase();
  const isHRUser = role === 'hr';

  const isPersonal = (p: Project) =>
    (p.type && p.type.toLowerCase() === 'personal') || (p.project_id || '').startsWith('OWN-');

  // Helper: Check if user is related to project (owner/member/has tasks)
  const isUserRelatedToProject = useCallback((project: Project, userId: string): boolean => {
    // Check if user is owner
    if (project.owner_id === userId) return true;
    
    // Check if user is in members array
    if (Array.isArray(project.members)) {
      const isMember = project.members.some(m => {
        if (typeof m === 'string') return m === userId;
        if (typeof m === 'object' && m !== null) {
          return (m as { user_id?: string }).user_id === userId;
        }
        return false;
      });
      if (isMember) return true;
    }
    
    // Check if user has tasks in this project
    if (Array.isArray(project.tasks) && project.tasks.length > 0) {
      const hasTasks = project.tasks.some(task => {
        if (typeof task === 'object' && task !== null) {
          const t = task as { creatorId?: string; ownerId?: string; assigned_users?: string[] };
          return t.creatorId === userId || 
                 t.ownerId === userId || 
                 (Array.isArray(t.assigned_users) && t.assigned_users.includes(userId));
        }
        return false;
      });
      if (hasTasks) return true;
    }
    
    return false;
  }, []);

  const loadProjects = useCallback(async (overrideLimit?: number, page?: number) => {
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

      // Ensure personal project exists (idempotent; only call once per user session)
      if (personalProjectEnsured.current !== user.id) {
        try {
          await projectsApi.ensurePersonalProject();
          personalProjectEnsured.current = user.id;
        } catch {
          // Non-fatal: continue to load projects even if ensure call fails
        }
      }

      // Probe total for display and potential "All" loads
      let total = 0;
      try {
        const probe = await projectsApi.getProjects({ 
          page: 1, 
          limit: 1
        });
        total = Math.max(0, probe.pagination?.total ?? 0);
        setTotalProjects(total);
      } catch {
        setTotalProjects(0);
      }

      // Respect user-selected project limit (bounded by backend max_limit=100), 0 means ALL pages
      const perPage = 100; // Load in batches of 100
      const limit = overrideLimit ?? projectLimit;
      const pageToLoad = page ?? currentPage;

      // For HR "Me" filter, we need to fetch all projects first, then filter client-side
      // Otherwise pagination won't work correctly
      const needsClientSideFiltering = isHRUser && filterMode === 'me';
      
      // Always load all projects when client-side filtering is needed
      const loadAll = (overrideLimit ?? projectLimit) === 0 || needsClientSideFiltering;

      let list: Project[] = [];

      if (loadAll || needsClientSideFiltering) {
        // Fetch all projects (in batches)
        const totalPagesCalc = Math.max(1, Math.ceil(total / perPage));
        for (let p = 1; p <= totalPagesCalc; p++) {
          const pageData = await projectsApi.getProjects({ 
            page: p, 
            limit: perPage
          });
          if (Array.isArray(pageData.projects)) {
            list.push(...pageData.projects);
          }
        }
      } else {
        // Fetch specific page with desired limit (normal mode)
        const pageData = await projectsApi.getProjects({ 
          page: pageToLoad, 
          limit: limit
        });
        list = Array.isArray(pageData.projects) ? [...pageData.projects] : [];
        
        // Calculate total pages for pagination
        const totalPagesCalc = Math.max(1, Math.ceil(total / limit));
        setTotalPages(totalPagesCalc);
        
        // Update current page
        if (page !== undefined) {
          setCurrentPage(page);
        }
      }

      // Deduplicate (defensive) and sort newest-first
      const uniqueMap = new Map<string, Project>(list.map(p => [p.project_id, p]));
      list = Array.from(uniqueMap.values());

      // Apply HR-only "Me" filter if enabled (before pagination slicing)
      if (isHRUser && filterMode === 'me' && user?.id) {
        list = list.filter(p => isUserRelatedToProject(p, user.id));
        
        // Update totals and pagination for filtered results
        const filteredTotal = list.length;
        setTotalProjects(filteredTotal);
        
        if (loadAll) {
          setTotalPages(1);
          setCurrentPage(1);
        } else {
          // Handle client-side pagination for filtered results
          const filteredPages = Math.max(1, Math.ceil(filteredTotal / limit));
          setTotalPages(filteredPages);
          
          // Slice the filtered list for current page
          const startIdx = (pageToLoad - 1) * limit;
          const endIdx = startIdx + limit;
          list = list.slice(startIdx, endIdx);
          
          // Update current page
          setCurrentPage(pageToLoad);
        }
      }


      // Sort with active projects first, then completed/on-hold, cancelled at bottom
      // Within each status group, sort by created_date (newest first)
      list.sort((a, b) => {
        // Define status priority (lower number = higher priority)
        const getStatusPriority = (status: string) => {
          switch (status) {
            case 'active': return 1;
            case 'completed': return 2;
            case 'on_hold': return 3;
            case 'cancelled': return 4;
            default: return 5;
          }
        };

        const aPriority = getStatusPriority(a.status);
        const bPriority = getStatusPriority(b.status);

        // If different priorities, sort by priority
        if (aPriority !== bPriority) {
          return aPriority - bPriority;
        }

        // If same priority (same status), sort by created_date (newest first)
        const aTime = new Date(a.created_date).getTime();
        const bTime = new Date(b.created_date).getTime();
        return bTime - aTime;
      });

      setProjects(list);

      // Don't auto-select here - let the page component handle it to avoid race conditions
      // Keep selected project object in sync with backend data if one is already selected
      if (selectedProject) {
        const updated = list.find(p => p.project_id === selectedProject.project_id);
        if (updated) {
          // Update selected project with fresh data from the current page
          setSelectedProject(updated);
        } else {
          // If selected project is not in current page, keep it but mark as not found in current page
          // The page component will handle re-selection or URL cleanup
          console.log('Selected project not found in current page:', selectedProject.project_id);
          // Don't clear selection here - let the page component handle it
        }
      }

      // Background prefetch: enrich projects with tasks so counts show without clicking
      (async () => {
        try {
          const selectedLimit = overrideLimit ?? projectLimit;
          const toPrefetch = list.slice(0, selectedLimit === 0 ? list.length : Math.min(selectedLimit, list.length));

          setIsPrefetching(true);
          setPrefetchCount(toPrefetch.length);
          setPrefetchDone(0);

          const batchSize = 20;
          for (let i = 0; i < toPrefetch.length; i += batchSize) {
            const batch = toPrefetch.slice(i, i + batchSize);
            const results = await Promise.allSettled(
              batch.map(p => projectsApi.getProject(p.project_id))
            );

            setProjects(prev => {
              if (!Array.isArray(prev) || prev.length === 0) return prev;
              const map = new Map(prev.map(p => [p.project_id, p]));
              let changed = false;

              for (const r of results) {
                if (r.status === 'fulfilled' && r.value) {
                  const det = r.value as Project;
                  const cur = map.get(det.project_id);
                  if (cur) {
                    // Only update tasks to keep list item fields stable
                    map.set(det.project_id, { ...cur, tasks: det.tasks });
                    changed = true;
                  }
                }
              }

              return changed ? Array.from(map.values()) : prev;
            });

            setPrefetchDone(d => Math.min(d + batch.length, toPrefetch.length));
          }
        } catch {
          // Non-fatal; ignore background prefetch errors
        } finally {
          setIsPrefetching(false);
        }
      })();
    } catch (err) {
      console.error('Failed to load projects:', err);
      setError(err instanceof Error ? err.message : 'Failed to load projects');
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, [user?.id, role, getToken, projectLimit, currentPage, isHRUser, filterMode, isUserRelatedToProject]);

  const createProject = useCallback(async (name: string, description: string) => {
    if (!name.trim()) return;

    // Frontend RBAC hint (backend enforces real permissions)
    if (!(role === 'hr' || role === 'manager')) {
      throw new Error(`${role || 'user'} users are not authorized to create projects`);
    }

    // Set loading state to show skeleton during creation
    setCreatingProject(true);

    try {
      // Create project (void return from API)
      await projectsApi.createProject({ name: name.trim(), description: description.trim() });

      console.log('✅ Project created successfully');

      // Reload projects list and auto-select the newly created project
      await loadProjects();

      // Auto-select the newly created project after a brief delay
      // The newly created project will be the first in the sorted list (newest first)
      setTimeout(() => {
        setProjects(currentProjects => {
          if (currentProjects.length > 0) {
            console.log('Setting as selected project:', currentProjects[0].project_id);
            setSelectedProject(currentProjects[0]);
          }
          return currentProjects;
        });
      }, 100);
    } catch (err) {
      console.error('Failed to create project:', err);
      throw new Error(err instanceof Error ? err.message : 'Failed to create project');
    } finally {
      // Clear loading state
      setCreatingProject(false);
    }
  }, [role, loadProjects, setProjects, setSelectedProject]);

  const updateProject = useCallback(async (
    projectId: string,
    name: string,
    description: string,
    status: string
  ) => {
    // Build update payload but omit empty or unchanged fields to avoid backend validation errors
    const updates: Record<string, unknown> = {};
    const trimmedName = name?.trim();
    const trimmedDescription = description?.trim();
    const newStatus = status;

    // Include name only if non-empty and different from current project name
    if (trimmedName && trimmedName.length > 0 && trimmedName !== selectedProject?.name) {
      updates.name = trimmedName;
    }

    // Include description only if non-empty and different from current project description
    // Important: do NOT send empty string as it will fail Pydantic min_length=1 on backend
    if (typeof trimmedDescription === 'string' && trimmedDescription.length > 0 && trimmedDescription !== selectedProject?.description) {
      updates.description = trimmedDescription;
    }

    // Include status only if it changed
    if (newStatus && newStatus !== selectedProject?.status) {
      updates.status = newStatus;
    }

    // Nothing to update
    if (Object.keys(updates).length === 0) return;

    // Store the currently selected project to preserve it after update
    const currentlySelectedProject = selectedProject;

    try {
      // Update project and get the updated project data directly from API
  const updatedProject = await projectsApi.updateProject(projectId, updates as UpdateProjectData);

      console.log('✅ Project updated:', updatedProject.project_id);

      // If the updated project was currently selected, update it immediately
      if (currentlySelectedProject && currentlySelectedProject.project_id === projectId) {
        setSelectedProject(updatedProject);
      }

      // Also eagerly update the projects list so UI reflecting list/details updates immediately
      setProjects(prev => {
        if (!Array.isArray(prev) || prev.length === 0) return prev;
        return prev.map(p => (p.project_id === updatedProject.project_id ? { ...p, ...updatedProject } : p));
      });

      // Reload projects list in background to keep the list in sync
      // Don't await this to avoid any potential selection interference
      loadProjects().catch(err => {
        console.error('Failed to reload projects after update:', err);
      });
    } catch (err) {
      console.error('Failed to update project:', err);
      throw new Error(err instanceof Error ? err.message : 'Failed to update project');
    }
  }, [loadProjects, selectedProject, setSelectedProject]);

  const deleteProject = useCallback(async (projectId: string) => {
    try {
      await projectsApi.deleteProject(projectId);

      // Reload projects first to get updated list
      await loadProjects();

      // If the deleted project was currently selected, auto-select the first available project
      if (selectedProject?.project_id === projectId) {
        setTimeout(() => {
          setProjects(currentProjects => {
            if (currentProjects.length > 0) {
              setSelectedProject(currentProjects[0]);
            } else {
              setSelectedProject(null);
            }
            return currentProjects;
          });
        }, 100);
      }
    } catch (err) {
      console.error('Failed to delete project:', err);
      throw new Error(err instanceof Error ? err.message : 'Failed to delete project');
    }
  }, [selectedProject, loadProjects, setProjects, setSelectedProject]);

  // Load full project details (including tasks) and update selection/list
  const loadProjectDetails = useCallback(async (projectId: string): Promise<Project | null> => {
    try {
      setLoadingDetails(true);
      const detailed = await projectsApi.getProject(projectId);

      // Update projects array entry if present
      setProjects(prev => {
        if (!Array.isArray(prev) || prev.length === 0) return prev;
        const idx = prev.findIndex(p => p.project_id === projectId);
        if (idx === -1) return prev;
        const copy = [...prev];
        copy[idx] = { ...detailed };
        return copy;
      });

      // Update selectedProject if currently selected matches
      setSelectedProject(prev => {
        if (prev && prev.project_id === projectId) {
          return { ...detailed };
        }
        return prev;
      });

      return detailed;
    } catch (err) {
      console.error('Failed to load project details:', err);
      return null;
    } finally {
      setLoadingDetails(false);
    }
  }, [setProjects, setSelectedProject]);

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

  // Remove a member from a project
  const removeMember = useCallback(async (projectId: string, memberId: string) => {
    try {
      console.log(`🗑️ Attempting to remove member ${memberId} from project ${projectId}`);
      
      const result = await projectsApi.removeMember(projectId, memberId);
      console.log('✅ Member removed successfully from API:', result);

      console.log('🔄 Reloading project details...');
      // Reload project details to reflect member removal
      const updatedProject = await loadProjectDetails(projectId);
      console.log('✅ Project details reloaded:', updatedProject);

      console.log('🔄 Reloading projects list...');
      // Also reload projects list to update member counts
      await loadProjects();
      console.log('✅ Projects list reloaded');
    } catch (err) {
      console.error('❌ Failed to remove member:', err);
      throw new Error(err instanceof Error ? err.message : 'Failed to remove member');
    }
  }, [loadProjectDetails, loadProjects]);

  return {
    projects,
    setProjects,
    selectedProject,
    setSelectedProject,
    loading,
    loadingDetails,
    creatingProject,
    error,
    loadProjects,
    createProject,
    updateProject,
    deleteProject,
    loadProjectDetails,
    removeMember,
    projectLimit,
    setProjectLimit,
    totalProjects,
    currentPage,
    setCurrentPage,
    totalPages,
    isPrefetching,
    prefetchDone,
    prefetchCount,
    // HR-only filter controls
    isHRUser,
    filterMode,
    setFilterMode,
    // RBAC helpers
    canUserCreateProjects,
    canUserEditProject,
    canUserDeleteProject,
    getDeleteTooltipMessage,
  };
};
