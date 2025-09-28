import React from 'react';
// import { ReadyState } from 'react-use-websocket'; // WebSocket removed for now
import type { Task } from '@/types/project';
import { getTaskStatusColor, formatTaskStatus, getTaskPriorityColor } from '@/utils/projectUtils';

interface TaskListProps {
  tasks?: Task[];
  onCreateTask: () => void;
  // readyState: ReadyState; // WebSocket removed for now
}

export const TaskList: React.FC<TaskListProps> = ({ tasks, onCreateTask }) => {
  // Debug logging
  console.log('TaskList render:', { taskCount: tasks?.length || 0, tasks: tasks?.slice(0, 2) });
  
  if (!tasks || tasks.length === 0) {
    return (
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <h2 className="text-lg font-semibold text-slate-900">Tasks</h2>
          <button 
            onClick={onCreateTask}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm w-fit"
            // disabled={readyState !== ReadyState.OPEN} // WebSocket removed for now
          >
            <span className="mr-1">+</span>
            Add Task
            {/* {readyState !== ReadyState.OPEN && "(WebSocket Disconnected)"} */}
          </button>
        </div>

        <div className="bg-white p-6 md:p-8 rounded-lg border border-slate-200 text-center">
          <div className="text-slate-400 mb-2 text-3xl md:text-4xl">📋</div>
          <h3 className="font-medium text-slate-900 mb-1">No tasks yet</h3>
          <p className="text-sm text-slate-600 mb-4">Start by adding your first task to this project</p>
          <button 
            onClick={onCreateTask}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm"
            // disabled={readyState !== ReadyState.OPEN} // WebSocket removed for now
          >
            <span className="mr-1">+</span>
            Add First Task
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <h2 className="text-lg font-semibold text-slate-900">Tasks</h2>
        <button 
          onClick={onCreateTask}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm w-fit"
          // disabled={readyState !== ReadyState.OPEN} // WebSocket removed for now
        >
          <span className="mr-1">+</span>
          Add Task
          {/* {readyState !== ReadyState.OPEN && "(WebSocket Disconnected)"} */}
        </button>
      </div>

      <div className="space-y-3 pb-6">
        {tasks.map((task) => (
          <div key={task.taskId} className="bg-white p-4 rounded-lg border border-slate-200 hover:shadow-md transition-shadow">
            <div className="flex flex-col">
              <div className="flex-1">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 mb-3">
                  <h3 className="font-medium text-slate-900 flex-1">{task.title}</h3>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getTaskStatusColor(task.status)}`}>
                      {formatTaskStatus(task.status)}
                    </span>
                    <span className={`px-2 py-1 rounded border text-xs font-medium ${getTaskPriorityColor(task.priority)}`}>
                      {task.priority}
                    </span>
                  </div>
                </div>
                <p className="text-sm text-slate-600 mb-3">{task.description}</p>
                <div className="flex flex-col sm:flex-row gap-1 sm:gap-4 text-xs text-slate-500">
                  {task.assigned_users && task.assigned_users.length > 0 && (
                    <span className="truncate">
                      Assigned to: <span className="font-medium">
                        {task.assigned_users.length === 1 
                          ? task.assigned_users[0] 
                          : `${task.assigned_users.length} users`}
                      </span>
                    </span>
                  )}
                  {task.due_date && (
                    <span>Due: {task.due_date}</span>
                  )}
                  <span>Created: {new Date(task.created_date).toLocaleDateString()}</span>
                  {task.tags && (
                    <span className="text-blue-600">Tags: {task.tags}</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
