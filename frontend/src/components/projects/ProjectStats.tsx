import React from 'react';
import type { Project } from '@/types/project';

interface ProjectStatsProps {
  project: Project;
}

export const ProjectStats: React.FC<ProjectStatsProps> = ({ project }) => {
  const totalTasks = project.tasks?.length || 0;
  const completedTasks = project.tasks?.filter(t => t.status === "done").length || 0;
  const inProgressTasks = project.tasks?.filter(t => t.status === "in_progress").length || 0;
  const memberCount = project.members.length;

  return (
    <div className="grid grid-cols-4 gap-4 mb-6">
      <div className="bg-white p-4 rounded-lg border border-slate-200">
        <div className="text-2xl font-bold text-slate-900">
          {totalTasks}
        </div>
        <div className="text-sm text-slate-600">Total Tasks</div>
      </div>
      <div className="bg-white p-4 rounded-lg border border-slate-200">
        <div className="text-2xl font-bold text-green-600">
          {completedTasks}
        </div>
        <div className="text-sm text-slate-600">Completed</div>
      </div>
      <div className="bg-white p-4 rounded-lg border border-slate-200">
        <div className="text-2xl font-bold text-blue-600">
          {inProgressTasks}
        </div>
        <div className="text-sm text-slate-600">In Progress</div>
      </div>
      <div className="bg-white p-4 rounded-lg border border-slate-200">
        <div className="text-2xl font-bold text-slate-900">
          {memberCount}
        </div>
        <div className="text-sm text-slate-600">Team Members</div>
      </div>
    </div>
  );
};
