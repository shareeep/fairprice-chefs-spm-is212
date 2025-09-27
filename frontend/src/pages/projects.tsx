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
import { ProjectDetailSkeleton, ProjectSidebarSkeleton } from '@/components/projects/ProjectDetailSkeleton';
import { ScrollArea } from '@/components/ui/scroll-area';

export default function Projects() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [showNewProjectDialog, setShowNewProjectDialog] = useState(false);
  const [showEditProjectDialog, setShowEditProjectDialog] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDescription, setNewProjectDescription] = useState('');
  const [newProjectStatus, setNewProjectStatus] = useState('active');
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [showMobileProjectsList, setShowMobileProjectsList] = useState(false);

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

  // Custom project selection handler that updates URL without page refresh
  const handleProjectSelect = (project: Project) => {
    console.log('🎯 Switching to project:', project.name, '(INSTANT - NO LOADING)');
    console.log('📊 Project stats:', {
      tasks: project.tasks?.length || 0,
      members: project.members.length,
      status: project.status
    });
    
    // Instant state update - no loading, no delays
    setSelectedProject(project);
    // Update URL without causing page refresh
    setSearchParams({ selected: project.project_id }, { replace: true });
    // Hide mobile projects list after selection
    setShowMobileProjectsList(false);
  };

  // Load projects on mount
  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  // Handle URL parameter to pre-select project
  useEffect(() => {
    const selectedProjectId = searchParams.get('selected');
    if (selectedProjectId && projects.length > 0) {
      const project = projects.find(p => p.project_id === selectedProjectId);
      if (project && (!selectedProject || selectedProject.project_id !== project.project_id)) {
        console.log('🔗 Loading project from URL:', project.name);
        setSelectedProject(project);
      }
    } else if (projects.length > 0 && !selectedProject) {
      // Auto-select first project if none selected and no URL param
      console.log('🎯 Auto-selecting first project:', projects[0].name);
      setSelectedProject(projects[0]);
      setSearchParams({ selected: projects[0].project_id }, { replace: true });
    }
  }, [searchParams, projects, selectedProject, setSelectedProject, setSearchParams]);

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

  // Show error screen only for actual errors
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
    <div>
      {/* Header with mock mode indicator */}
      <ProjectsHeader />

      {/* Mobile Projects Toggle Button - Only visible on mobile */}
      <div className="md:hidden border-b border-slate-200 bg-white px-4 py-3">
        <button
          onClick={() => setShowMobileProjectsList(!showMobileProjectsList)}
          className="flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
          <span className="text-slate-700">
            {showMobileProjectsList ? 'Back to Project' : 'View Projects'}
          </span>
          {selectedProject && !showMobileProjectsList && (
            <span className="text-slate-500 truncate">• {selectedProject.name}</span>
          )}
        </button>
      </div>

      {/* Main Layout - Responsive */}
      <div className="md:flex md:h-[80vh]">
        {/* Projects Sidebar - Hidden on mobile unless toggled */}
        <div className={`${
          showMobileProjectsList ? 'block' : 'hidden'
        } md:block md:flex-shrink-0`}>
          {loading ? (
            <ProjectSidebarSkeleton />
          ) : (
            <ProjectSidebar
              projects={projects}
              selectedProject={selectedProject}
              onProjectSelect={handleProjectSelect}
              onNewProject={() => setShowNewProjectDialog(true)}
            />
          )}
        </div>

        {/* Main Content - Always visible, full width on mobile */}
        <div className={`${
          showMobileProjectsList ? 'hidden md:flex' : 'flex'
        } flex-1 h-[80vh] md:h-auto`}>
          {loading ? (
            // Show skeleton while loading initial data
            <ProjectDetailSkeleton />
          ) : selectedProject ? (
            <ScrollArea className="w-full h-full bg-slate-50">
              {/* Project Header - Scrolls with content */}
              <div className="bg-white p-4 md:p-6 border-b border-slate-200">
                <div className="flex flex-col md:flex-row md:items-start md:justify-between mb-4 gap-4">
                  <div className="flex-1">
                    <h1 className="text-xl md:text-2xl font-bold text-slate-900 mb-2">
                      {selectedProject.name}
                    </h1>
                    <p className="text-slate-600 mb-3 text-sm md:text-base">
                      {selectedProject.description}
                    </p>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border ring-1 w-fit ${getStatusColor(selectedProject.status)}`}>
                        {formatStatus(selectedProject.status)}
                      </span>
                      <div className="flex flex-col sm:flex-row gap-1 sm:gap-4 text-xs md:text-sm text-slate-600">
                        <span>
                          Owner: <span className="font-medium">{selectedProject.owner_name}</span>
                        </span>
                        <span>
                          Created: {new Date(selectedProject.created_date).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => openEditProject(selectedProject)}
                    className="px-3 py-2 md:px-4 text-slate-600 border border-slate-300 rounded-md hover:bg-slate-50 flex items-center gap-2 text-sm w-fit"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    <span className="hidden sm:inline">Edit Project</span>
                    <span className="sm:hidden">Edit</span>
                  </button>
                </div>

                <ProjectStats project={selectedProject} />
              </div>

              {/* Tasks content - scrolls naturally with project details */}
              <div className="p-4 md:p-6">
                <TaskList
                  tasks={selectedProject.tasks}
                  onCreateTask={createDemoTask}
                />
              </div>
            </ScrollArea>
          ) : (
            // No project selected state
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
