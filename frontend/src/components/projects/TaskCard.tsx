import React from 'react';
import type { Task } from '@/types/project';
import { getTaskStatusColor, formatTaskStatus, getTaskPriorityColor } from '@/utils/projectUtils';
import { AssignedUsers } from './AssignedUsers';
import { formatDateDMY } from '@/lib/utils';

interface TaskCardProps {
  task: Task;
  ownerName?: string;
}

const TaskCardComponent: React.FC<TaskCardProps> = ({ task, ownerName }) => {
  return (
    <div className="bg-white p-4 rounded-lg border border-slate-200 hover:shadow-md transition-shadow">
      <div className="flex flex-col">
        {/* Header with title, status, and priority */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <h3 className="font-medium text-slate-900 flex-1 min-w-0">{task.title}</h3>
          <div className="flex items-center gap-2 shrink-0">
            <span className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${getTaskStatusColor(task.status)}`}>
              {formatTaskStatus(task.status)}
            </span>
            <span
              className={`inline-flex items-center justify-center w-9 h-6 rounded-full border text-xs font-medium ${getTaskPriorityColor(task.priority)}`}
              title="Task Priority"
            >
              {String(task.priority)}
            </span>
          </div>
        </div>
        
        {/* Description */}
        <p className="text-sm text-slate-600 mb-3">{task.description}</p>
        
        {/* Footer metadata */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
          {task.assigned_users && task.assigned_users.length > 0 ? (
            <AssignedUsers userIds={task.assigned_users} />
          ) : (
            <span className="truncate">
              Owner: <span className="font-medium text-slate-700">{ownerName || task.ownerId}</span>
            </span>
          )}
          {task.due_date && (
            <span className="whitespace-nowrap">Due: {formatDateDMY(task.due_date)}</span>
          )}
          <span className="whitespace-nowrap">Created: {formatDateDMY((task.datetime_created as string) || (task.created_date as string))}</span>
          {task.tags && (
            <span className="text-blue-600">Tags: {task.tags}</span>
          )}
        </div>
      </div>
    </div>
  );
};

// Memoize to prevent re-renders when props haven't changed
export const TaskCard = React.memo(TaskCardComponent);
