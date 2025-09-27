import { useState, useCallback } from 'react';
// import projectsApi from '@/services/projectsApi'; // API removed for frontend development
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
      
      // Simulate API loading delay (reduced for better UX with skeleton)
      await new Promise(resolve => setTimeout(resolve, 800));
      
      // Use mock data instead of API call
      setProjects(initialProjects);
      
      if (!selectedProject && initialProjects.length > 0) {
        setSelectedProject(initialProjects[0]);
      }
      
      console.log('✅ Mock projects loaded successfully');
    } catch (err) {
      console.error('Failed to load projects:', err);
      setError(err instanceof Error ? err.message : 'Failed to load projects');
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, [selectedProject]);

  const createProject = useCallback(async (name: string, description: string) => {
    if (!name.trim()) return;
    
    try {
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Create new project with mock data
      const newProject: Project = {
        project_id: `PRJ-${Date.now()}`, // Simple ID generation
        name: name.trim(),
        description: description.trim(),
        status: 'active',
        owner_id: 1, // Mock user ID
        owner_name: 'Current User', // Mock user name
        members: [],
        created_date: new Date().toISOString(),
        updated_date: new Date().toISOString(),
        tasks: []
      };
      
      setProjects(prev => [...prev, newProject]);
      console.log('✅ Mock project created:', newProject.name);
      
    } catch (err) {
      console.error('Failed to create project:', err);
      throw new Error(err instanceof Error ? err.message : 'Failed to create project');
    }
  }, []);

  const updateProject = useCallback(async (
    projectId: string, 
    name: string, 
    description: string, 
    status: string
  ) => {
    if (!name.trim()) return;
    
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
              updated_date: new Date().toISOString()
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
          updated_date: new Date().toISOString()
        } : null);
      }
      
      console.log('✅ Mock project updated:', name);
      
    } catch (err) {
      console.error('Failed to update project:', err);
      throw new Error(err instanceof Error ? err.message : 'Failed to update project');
    }
  }, [selectedProject]);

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
