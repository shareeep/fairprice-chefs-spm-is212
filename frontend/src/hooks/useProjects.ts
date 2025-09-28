import { useState, useCallback } from 'react';
// import projectsApi from '@/services/projectsApi'; // API removed for frontend development
import type { Project } from '@/types/project';
import { initialProjects, filterProjectsByRole, canCreateProject, canEditProject, canDeleteProject, isPersonalProject } from '@/data/mockProjects';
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
  
  // Get current authenticated user for RBAC
  const { user } = useAuth();

  const loadProjects = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Simulate API loading delay (reduced for better UX with skeleton)
      await new Promise(resolve => setTimeout(resolve, 800));
      
      // Apply RBAC filtering based on current user (frontend layer)
      console.log('🔍 User Debug from useProjects:', {
        user: user,
        userId: user?.id,
        userRole: user?.role,
        userType: typeof user,
        hasId: !!user?.id,
        hasRole: !!user?.role
      });
      
      let filteredProjects = initialProjects;
      if (user?.id && user?.role) {
        filteredProjects = filterProjectsByRole(initialProjects, { id: user.id, role: user.role });
        console.log(`🔐 RBAC: ${user.role} user can see ${filteredProjects.length}/${initialProjects.length} projects`);
      } else {
        console.log('⚠️ No authenticated user with valid role - showing no projects');
        filteredProjects = [];
      }
      
      setProjects(filteredProjects);
      
      if (!selectedProject && filteredProjects.length > 0) {
        setSelectedProject(filteredProjects[0]);
      }
      
      console.log('✅ RBAC-filtered projects loaded successfully');
    } catch (err) {
      console.error('Failed to load projects:', err);
      setError(err instanceof Error ? err.message : 'Failed to load projects');
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, [user, selectedProject]);

  const createProject = useCallback(async (name: string, description: string) => {
    if (!name.trim() || !user?.id || !user?.role) return;
    
    // Check RBAC permission
    if (!canCreateProject(user.role)) {
      throw new Error(`${user.role} users are not authorized to create projects`);
    }
    
    try {
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Create new project with current user as owner
      const newProject: Project = {
        project_id: `PRJ-${Date.now()}`, // Simple ID generation
        name: name.trim(),
        description: description.trim(),
        status: 'active',
        owner_id: user.id, // Use authenticated user ID
        owner_name: user.username || user.email, // Use authenticated user name
        type: 'regular', // Default to regular project type
        members: [],
        created_date: new Date().toISOString(),
        updated_date: new Date().toISOString(),
        deleted: false, // New projects are not deleted
        deletion_date: undefined, // No deletion date
        permanent_deletion_date: undefined, // No permanent deletion date
        created_by: user.id, // Created by current user
        updated_by: user.id, // Last updated by current user
        tasks: []
      };
      
      setProjects(prev => [...prev, newProject]);
      console.log(`✅ RBAC: ${user.role} created project:`, newProject.name);
      
    } catch (err) {
      console.error('Failed to create project:', err);
      throw new Error(err instanceof Error ? err.message : 'Failed to create project');
    }
  }, [user?.id, user?.role, user?.username, user?.email]);

  const updateProject = useCallback(async (
    projectId: string, 
    name: string, 
    description: string, 
    status: string
  ) => {
    if (!name.trim() || !user?.id || !user?.role) return;
    
    // Find the project to check RBAC permissions
    const projectToUpdate = projects.find(p => p.project_id === projectId);
    if (!projectToUpdate) {
      throw new Error('Project not found');
    }
    
    // Check RBAC permission
    if (!canEditProject(projectToUpdate, user.role)) {
      throw new Error(`${user.role} users are not authorized to edit this project`);
    }
    
    try {
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 300));
      
      const validStatus = status as Project['status']; // Type cast to ensure valid status
      
      setProjects(prev => prev.map(project => 
        project.project_id === projectId 
          ? {
              ...project,
              name: name.trim(),
              description: description.trim(),
              status: validStatus,
              updated_date: new Date().toISOString(),
              updated_by: user.id // Track who updated the project
            }
          : project
      ));
      
      // Update selected project if it's the one being updated
      if (selectedProject?.project_id === projectId) {
        setSelectedProject(prev => prev ? {
          ...prev,
          name: name.trim(),
          description: description.trim(),
          status: validStatus,
          updated_date: new Date().toISOString(),
          updated_by: user.id // Track who updated the project
        } : null);
      }
      
      console.log(`✅ RBAC: ${user.role} updated project:`, name);
      
    } catch (err) {
      console.error('Failed to update project:', err);
      throw new Error(err instanceof Error ? err.message : 'Failed to update project');
    }
  }, [projects, selectedProject, user?.id, user?.role]);

  const deleteProject = useCallback(async (projectId: string) => {
    if (!user?.id || !user?.role) return;
    
    // Find the project to check RBAC permissions
    const projectToDelete = projects.find(p => p.project_id === projectId);
    if (!projectToDelete) {
      throw new Error('Project not found');
    }
    
    // Check RBAC permission
    if (!canDeleteProject(projectToDelete, user.role, user.id)) {
      throw new Error(`You are not authorized to delete this project`);
    }
    
    try {
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Remove the project from the list (soft delete in backend)
      setProjects(prev => prev.filter(project => project.project_id !== projectId));
      
      // If the deleted project was selected, clear selection
      if (selectedProject?.project_id === projectId) {
        setSelectedProject(null);
      }
      
      console.log(`✅ RBAC: ${user.role} deleted project:`, projectToDelete.name);
      
    } catch (err) {
      console.error('Failed to delete project:', err);
      throw new Error(err instanceof Error ? err.message : 'Failed to delete project');
    }
  }, [projects, selectedProject, user?.id, user?.role]);

  // RBAC helper functions for components
  const canUserCreateProjects = user?.role ? canCreateProject(user.role) : false;
  
  const canUserEditProject = useCallback((project: Project): boolean => {
    if (!user?.role) return false;
    return canEditProject(project, user.role);
  }, [user?.role]);
  
  const canUserDeleteProject = useCallback((project: Project): boolean => {
    if (!user?.role || !user?.id) return false;
    return canDeleteProject(project, user.role, user.id);
  }, [user?.role, user?.id]);

  const getDeleteTooltipMessage = useCallback((project: Project): string | null => {
    if (!user?.id) return null;
    
    // Personal projects cannot be deleted
    if (project.project_id.startsWith('OWN-')) {
      return "Can't delete your base personal project";
    }
    
    // Not the owner
    if (project.owner_id !== user.id) {
      return "Only project owner can delete this project";
    }
    
    return null; // Can delete
  }, [user?.id]);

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
