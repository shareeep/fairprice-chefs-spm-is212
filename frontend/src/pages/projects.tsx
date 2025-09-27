import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
// import { ReadyState } from 'react-use-websocket'; // WebSocket removed for now
import type { Project } from '@/types/project';
import { getStatusColor, formatStatus } from '@/utils/projectUtils';
import { useProjects } from '@/hooks/useProjects';
// import { useProjectWebSocket } from '@/hooks/useProjectWebSocket'; // WebSocket removed for now
import { ProjectDialog } from '@/components/projects/ProjectDialog';
import { ProjectSidebar } from '@/components/projects/ProjectSidebar';
import { ProjectStats } from '@/components/projects/ProjectStats';
import { TaskList } from '@/components/projects/TaskList';
import { ProjectsHeader } from '@/components/projects/ProjectsHeader';

export default function Projects() {
  const [searchParams] = useSearchParams();
  const [showNewProjectDialog, setShowNewProjectDialog] = useState(false);
  const [showEditProjectDialog, setShowEditProjectDialog] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDescription, setNewProjectDescription] = useState('');
  const [newProjectStatus, setNewProjectStatus] = useState('active');
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  // Use custom hooks
  const {
    projects,
    // setProjects, // Not needed in mock mode
    selectedProject,
    setSelectedProject,
    loading,
    error,
    loadProjects,
    createProject,
    updateProject,
  } = useProjects();

  // WebSocket functionality removed for now - focusing on frontend with mock data
  // const { sendJsonMessage, readyState, connectionStatus } = useProjectWebSocket(
  //   selectedProject,
  //   setSelectedProject,
  //   setProjects
  // );

  // Load projects on mount
  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  // Handle URL parameter to pre-select project
  useEffect(() => {
    const selectedProjectId = searchParams.get('selected');
    if (selectedProjectId && projects.length > 0) {
      const project = projects.find(p => p.project_id === selectedProjectId);
      if (project) {
        setSelectedProject(project);
      }
    }
  }, [searchParams, projects, setSelectedProject]);

  // // Create task via WebSocket - REMOVED for now
  // const createTaskViaWebSocket = (taskData: {
  //   title: string;
  //   description: string;
  //   priority: 'low' | 'medium' | 'high' | 'urgent';
  //   assignee?: string;
  //   due_date?: string;
  // }) => {
  //   if (readyState === ReadyState.OPEN && selectedProject) {
  //     sendJsonMessage({
  //       type: 'create_task',
  //       data: {
  //         project_id: selectedProject.project_id,
  //         ...taskData,
  //       },
  //       timestamp: new Date().toISOString(),
  //     });
  //   }
  // };

  // Mock task creation for frontend development
  const createDemoTask = () => {
    console.log('🔧 Demo Task Creation - This will be implemented with proper API integration');
    console.log('Selected Project:', selectedProject?.name);
    console.log('Task would be added to project:', selectedProject?.project_id);
    
    // In a real implementation, this would open a task creation modal
    // For now, just show in console that the feature is working
    alert(`Demo: Would create a new task in "${selectedProject?.name}" project`);
  };

  // Project CRUD handlers
  const handleCreateProject = async () => {
    if (!newProjectName.trim()) return;
    
    try {
      console.log('🚀 Creating project:', newProjectName);
      await createProject(newProjectName, newProjectDescription);
      
      // Reset form
      setNewProjectName('');
      setNewProjectDescription('');
      setNewProjectStatus('active');
      setShowNewProjectDialog(false);
      
      console.log('✅ Project created successfully in mock mode');
    } catch (err) {
      console.error('❌ Failed to create project:', err);
    }
  };

  const openEditProject = (project: Project) => {
    setEditingProject(project);
    setNewProjectName(project.name);
    setNewProjectDescription(project.description);
    setNewProjectStatus(project.status);
    setShowEditProjectDialog(true);
  };

  const handleUpdateProject = async () => {
    if (!editingProject || !newProjectName.trim()) return;
    
    try {
      console.log('📝 Updating project:', editingProject.name, '->', newProjectName);
      await updateProject(
        editingProject.project_id,
        newProjectName,
        newProjectDescription,
        newProjectStatus
      );
      
      // Reset form
      setNewProjectName('');
      setNewProjectDescription('');
      setNewProjectStatus('active');
      setShowEditProjectDialog(false);
      setEditingProject(null);
      
      console.log('✅ Project updated successfully in mock mode');
    } catch (err) {
      console.error('❌ Failed to update project:', err);
    }
  };

  // const createDemoTask = () => {
  //   createTaskViaWebSocket({
  //     title: `New Task ${Date.now()}`,
  //     description: "Task created via WebSocket",
  //     priority: "medium",
  //     assignee: "Demo User"
  //   });
  // };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-slate-600">Loading projects...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 mb-4">⚠️</div>
          <h2 className="text-xl font-semibold text-slate-900 mb-2">Error Loading Projects</h2>
          <p className="text-slate-600 mb-4">{error}</p>
          <button 
            onClick={() => loadProjects()} 
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header with mock mode indicator */}
      <ProjectsHeader />

      {/* Main Layout */}
      <div className="flex h-[calc(100vh-120px)]">
        <ProjectSidebar
          projects={projects}
          selectedProject={selectedProject}
          onProjectSelect={setSelectedProject}
          onNewProject={() => setShowNewProjectDialog(true)}
        />

        {/* Main Content - Selected Project Details */}
        <div className="flex-1 overflow-y-auto">
          {selectedProject ? (
            <div className="p-6">
              {/* Project Header */}
              <div className="mb-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h1 className="text-2xl font-bold text-slate-900 mb-2">
                      {selectedProject.name}
                    </h1>
                    <p className="text-slate-600 mb-3">
                      {selectedProject.description}
                    </p>
                    <div className="flex items-center gap-4">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border ring-1 ${getStatusColor(selectedProject.status)}`}>
                        {formatStatus(selectedProject.status)}
                      </span>
                      <span className="text-sm text-slate-600">
                        Owner: <span className="font-medium">{selectedProject.owner_name}</span>
                      </span>
                      <span className="text-sm text-slate-600">
                        Created: {new Date(selectedProject.created_date).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => openEditProject(selectedProject)}
                    className="px-4 py-2 text-slate-600 border border-slate-300 rounded-md hover:bg-slate-50 flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    Edit Project
                  </button>
                </div>

                <ProjectStats project={selectedProject} />
              </div>

              <TaskList
                tasks={selectedProject.tasks}
                onCreateTask={createDemoTask}
              />
            </div>
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <div className="text-slate-400 text-4xl mb-4">📁</div>
                <h2 className="text-xl font-semibold text-slate-900 mb-2">Select a Project</h2>
                <p className="text-slate-600">Choose a project from the sidebar to view its details</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Project Dialogs */}
      <ProjectDialog
        open={showNewProjectDialog}
        onOpenChange={setShowNewProjectDialog}
        mode="create"
        title="Create New Project"
        description="Add a new project to organize your work and collaborate with others"
        projectName={newProjectName}
        projectDescription={newProjectDescription}
        onProjectNameChange={setNewProjectName}
        onProjectDescriptionChange={setNewProjectDescription}
        onSubmit={handleCreateProject}
        onCancel={() => {
          setNewProjectName('');
          setNewProjectDescription('');
          setNewProjectStatus('active');
        }}
        isSubmitDisabled={!newProjectName.trim()}
      />

      <ProjectDialog
        open={showEditProjectDialog}
        onOpenChange={setShowEditProjectDialog}
        mode="edit"
        title="Edit Project"
        description="Update project details and settings"
        status={newProjectStatus}
        projectName={newProjectName}
        projectDescription={newProjectDescription}
        onProjectNameChange={setNewProjectName}
        onProjectDescriptionChange={setNewProjectDescription}
        onStatusChange={setNewProjectStatus}
        onSubmit={handleUpdateProject}
        onCancel={() => {
          setNewProjectName('');
          setNewProjectDescription('');
          setNewProjectStatus('active');
          setEditingProject(null);
        }}
        isSubmitDisabled={!newProjectName.trim()}
      />
    </div>
  );
}
