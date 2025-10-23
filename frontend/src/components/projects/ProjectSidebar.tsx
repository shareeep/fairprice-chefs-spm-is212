import React from 'react';
import type { Project } from '@/types/project';
import { getStatusColor, formatStatus } from '@/utils/projectUtils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { UserName } from '@/components/projects/UserName';

interface ProjectSidebarProps {
  projects: Project[];
  selectedProject: Project | null;
  onProjectSelect: (project: Project) => void;
  onNewProject: () => void;
  canCreate?: boolean;
  createDisabledReason?: string;
  projectLimit?: number;
  onChangeProjectLimit?: (limit: number) => void;
  totalProjects?: number;
  currentPage?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  // HR-only filter props
  isHRUser?: boolean;
  filterMode?: 'me' | 'all';
  onFilterModeChange?: (mode: 'me' | 'all') => void;
}

const ProjectSidebar: React.FC<ProjectSidebarProps> = ({
  projects,
  selectedProject,
  onProjectSelect,
  onNewProject,
  canCreate = true,
  createDisabledReason,
  projectLimit = 5,
  onChangeProjectLimit,
  totalProjects = 0,
  currentPage = 1,
  totalPages = 1,
  onPageChange,
  // HR-only props
  isHRUser = false,
  filterMode = 'all',
  onFilterModeChange,
}) => {
  return (
    <div className="w-full lg:w-80 bg-white border-r border-slate-200 flex flex-col h-[70vh] lg:h-full">
      <div className="p-4 border-b border-slate-200 flex-shrink-0">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-semibold text-slate-900">All Projects</h2>
          <button
            onClick={onNewProject}
            disabled={!canCreate}
            title={!canCreate ? (createDisabledReason || 'Only managers or HR can create projects') : undefined}
            className={`text-xs px-2 py-1 rounded ${
              !canCreate
                ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            + New
          </button>
        </div>
        <p className="text-sm text-slate-600">View project details</p>

        {/* HR-only filter controls */}
        {isHRUser && (
          <div className="mt-2">
            {/* Me | All Employees segmented control */}
            <div className="inline-flex items-center bg-slate-100 rounded p-0.5">
              <button
                onClick={() => onFilterModeChange?.('me')}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                  filterMode === 'me'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Me
              </button>
              <button
                onClick={() => onFilterModeChange?.('all')}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                  filterMode === 'all'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Employees
              </button>
            </div>
          </div>
        )}

        {/* Simple control to choose how many projects to load */}
        <div className="mt-2 flex items-center gap-2">
          <label className="text-xs text-slate-600">Show</label>
          <select
            value={projectLimit}
            onChange={(e) => onChangeProjectLimit?.(parseInt(e.target.value, 10))}
            className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={15}>15</option>
            <option value={0}>All</option>
          </select>
          <span className="text-xs text-slate-500">
            Projects • Total {totalProjects}
          </span>
        </div>
      </div>
      
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-3 space-y-2">
          {projects.map((project) => (
            <div
              key={project.project_id}
              onClick={() => onProjectSelect(project)}
              className={`group p-3 md:p-4 rounded-lg border cursor-pointer transition-all duration-200 transform hover:scale-[1.02] ${
                selectedProject && selectedProject.project_id === project.project_id
                  ? "bg-blue-50 border-blue-200 ring-1 ring-blue-200 scale-[1.02]"
                  : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 hover:shadow-sm"
              }`}
            >
              <div className="flex items-start justify-between mb-3">
                <h3 className="font-medium text-slate-900 text-sm leading-tight pr-2 line-clamp-2">
                  {project.name}
                </h3>
              </div>
              
              <div className="flex items-center gap-2 mb-3">
                <span className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium border ring-1 ${getStatusColor(project.status)}`}>
                  {formatStatus(project.status)}
                </span>
              </div>
              
              <p className="text-xs text-slate-600 line-clamp-2 mb-3">
                {project.description}
              </p>
              
              {/* Owner display */}
              <p className="text-xs text-slate-500 mb-2">
                Owner: <UserName userId={String(project.owner_id)} className="text-slate-700 font-medium" />
              </p>
              
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="truncate">{project.tasks?.length || 0} Tasks</span>
                <span className="truncate">{(() => {
                  const count = project.type === "personal" ? 1 : Math.max(1, project.members?.length || 0);
                  return `${count} ${count === 1 ? 'Member' : 'Members'}`;
                })()}</span>
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>

      {/* Pagination Controls - Only show if not loading all */}
      {projectLimit !== 0 && totalPages > 1 && (
        <div className="p-3 border-t border-slate-200 flex items-center justify-between flex-shrink-0">
          <button
            onClick={() => onPageChange?.(currentPage - 1)}
            disabled={currentPage <= 1}
            className="px-3 py-1 text-sm border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            ← Prev
          </button>
          <span className="text-sm text-slate-600">
            {currentPage} of {totalPages}
          </span>
          <button
            onClick={() => onPageChange?.(currentPage + 1)}
            disabled={currentPage >= totalPages}
            className="px-3 py-1 text-sm border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
};

export default React.memo(ProjectSidebar);
