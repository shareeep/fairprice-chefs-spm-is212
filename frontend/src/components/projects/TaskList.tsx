import React from 'react';
import { useNavigate } from 'react-router-dom';
import type { Task } from '@/types/project';
import { getTaskStatusColor, formatTaskStatus, getTaskPriorityColor } from '@/utils/projectUtils';
import { AssignedUsers } from './AssignedUsers';
import { formatDateDMY } from '@/lib/utils';
import { 
  Tabs, 
  TabsList, 
  TabsTrigger, 
  TabsContents, 
  TabsContent 
} from '@/components/ui/shadcn-io/tabs';
import { ProjectGanttView } from './gantt/ProjectGanttView';
import { TeamWorkloadCalendarContainer } from './calendar/TeamWorkloadCalendarContainer';

interface TaskListProps {
  tasks?: Task[];
  isLoading?: boolean;
  onCreateTask?: () => void; // Made optional since we're not using it
  projectId?: string; // For workload calendar
}

export const TaskList: React.FC<TaskListProps> = ({ tasks, isLoading = false, projectId }) => {
  const navigate = useNavigate();

  const handleGoToTaskboard = () => {
    navigate('/board');
  };

  // Show loading skeleton while tasks are being fetched
  if (isLoading) {
    return (
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          {/* View toggles skeleton */}
          <div className="h-10 bg-slate-200 rounded-md w-64 animate-pulse"></div>
          {/* Add Task button skeleton */}
          <div className="w-24 h-10 bg-slate-200 rounded-md animate-pulse"></div>
        </div>
        <div className="space-y-3 pb-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white p-4 rounded-lg border border-slate-200">
              <div className="animate-pulse">
                <div className="h-5 bg-slate-200 rounded w-3/4 mb-3"></div>
                <div className="h-4 bg-slate-200 rounded w-full mb-2"></div>
                <div className="h-4 bg-slate-200 rounded w-2/3"></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }
  
  if (!tasks || tasks.length === 0) {
    return (
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <h2 className="text-lg font-semibold text-slate-900">Tasks</h2>
        </div>

        <div className="bg-white p-6 md:p-8 rounded-lg border border-slate-200 text-center">
          <div className="text-slate-400 mb-2 text-3xl md:text-4xl">📋</div>
          <h3 className="font-medium text-slate-900 mb-1">No tasks yet</h3>
          <p className="text-sm text-slate-600 mb-4">Start by adding your first task to this project</p>
          <button 
            onClick={handleGoToTaskboard}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm"
            title="Head on over to the tasks page to create your first task for this project"
            // disabled={readyState !== ReadyState.OPEN} // WebSocket removed for now
          >
            <span className="mr-1">+</span>
            Add First Task
          </button>
        </div>
      </div>
    );
  }

  // Render card view (existing implementation)
  const renderCardView = () => (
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
                  <span
                    className={`inline-flex items-center justify-center w-9 h-5 rounded-full border text-[10px] font-medium ${getTaskPriorityColor(task.priority)}`}
                    title="Task Priority"
                  >
                    {String(task.priority)}
                  </span>
                </div>
              </div>
              <p className="text-sm text-slate-600 mb-3">{task.description}</p>
              <div className="flex flex-col sm:flex-row gap-1 sm:gap-4 text-xs text-slate-500">
                {task.assigned_users && task.assigned_users.length > 0 && (
                  <AssignedUsers userIds={task.assigned_users} />
                )}
                {task.due_date && (
                  <span>Due: {formatDateDMY(task.due_date)}</span>
                )}
                <span>Created: {formatDateDMY((task.datetime_created as string) || (task.created_date as string))}</span>
                {task.tags && (
                  <span className="text-blue-600">Tags: {task.tags}</span>
                )}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div>
      {/* Tabs for switching between Card View, Timeline View, and Workload Calendar */}
      <Tabs defaultValue={'cards' as const} className="w-full">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <TabsList>
            <TabsTrigger value={'cards' as const}>
              <span className="flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <rect x="3" y="3" width="7" height="7" rx="1" strokeWidth="2"/>
                  <rect x="14" y="3" width="7" height="7" rx="1" strokeWidth="2"/>
                  <rect x="3" y="14" width="7" height="7" rx="1" strokeWidth="2"/>
                  <rect x="14" y="14" width="7" height="7" rx="1" strokeWidth="2"/>
                </svg>
                Card View
              </span>
            </TabsTrigger>
            <TabsTrigger value={'timeline' as const}>
              <span className="flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <rect x="3" y="4" width="18" height="4" rx="1" strokeWidth="2"/>
                  <rect x="3" y="10" width="12" height="4" rx="1" strokeWidth="2"/>
                  <rect x="3" y="16" width="15" height="4" rx="1" strokeWidth="2"/>
                </svg>
                Timeline View
              </span>
            </TabsTrigger>
            <TabsTrigger value={'calendar' as const}>
              <span className="flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <rect x="3" y="4" width="18" height="18" rx="2" strokeWidth="2"/>
                  <line x1="3" y1="9" x2="21" y2="9" strokeWidth="2"/>
                  <line x1="9" y1="4" x2="9" y2="9" strokeWidth="2"/>
                  <line x1="15" y1="4" x2="15" y2="9" strokeWidth="2"/>
                </svg>
                Workload Calendar
              </span>
            </TabsTrigger>
          </TabsList>
          
          <button 
            onClick={handleGoToTaskboard}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm w-fit"
            title="Head on over to the tasks page to create your first task for this project">
            <span className="mr-1">+</span>
            Add Task 
          </button>
        </div>

        <TabsContents>
          <TabsContent value={'cards' as const}>
            {renderCardView()}
          </TabsContent>

          <TabsContent value={'timeline' as const}>
            <ProjectGanttView tasks={tasks} />
          </TabsContent>

          <TabsContent value={'calendar' as const}>
            {projectId ? (
              <TeamWorkloadCalendarContainer projectId={projectId} />
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-8 text-center">
                <p className="text-slate-600">Project ID is required to view workload calendar</p>
              </div>
            )}
          </TabsContent>
        </TabsContents>
      </Tabs>
    </div>
  );
};
