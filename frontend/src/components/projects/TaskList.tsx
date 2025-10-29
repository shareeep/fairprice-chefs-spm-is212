import React, { Suspense, lazy, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Task } from '@/types/project';
import { TaskCard } from './TaskCard';
import { useUserNames } from '@/hooks/useUserService';
import { 
  Tabs, 
  TabsList, 
  TabsTrigger, 
  TabsContents, 
  TabsContent 
} from '@/components/ui/shadcn-io/tabs';

// Lazy load heavy components for better performance
const ProjectGanttView = lazy(() => import('./gantt/ProjectGanttView').then(m => ({ default: m.ProjectGanttView })));
const TeamWorkloadCalendarContainer = lazy(() => import('./calendar/TeamWorkloadCalendarContainer').then(m => ({ default: m.TeamWorkloadCalendarContainer })));

interface TaskListProps {
  tasks?: Task[];
  isLoading?: boolean;
  onCreateTask?: () => void; // Made optional since we're not using it
  projectId?: string; // For workload calendar
}

const TaskList: React.FC<TaskListProps> = ({ tasks, isLoading = false, projectId }) => {
  const navigate = useNavigate();
  
  // Simplified state: Only track active tab for skeleton display
  const [activeTab, setActiveTab] = React.useState<'cards' | 'timeline' | 'calendar'>('cards');
  const [showSkeleton, setShowSkeleton] = React.useState(false);

  // Batch fetch all owner names at once
  const ownerIds = useMemo(() => {
    if (!tasks) return [];
    return Array.from(new Set(
      tasks
        .filter(task => !task.assigned_users || task.assigned_users.length === 0)
        .map(task => task.ownerId)
    ));
  }, [tasks]);

  const { userNames: ownerNames } = useUserNames(ownerIds);

  // Batch fetch creator names for tasks where creator != owner
  const creatorIds = useMemo(() => {
    if (!tasks) return [];
    return Array.from(new Set(
      tasks
        .filter(task => task.creatorId && task.ownerId && task.creatorId !== task.ownerId)
        .map(task => task.creatorId)
    ));
  }, [tasks]);

  const { userNames: creatorNames } = useUserNames(creatorIds);

  // Memoized card list - only recreates when tasks, ownerNames, or creatorNames change
  const cardList = useMemo(() => {
    if (!tasks || tasks.length === 0) return null;
    
    return (
      <div className="space-y-3 pb-6">
        {tasks.map((task) => (
          <TaskCard 
            key={task.taskId} 
            task={task}
            ownerName={ownerNames.get(task.ownerId)}
            creatorName={creatorNames.get(task.creatorId)}
          />
        ))}
      </div>
    );
  }, [tasks, ownerNames, creatorNames]);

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

  return (
    <div>
      {/* Tabs for switching between Card View, Timeline View, and Team Schedule */}
      <Tabs 
        value={activeTab}
        onValueChange={(value) => {
          setActiveTab(value as 'cards' | 'timeline' | 'calendar');
          setShowSkeleton(true);
          // Brief skeleton display for visual feedback - 150ms
          setTimeout(() => setShowSkeleton(false), 150);
        }}
        className="w-full"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <TabsList className="w-full sm:w-auto overflow-x-auto">
            <TabsTrigger value={'cards' as const} className="flex-1 sm:flex-initial min-w-fit" title="Card View">
              <span className="flex items-center gap-1 sm:gap-2">
                <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <rect x="3" y="3" width="7" height="7" rx="1" strokeWidth="2"/>
                  <rect x="14" y="3" width="7" height="7" rx="1" strokeWidth="2"/>
                  <rect x="3" y="14" width="7" height="7" rx="1" strokeWidth="2"/>
                  <rect x="14" y="14" width="7" height="7" rx="1" strokeWidth="2"/>
                </svg>
                <span className="hidden min-[450px]:inline">Card View</span>
              </span>
            </TabsTrigger>
            <TabsTrigger value={'timeline' as const} className="flex-1 sm:flex-initial min-w-fit" title="Timeline View">
              <span className="flex items-center gap-1 sm:gap-2">
                <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <rect x="3" y="4" width="18" height="4" rx="1" strokeWidth="2"/>
                  <rect x="3" y="10" width="12" height="4" rx="1" strokeWidth="2"/>
                  <rect x="3" y="16" width="15" height="4" rx="1" strokeWidth="2"/>
                </svg>
                <span className="hidden min-[450px]:inline">Timeline View</span>
              </span>
            </TabsTrigger>
            <TabsTrigger value={'calendar' as const} className="flex-1 sm:flex-initial min-w-fit" title="Team Schedule">
              <span className="flex items-center gap-1 sm:gap-2">
                <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <rect x="3" y="4" width="18" height="18" rx="2" strokeWidth="2"/>
                  <line x1="3" y1="9" x2="21" y2="9" strokeWidth="2"/>
                  <line x1="9" y1="4" x2="9" y2="9" strokeWidth="2"/>
                  <line x1="15" y1="4" x2="15" y2="9" strokeWidth="2"/>
                </svg>
                <span className="hidden min-[450px]:inline">Team Schedule</span>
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
            {showSkeleton && activeTab === 'cards' ? (
              <div className="space-y-3 pb-6">
                {/* Card view skeleton */}
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="bg-white p-4 rounded-lg border border-slate-200">
                    <div className="animate-pulse">
                      {/* Header with status and priority */}
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 mb-3">
                        <div className="h-5 bg-slate-200 rounded w-3/4 flex-1"></div>
                        <div className="flex items-center gap-2">
                          <div className="h-6 w-20 bg-slate-200 rounded-full"></div>
                          <div className="h-5 w-9 bg-slate-200 rounded-full"></div>
                        </div>
                      </div>
                      {/* Description */}
                      <div className="mb-3 space-y-2">
                        <div className="h-4 bg-slate-100 rounded w-full"></div>
                        <div className="h-4 bg-slate-100 rounded w-5/6"></div>
                      </div>
                      {/* Footer metadata */}
                      <div className="flex flex-col sm:flex-row gap-2 sm:gap-4">
                        <div className="h-3 bg-slate-100 rounded w-32"></div>
                        <div className="h-3 bg-slate-100 rounded w-24"></div>
                        <div className="h-3 bg-slate-100 rounded w-28"></div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              cardList
            )}
          </TabsContent>

          <TabsContent value={'timeline' as const}>
            {showSkeleton && activeTab === 'timeline' ? (
              <div className="w-full h-[600px] border border-slate-200 rounded-lg overflow-hidden bg-white p-4">
                {/* Timeline skeleton */}
                <div className="animate-pulse space-y-3">
                  {/* Header skeleton */}
                  <div className="flex gap-2 mb-4">
                    {[...Array(7)].map((_, i) => (
                      <div key={i} className="flex-1 h-12 bg-slate-200 rounded"></div>
                    ))}
                  </div>
                  {/* Task rows skeleton */}
                  {[...Array(6)].map((_, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <div className="w-full h-12 bg-slate-100 rounded"></div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <Suspense 
                fallback={
                  <div className="w-full h-[600px] border border-slate-200 rounded-lg overflow-hidden bg-white p-4">
                    {/* Timeline skeleton */}
                    <div className="animate-pulse space-y-3">
                      {/* Header skeleton */}
                      <div className="flex gap-2 mb-4">
                        {[...Array(7)].map((_, i) => (
                          <div key={i} className="flex-1 h-12 bg-slate-200 rounded"></div>
                        ))}
                      </div>
                      {/* Task rows skeleton */}
                      {[...Array(6)].map((_, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <div className="w-full h-12 bg-slate-100 rounded"></div>
                        </div>
                      ))}
                    </div>
                  </div>
                }>
                <ProjectGanttView tasks={tasks} />
              </Suspense>
            )}
          </TabsContent>

          <TabsContent value={'calendar' as const}>
            {projectId ? (
              showSkeleton && activeTab === 'calendar' ? (
                <div className="w-full min-h-[800px] bg-white rounded-lg border border-slate-200 p-6">
                  {/* Calendar skeleton */}
                  <div className="animate-pulse space-y-6">
                    {/* Team Members section */}
                    <div className="pb-4 border-b border-slate-200">
                      <div className="h-6 w-32 bg-slate-200 rounded mb-3"></div>
                      <div className="flex gap-4 flex-wrap">
                        {[...Array(4)].map((_, i) => (
                          <div key={i} className="flex items-center gap-2">
                            <div className="h-3 w-3 rounded-full bg-slate-300"></div>
                            <div className="h-4 w-24 bg-slate-200 rounded"></div>
                          </div>
                        ))}
                      </div>
                    </div>
                    
                    {/* Calendar header */}
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex gap-3">
                        <div className="h-10 w-32 bg-slate-200 rounded"></div>
                        <div className="h-10 w-24 bg-slate-200 rounded"></div>
                      </div>
                      <div className="flex gap-2">
                        <div className="h-10 w-10 bg-slate-200 rounded"></div>
                        <div className="h-10 w-10 bg-slate-200 rounded"></div>
                      </div>
                    </div>
                    
                    {/* Day headers */}
                    <div className="grid grid-cols-7 gap-px bg-slate-200 border border-slate-200">
                      {[...Array(7)].map((_, i) => (
                        <div key={i} className="h-10 bg-slate-100"></div>
                      ))}
                    </div>
                    
                    {/* Calendar grid - 5 weeks */}
                    <div className="grid grid-cols-7 gap-px bg-slate-200 border border-slate-200">
                      {[...Array(35)].map((_, i) => (
                        <div key={i} className="h-28 bg-white p-2">
                          <div className="h-4 w-6 bg-slate-100 rounded mb-2"></div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <Suspense 
                  fallback={
                    <div className="w-full min-h-[800px] bg-white rounded-lg border border-slate-200 p-6">
                      {/* Calendar skeleton */}
                      <div className="animate-pulse space-y-6">
                        {/* Team Members section */}
                        <div className="pb-4 border-b border-slate-200">
                          <div className="h-6 w-32 bg-slate-200 rounded mb-3"></div>
                          <div className="flex gap-4 flex-wrap">
                            {[...Array(4)].map((_, i) => (
                              <div key={i} className="flex items-center gap-2">
                                <div className="h-3 w-3 rounded-full bg-slate-300"></div>
                                <div className="h-4 w-24 bg-slate-200 rounded"></div>
                              </div>
                            ))}
                          </div>
                        </div>
                        
                        {/* Calendar header */}
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex gap-3">
                            <div className="h-10 w-32 bg-slate-200 rounded"></div>
                            <div className="h-10 w-24 bg-slate-200 rounded"></div>
                          </div>
                          <div className="flex gap-2">
                            <div className="h-10 w-10 bg-slate-200 rounded"></div>
                            <div className="h-10 w-10 bg-slate-200 rounded"></div>
                          </div>
                        </div>
                        
                        {/* Day headers */}
                        <div className="grid grid-cols-7 gap-px bg-slate-200 border border-slate-200">
                          {[...Array(7)].map((_, i) => (
                            <div key={i} className="h-10 bg-slate-100"></div>
                          ))}
                        </div>
                        
                        {/* Calendar grid - 5 weeks */}
                        <div className="grid grid-cols-7 gap-px bg-slate-200 border border-slate-200">
                          {[...Array(35)].map((_, i) => (
                            <div key={i} className="h-28 bg-white p-2">
                              <div className="h-4 w-6 bg-slate-100 rounded mb-2"></div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  }>
                  <TeamWorkloadCalendarContainer projectId={projectId} />
                </Suspense>
              )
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

export default TaskList;
