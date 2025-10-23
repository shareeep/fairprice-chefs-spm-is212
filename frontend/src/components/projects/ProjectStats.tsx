import React from 'react';
import type { Project } from '@/types/project';

interface ProjectStatsProps {
  project: Project;
}

const ProjectStats: React.FC<ProjectStatsProps> = ({ project }) => {
  const totalTasks = project.tasks?.length || 0;
  const completedTasks = project.tasks?.filter(t => t.status === "done").length || 0;
  const inProgressTasks = project.tasks?.filter(t => t.status === "in_progress").length || 0;
  // Member count: personal projects show 1, regular projects show members count or 1 if empty (owner)
  const isPersonal = project.type === "personal";
  const memberCount = isPersonal ? 1 : Math.max(1, project.members?.length || 0);

  return (
    <div className={`grid ${isPersonal ? 'grid-cols-2 md:grid-cols-3' : 'grid-cols-2 md:grid-cols-4'} gap-3 md:gap-4 mb-6`}>
      <div className="bg-white p-3 md:p-4 rounded-lg border border-slate-200 min-w-0">
        <div className="text-lg md:text-2xl font-bold text-slate-900 truncate">
          {totalTasks}
        </div>
        <div className="text-xs md:text-sm text-slate-600 truncate">Total Tasks</div>
      </div>
      <div className="bg-white p-3 md:p-4 rounded-lg border border-slate-200 min-w-0">
        <div className="text-lg md:text-2xl font-bold text-green-600 truncate">
          {completedTasks}
        </div>
        <div className="text-xs md:text-sm text-slate-600 truncate">Complete</div>
      </div>
      <div className="bg-white p-3 md:p-4 rounded-lg border border-slate-200 min-w-0">
        <div className="text-lg md:text-2xl font-bold text-blue-600 truncate">
          {inProgressTasks}
        </div>
        <div className="text-xs md:text-sm text-slate-600 truncate">In Progress</div>
      </div>
      {!isPersonal && (
        <div className="bg-white p-3 md:p-4 rounded-lg border border-slate-200 min-w-0">
          <div className="text-lg md:text-2xl font-bold text-slate-900 truncate">
            {memberCount}
          </div>
          <div className="text-xs md:text-sm text-slate-600 truncate">{memberCount === 1 ? 'Team Member' : 'Team Members'}</div>
        </div>
      )}
    </div>
  );
};

export default React.memo(ProjectStats);
