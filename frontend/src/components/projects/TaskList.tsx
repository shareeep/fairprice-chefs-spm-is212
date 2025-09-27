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
  if (!tasks || tasks.length === 0) {
    return (
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-900">Tasks</h2>
          <button 
            onClick={onCreateTask}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm"
            // disabled={readyState !== ReadyState.OPEN} // WebSocket removed for now
          >
            <span className="mr-1">+</span>
            Add Task
            {/* {readyState !== ReadyState.OPEN && "(WebSocket Disconnected)"} */}
          </button>
        </div>

        <div className="bg-white p-8 rounded-lg border border-slate-200 text-center">
          <div className="text-slate-400 mb-2">📋</div>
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
    <div className="mb-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-slate-900">Tasks</h2>
        <button 
          onClick={onCreateTask}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm"
          // disabled={readyState !== ReadyState.OPEN} // WebSocket removed for now
        >
          <span className="mr-1">+</span>
          Add Task
          {/* {readyState !== ReadyState.OPEN && "(WebSocket Disconnected)"} */}
        </button>
      </div>

      <div className="space-y-3">
        {tasks.map((task) => (
          <div key={task.task_id} className="bg-white p-4 rounded-lg border border-slate-200 hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <h3 className="font-medium text-slate-900">{task.title}</h3>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getTaskStatusColor(task.status)}`}>
                    {formatTaskStatus(task.status)}
                  </span>
                  <span className={`px-2 py-1 rounded border text-xs font-medium ${getTaskPriorityColor(task.priority)}`}>
                    {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
                  </span>
                </div>
                <p className="text-sm text-slate-600 mb-2">{task.description}</p>
                <div className="flex items-center gap-4 text-xs text-slate-500">
                  {task.assignee && (
                    <span>Assigned to: <span className="font-medium">{task.assignee}</span></span>
                  )}
                  {task.due_date && (
                    <span>Due: {new Date(task.due_date).toLocaleDateString()}</span>
                  )}
                  <span>Created: {new Date(task.created_date).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
