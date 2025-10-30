import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import type { Project } from '@/types/project';
import { getStatusColor, formatStatus } from '@/utils/projectUtils';
import { useProjects } from '@/hooks/useProjects';
import { useAuth } from '@/hooks/useAuth';
import { ProjectDialog } from '@/components/projects/ProjectDialog';
import ProjectSidebar from '@/components/projects/ProjectSidebar';
import ProjectStats from '@/components/projects/ProjectStats';
import TaskList from '@/components/projects/TaskList';
import { ProjectDetailSkeleton, ProjectSidebarSkeleton } from '@/components/projects/ProjectDetailSkeleton';
import { Card } from '@/components/ui/card';
import { UserName } from '@/components/projects/UserName';

export default function Projects() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [showNewProjectDialog, setShowNewProjectDialog] = useState(false);
  
  const [showEditProjectDialog, setShowEditProjectDialog] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDescription, setNewProjectDescription] = useState('');
  const [newProjectStatus, setNewProjectStatus] = useState('active');
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [showMobileProjectsList, setShowMobileProjectsList] = useState(false);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [pendingPageChange, setPendingPageChange] = useState(false);

  // Use custom hooks
  const { user } = useAuth();
  const {
    projects,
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
    // HR-only filter controls
    isHRUser,
    filterMode,
    setFilterMode,
    // RBAC helpers
    canUserCreateProjects,
    canUserEditProject,
  } = useProjects();

  const canCreate = canUserCreateProjects;
  // Permission used for the inline Edit button (based on currently selected project)
  const canEdit = selectedProject ? canUserEditProject(selectedProject) : false;
  // Permission used for the edit dialog submit button and dialog controls.
  // Use the explicit editingProject so dialog state isn't affected by a change
  // to `selectedProject` while the modal is open (prevents intermittent disabling).
  const canEditForDialog = editingProject ? canUserEditProject(editingProject) : false;

  // Change number of projects to load and refresh list (also updates task counts)
  const handleProjectLimitChange = (limit: number) => {
    // 0 means 'All'
    const safe = limit === 0 ? 0 : Math.min(100, Math.max(1, limit));
    setProjectLimit(safe);
    setCurrentPage(1); // Reset to page 1 when changing limit
    void loadProjects(safe, 1);
  };

  // Handle page change
  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages) return;
    // Scroll to top when changing pages
    window.scrollTo({ top: 0, behavior: 'smooth' });
    // Mark that we're changing pages
    setPendingPageChange(true);
    // Load new page
    void loadProjects(projectLimit, page);
  };


  // Custom project selection handler that updates URL without page refresh
  const handleProjectSelect = (project: Project) => {
    // Scroll to top of page
    window.scrollTo({ top: 0, behavior: 'smooth' });
    
    // Instant state update - no loading, no delays
    setSelectedProject(project);
    // Update URL without causing page refresh
    setSearchParams({ selected: project.project_id }, { replace: true });
    // Hide mobile projects list after selection
    setShowMobileProjectsList(false);
    // Reset tracker and load detailed project (with tasks) in background
    lastLoadedProjectId.current = project.project_id;
    // When manually switching projects, only show TaskList skeleton (not full page)
    setIsInitialLoad(false);
    void loadProjectDetails(project.project_id);
  };

  // Load projects on mount
  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  // Reload projects when HR filter changes (Me/All)
  useEffect(() => {
    if (isHRUser) {
      // Reset to page 1 when filter changes
      setCurrentPage(1);
      void loadProjects(projectLimit, 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterMode]);

  // Track which project ID we've loaded to prevent duplicate calls
  const lastLoadedProjectId = useRef<string | null>(null);

  // Handle URL parameter to pre-select project (only run when URL or projects list changes)
  useEffect(() => {
    const selectedProjectId = searchParams.get('selected');
    if (selectedProjectId && projects.length > 0) {
      const project = projects.find(p => p.project_id === selectedProjectId);
      if (project && (!selectedProject || selectedProject.project_id !== project.project_id)) {
        setSelectedProject(project);
        // Only load details if we haven't already loaded this project
        if (lastLoadedProjectId.current !== project.project_id) {
          lastLoadedProjectId.current = project.project_id;
          loadProjectDetails(project.project_id).then(() => {
            setIsInitialLoad(false); // Mark initial load as complete
          });
        }
      } else if (!project && selectedProject) {
        // Selected project not found in current page, clear URL param to avoid confusion
        setSearchParams({}, { replace: true });
      }
    } else if (projects.length > 0 && !selectedProject && !pendingPageChange) {
      // Auto-select first project if none selected, no URL param, and not in page change
      setSelectedProject(projects[0]);
      setSearchParams({ selected: projects[0].project_id }, { replace: true });
      // Only load details if we haven't already loaded this project
      if (lastLoadedProjectId.current !== projects[0].project_id) {
        lastLoadedProjectId.current = projects[0].project_id;
        loadProjectDetails(projects[0].project_id).then(() => {
          setIsInitialLoad(false); // Mark initial load as complete
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, projects.length, pendingPageChange]); // Added pendingPageChange to deps

  // Sync selectedProject with enriched project from projects array (after prefetch/detail loads)
  // This runs when projects array updates with new task data
  useEffect(() => {
    if (selectedProject && projects.length > 0) {
      const enrichedProject = projects.find(p => p.project_id === selectedProject.project_id);
      if (enrichedProject) {
        // Update selected project with enriched data (tasks, etc.)
        if (enrichedProject.tasks && enrichedProject.tasks.length > 0) {
          const currentTaskCount = selectedProject.tasks?.length || 0;
          const enrichedTaskCount = enrichedProject.tasks.length;
          if (enrichedTaskCount > currentTaskCount) {
            setSelectedProject(enrichedProject);
          }
        }
      } else {
        // Selected project not found in current projects list (e.g., after pagination)
        console.log('Selected project not in current page, clearing selection');
        setSelectedProject(null);
        // Clear URL parameter to avoid confusion
        setSearchParams({}, { replace: true });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, selectedProject]); // Depend on both projects and selectedProject

  // Auto-select first project when page changes, but only if no project is currently selected
  useEffect(() => {
    if (pendingPageChange && !loading && projects.length > 0 && !selectedProject) {
      const firstProject = projects[0];
      setSelectedProject(firstProject);
      setSearchParams({ selected: firstProject.project_id }, { replace: true });
      lastLoadedProjectId.current = firstProject.project_id;
      setIsInitialLoad(false);
      void loadProjectDetails(firstProject.project_id);
      setPendingPageChange(false);
    } else if (pendingPageChange && !loading) {
      // If page change completed but we already have a selected project, just clear the pending flag
      setPendingPageChange(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPageChange, loading, projects, selectedProject]);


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
      
      console.log('✅ Project created successfully');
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
      
      console.log('✅ Project updated successfully');
    } catch (err) {
      console.error('❌ Failed to update project:', err);
    }
  };

  const handleDeleteProject = async () => {
    if (!editingProject) return;
    
    try {
      console.log('🗑️ Deleting project:', editingProject.name);
      await deleteProject(editingProject.project_id);
      
      // Reset form
      setNewProjectName('');
      setNewProjectDescription('');
      setNewProjectStatus('active');
      setShowEditProjectDialog(false);
      setEditingProject(null);
      
      console.log('✅ Project deleted successfully');
    } catch (err) {
      console.error('❌ Failed to delete project:', err);
      alert(err instanceof Error ? err.message : 'Failed to delete project');
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!editingProject) return;
    await removeMember(editingProject.project_id, memberId);
    
    // After member removal, reload the editing project to reflect changes
    // The hook already reloads selectedProject, so we just need to sync editingProject
    const reloadedProject = await loadProjectDetails(editingProject.project_id);
    if (reloadedProject) {
      setEditingProject(reloadedProject);
    }
  };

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
    <div className="min-h-dvh bg-slate-50">
      {/* Page container with card wrapper */}
      <main className="mx-auto w-full max-w-7xl p-4 sm:p-6">
        <Card className="shadow-soft overflow-hidden">
          {/* Mobile Projects Toggle Button - Only visible on mobile/tablet (below 1024px) */}
          <div className="lg:hidden border-b border-slate-200 px-4 py-3 bg-white sticky top-0 z-10">
              <button
                onClick={() => setShowMobileProjectsList(!showMobileProjectsList)}
                className="flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-50 py-1 px-3 rounded-md transition-colors"
              >
                <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
                <span className="text-slate-900 font-semibold">
                  {showMobileProjectsList ? 'Back to Project' : 'View Projects'}
                </span>
            </button>
          </div>
  
            {/* Main Layout - Responsive */}
            <div className="lg:flex lg:min-h-0">
        {/* Projects Sidebar - Hidden on mobile/tablet unless toggled */}
        <div className={`${
          showMobileProjectsList ? 'block' : 'hidden'
        } lg:block lg:flex-shrink-0 lg:overflow-y-auto`}>
          {loading || creatingProject ? (
            <ProjectSidebarSkeleton count={projectLimit === 0 ? 5 : projectLimit} />
          ) : (
            <ProjectSidebar
              projects={projects}
              selectedProject={selectedProject}
              onProjectSelect={handleProjectSelect}
              onNewProject={() => setShowNewProjectDialog(true)}
              canCreate={canCreate}
              createDisabledReason={!canCreate ? 'Only managers or HR can create projects' : creatingProject ? 'Creating project...' : undefined}
              projectLimit={projectLimit}
              onChangeProjectLimit={handleProjectLimitChange}
              totalProjects={totalProjects}
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
              // HR-only filter props
              isHRUser={isHRUser}
              filterMode={filterMode}
              onFilterModeChange={setFilterMode}
            />
          )}
          </div>

          {/* Main Content - Always visible, full width on mobile/tablet */}
          <div className={`${
            showMobileProjectsList ? 'hidden lg:flex' : 'flex'
          } flex-1 lg:overflow-y-auto`}>
          {loading || creatingProject || (isInitialLoad && loadingDetails) ? (
            // Show full page skeleton during initial load OR when loading first project's tasks
            <ProjectDetailSkeleton />
          ) : selectedProject ? (
            <div className="w-full bg-slate-50 overflow-y-auto">
              {/* Project Header */}
              <div className="bg-white p-4 lg:p-6 border-b border-slate-200">
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between mb-4 gap-4">
                  <div className="flex-1 min-w-0">
                    <h1 className="text-xl lg:text-2xl font-bold text-slate-900 mb-2 break-words">
                      {selectedProject.name}
                    </h1>
                    <p className="text-slate-600 mb-3 text-sm lg:text-base break-words">
                      {selectedProject.description}
                    </p>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border ring-1 w-fit ${getStatusColor(selectedProject.status)}`}>
                        {formatStatus(selectedProject.status)}
                      </span>
                      <div className="flex flex-col sm:flex-row gap-1 sm:gap-4 text-xs lg:text-sm text-slate-600">
                        <span className="whitespace-nowrap">
                          Owner: <UserName userId={selectedProject.owner_id} className="font-medium" />
                        </span>
                        <span className="whitespace-nowrap">
                          Created: {new Date(selectedProject.created_date).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => { if (canEdit) openEditProject(selectedProject); }}
                    disabled={!canEdit}
                    title={!canEdit ? 'You are not allowed to edit this project' : undefined}
                    className={`px-3 py-2 lg:px-4 border rounded-md flex items-center gap-2 text-sm w-fit flex-shrink-0 ${
                      canEdit
                        ? 'text-slate-600 border-slate-300 hover:bg-slate-50'
                        : 'text-slate-400 border-slate-200 cursor-not-allowed bg-slate-50'
                    }`}
                  >
                    <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    <span className="hidden sm:inline">Edit Project</span>
                    <span className="sm:hidden">Edit</span>
                  </button>
                </div>

                <ProjectStats project={selectedProject} />
              </div>

              {/* Tasks content */}
              <div className="p-4 lg:p-6">
                <TaskList
                  tasks={selectedProject.tasks}
                  isLoading={loadingDetails}
                  onCreateTask={createDemoTask}
                  projectId={selectedProject.project_id}
                />
              </div>
            </div>
          ) : (
            // No project selected state - properly centered
            <div className="flex items-center justify-center w-full min-h-[60vh] bg-slate-50">
              <div className="text-center px-4">
                <div className="text-slate-400 text-5xl lg:text-6xl mb-4">📁</div>
                <h2 className="text-xl lg:text-2xl font-semibold text-slate-900 mb-3">Create a Project</h2>
                <p className="text-slate-600 text-sm lg:text-base max-w-md">Create a project from the sidebar to get started, or ask your manager to add you to a project.</p>
              </div>
            </div>
          )}
          </div>
        </div>
      </Card>
    </main>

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
  isSubmitDisabled={!newProjectName.trim() || !newProjectDescription.trim() || !canCreate || creatingProject}
        submitButtonText={!canCreate ? 'Staff cannot create projects' : creatingProject ? 'Creating...' : undefined}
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
        onDelete={handleDeleteProject}
        onRemoveMember={handleRemoveMember}
        showDeleteButton={true}
        editingProject={editingProject}
        currentUser={user}
  isSubmitDisabled={!newProjectName.trim() || !newProjectDescription.trim() || !canEditForDialog}
        submitButtonText={!canEditForDialog ? 'You cannot edit this project' : undefined}
      />
    </div>
  );
}
