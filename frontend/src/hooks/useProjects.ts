import { useState, useCallback } from 'react';
import projectsApi from '@/services/projectsApi';
import type { Project } from '@/types/project';
import { initialProjects } from '@/data/mockProjects';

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
}

export const useProjects = (): UseProjectsReturn => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await projectsApi.getProjects();
      setProjects(response.projects);
      
      if (!selectedProject && response.projects.length > 0) {
        setSelectedProject(response.projects[0]);
      }
    } catch (err) {
      console.error('Failed to load projects:', err);
      setError(err instanceof Error ? err.message : 'Failed to load projects');
      // Fall back to mock data on error
      setProjects(initialProjects);
      if (!selectedProject && initialProjects.length > 0) {
        setSelectedProject(initialProjects[0]);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedProject]);

  const createProject = useCallback(async (name: string, description: string) => {
    if (!name.trim()) return;
    
    try {
      await projectsApi.createProject({
        name: name.trim(),
        description: description.trim(),
      });
      
      // Reload projects
      await loadProjects();
    } catch (err) {
      console.error('Failed to create project:', err);
      throw new Error(err instanceof Error ? err.message : 'Failed to create project');
    }
  }, [loadProjects]);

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
        status,
      });
      
      // Reload projects
      await loadProjects();
    } catch (err) {
      console.error('Failed to update project:', err);
      throw new Error(err instanceof Error ? err.message : 'Failed to update project');
    }
  }, [loadProjects]);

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
  };
};
