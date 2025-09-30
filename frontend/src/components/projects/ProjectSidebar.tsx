import React from 'react';
import type { Project } from '@/types/project';
import { getStatusColor, formatStatus, getMemberCount } from '@/utils/projectUtils';
import { ScrollArea } from '@/components/ui/scroll-area';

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
}

export const ProjectSidebar: React.FC<ProjectSidebarProps> = ({
  projects,
  selectedProject,
  onProjectSelect,
  onNewProject,
  canCreate = true,
  createDisabledReason,
  projectLimit = 20,
  onChangeProjectLimit,
  totalProjects = 0,
}) => {
  return (
    <div className="w-full md:w-80 bg-white border-r border-slate-200 flex flex-col h-[70vh] md:h-full">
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
        <p className="text-sm text-slate-600">Select a project to view details</p>

        {/* Simple control to choose how many projects to load */}
        <div className="mt-2 flex items-center gap-2">
          <label className="text-xs text-slate-600">Show</label>
          <select
            value={projectLimit}
            onChange={(e) => onChangeProjectLimit?.(parseInt(e.target.value, 10))}
            className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={40}>40</option>
            <option value={60}>60</option>
            <option value={80}>80</option>
            <option value={100}>100</option>
            <option value={0}>All</option>
          </select>
          <span className="text-xs text-slate-500">
            projects • total {totalProjects}
          </span>
        </div>
        {projectLimit === 0 && (
          <div className="mt-1 text-xs text-amber-600">
            Loading all {totalProjects} projects may take longer.
          </div>
        )}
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
              
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="truncate">{project.tasks?.length || 0} tasks</span>
                <span className="truncate">{`${getMemberCount(project.members, project.owner_id)} ${getMemberCount(project.members, project.owner_id) === 1 ? 'member' : 'members'}`}</span>
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
};
