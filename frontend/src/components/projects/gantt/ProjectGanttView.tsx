/**
 * Project Gantt View Component
 * 
 * Wraps the shadcn Gantt component to display project tasks in a timeline view.
 * Features:
 * - Displays tasks for current user only (filtered by ownerId or assigned_users)
 * - Shows priority levels (1-10) with color coding
 * - Displays recurring task indicators (↻)
 * - Timeline from task creation to due date
 */

import React from 'react';
import ReactDOM from 'react-dom';
import type { Task } from '@/types/project';
import { useAuth } from '@/hooks/useAuth';
import { useUserNames } from '@/hooks/useUserService';
import {
  GanttProvider,
  GanttTimeline,
  GanttHeader,
  GanttFeatureList,
  GanttFeatureRow,
  GanttToday,
  type GanttFeature,
} from '@/components/ui/shadcn-io/gantt';
import {
  tasksToGanttFeatures,
  getTaskDisplayName,
  getPriorityColor,
  getPriorityBgColor,
  getPriorityBorderColor,
  isRecurringTask,
} from './ganttUtils';
import { formatDateDMY } from '@/lib/utils';
import { getTaskStatusColor, formatTaskStatus } from '@/utils/projectUtils';

interface ProjectGanttViewProps {
  tasks?: Task[];
}

const ProjectGanttViewComponent: React.FC<ProjectGanttViewProps> = ({ 
  tasks
}) => {
  const { user } = useAuth();
  const currentUserId = user?.id ?? '';
  const [hoveredTask, setHoveredTask] = React.useState<Task | null>(null);
  const [hoverPosition, setHoverPosition] = React.useState({ x: 0, y: 0 });
  
  // Get all unique user IDs from tasks for fetching user names
  const allUserIds = React.useMemo(() => {
    if (!tasks || tasks.length === 0) return [];
    const ids = new Set<string>();
    tasks.forEach(task => {
      if (task.creatorId) ids.add(task.creatorId);
      if (task.ownerId) ids.add(task.ownerId);
      if (task.assigned_users) {
        task.assigned_users.forEach(id => ids.add(id));
      }
    });
    return Array.from(ids);
  }, [tasks]);

  // Fetch user names for all users in tasks
  const { userNames, loading: loadingUserNames } = useUserNames(allUserIds);
  
  // Throttle hover updates to reduce re-renders
  const hoverTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  const lastUpdateRef = React.useRef<number>(0);

  const handleMouseMove = React.useCallback((e: React.MouseEvent) => {
    const now = Date.now();
    // Throttle to max 60fps (16ms between updates)
    if (now - lastUpdateRef.current < 16) return;
    
    lastUpdateRef.current = now;
    setHoverPosition({ 
      x: e.clientX + 15,
      y: e.clientY + 15
    });
  }, []);

  const handleMouseEnter = React.useCallback((task: Task) => {
    // Debounce hover activation slightly to prevent accidental triggers
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    hoverTimeoutRef.current = setTimeout(() => {
      setHoveredTask(task);
    }, 100);
  }, []);

  const handleMouseLeave = React.useCallback(() => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setHoveredTask(null);
  }, []);

  // Cleanup timeout on unmount
  React.useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    };
  }, []);

  /**
   * 🔍 TASK FILTERING LOGIC
   * 
   * Convert tasks to GanttFeatures, applying user filter.
   * Only tasks where current user is creator, owner, OR in assigned_users array will be shown.
   * This matches the backend filtering logic for staff users.
   */
  const ganttFeatures = React.useMemo(() => {
    if (!tasks || tasks.length === 0) return [];
    return tasksToGanttFeatures(tasks, currentUserId);
  }, [tasks, currentUserId]);

  // Get filtered user tasks for rendering
  const userTasks = React.useMemo(() => {
    if (!tasks || tasks.length === 0) return [];
    
    // 🔍 Filter for current user (creator, owner, or assigned)
    return tasks.filter(task => 
      task.creatorId === currentUserId ||
      task.ownerId === currentUserId || 
      task.assigned_users?.includes(currentUserId)
    );
  }, [tasks, currentUserId]);

  // Empty state - no tasks for current user
  if (!tasks || tasks.length === 0 || ganttFeatures.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 bg-white rounded-lg border border-slate-200">
        <div className="text-center">
          <div className="text-slate-400 text-4xl mb-2">📅</div>
          <h3 className="font-medium text-slate-900 mb-1">No tasks to display</h3>
          <p className="text-sm text-slate-600">
            {tasks && tasks.length > 0 
              ? "You don't have any tasks assigned in this project yet."
              : "This project doesn't have any tasks yet."}
          </p>
        </div>
      </div>
    );
  }

  // Helper to render task with priority badge for timeline bars
  const renderTaskWithPriority = (task: Task) => {
    const priority = typeof task.priority === 'string' 
      ? parseInt(task.priority, 10) 
      : task.priority;
    const displayName = getTaskDisplayName(task);

    return (
      <div 
        className="group flex items-center gap-1.5 min-w-0 w-full h-full px-2 cursor-default relative"
        style={{ 
          willChange: hoveredTask?.taskId === task.taskId ? 'auto' : 'contents',
          contain: 'layout style paint'
        }}
        onMouseEnter={() => handleMouseEnter(task)}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Priority badge - matches card view styling */}
        <span
          className="inline-flex items-center justify-center w-[24px] h-[24px] rounded-full border text-xs font-bold shrink-0"
          style={{
            backgroundColor: getPriorityBgColor(task.priority),
            borderColor: getPriorityBorderColor(task.priority),
            color: getPriorityColor(task.priority),
          }}
        >
          {priority}
        </span>
        
        {/* Task name - compact text */}
        <span 
          className="flex-1 truncate text-xs font-medium"
          style={{ minWidth: 0 }}
        >
          {displayName}
        </span>
      </div>
    );
  };

  return (
    <>
      <div className="relative w-full h-[600px] border border-slate-200 rounded-lg overflow-hidden bg-white">
        <GanttProvider
          range="daily"
          zoom={150}
        >
          {/* Timeline view - no sidebar, full width */}
          <GanttTimeline>
            <GanttHeader />
            <GanttFeatureList>
              {/* Render all tasks in rows */}
              <GanttFeatureRow features={ganttFeatures}>
                {(feature: GanttFeature) => {
                  const task = userTasks.find(t => t.taskId === feature.id);
                  return task ? renderTaskWithPriority(task) : <span className="text-sm">{feature.name}</span>;
                }}
              </GanttFeatureRow>
            </GanttFeatureList>

            {/* Today marker */}
            <GanttToday />
          </GanttTimeline>
        </GanttProvider>
      </div>
      
      {/* Hover Card Modal - Use React Portal to render at document body level */}
      {hoveredTask && ReactDOM.createPortal(
        <div
          className="fixed bg-white rounded-lg shadow-2xl p-4 min-w-[320px] max-w-[420px]"
          style={{
            left: `${hoverPosition.x}px`,
            top: `${hoverPosition.y}px`,
            zIndex: 999999,
            pointerEvents: 'none',
            border: '2px solid #e5e7eb',
            boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.3), 0 8px 10px -6px rgb(0 0 0 / 0.3)',
          }}
        >
          {/* Task Title */}
          <div className="mb-3 pb-2 border-b border-gray-200">
            <h3 className="font-semibold text-base text-gray-900 break-words">
              {getTaskDisplayName(hoveredTask)}
            </h3>
          </div>

          {/* Status and Priority Row */}
          <div className="flex items-center gap-3 mb-3">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600 font-medium">Status:</span>
              <span className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${getTaskStatusColor(hoveredTask.status)}`}>
                {formatTaskStatus(hoveredTask.status)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600 font-medium">Priority:</span>
              <span
                className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border"
                style={{
                  backgroundColor: getPriorityBgColor(hoveredTask.priority),
                  borderColor: getPriorityBorderColor(hoveredTask.priority),
                  color: getPriorityColor(hoveredTask.priority),
                }}
              >
                {hoveredTask.priority}/10
              </span>
            </div>
          </div>

          {/* Task Owner */}
          {hoveredTask.ownerId && (
            <div className="mb-2">
              <span className="text-sm text-gray-600 font-medium">Owner:</span>{' '}
              <span className="text-sm text-gray-900 font-medium">
                {loadingUserNames ? 'Loading...' : (userNames.get(hoveredTask.ownerId) || hoveredTask.ownerId)}
              </span>
            </div>
          )}

          {/* Assigned Users */}
          {hoveredTask.assigned_users && hoveredTask.assigned_users.length > 0 && (
            <div className="mb-2">
              <span className="text-sm text-gray-600 font-medium">Assigned to:</span>{' '}
              <span className="text-sm text-gray-900 font-medium">
                {loadingUserNames ? (
                  'Loading...'
                ) : hoveredTask.assigned_users.length === 1 ? (
                  userNames.get(hoveredTask.assigned_users[0]) || hoveredTask.assigned_users[0]
                ) : hoveredTask.assigned_users.length <= 3 ? (
                  hoveredTask.assigned_users
                    .map(id => userNames.get(id) || id)
                    .join(', ')
                ) : (
                  `${hoveredTask.assigned_users
                    .slice(0, 2)
                    .map(id => userNames.get(id) || id)
                    .join(', ')} + ${hoveredTask.assigned_users.length - 2} more`
                )}
              </span>
            </div>
          )}

          {/* Due Date */}
          <div className="mb-2">
            <span className="text-sm text-gray-600 font-medium">Due:</span>{' '}
            <span className="text-sm text-gray-900">
              {hoveredTask.due_date ? formatDateDMY(hoveredTask.due_date) : 'No due date'}
            </span>
          </div>

          {/* Created Date */}
          <div className="mb-2">
            <span className="text-sm text-gray-600 font-medium">Created:</span>{' '}
            <span className="text-sm text-gray-900">
              {formatDateDMY(hoveredTask.datetime_created || hoveredTask.created_date)}
            </span>
          </div>

          {/* Tags */}
          {hoveredTask.tags && (
            <div className="mb-2">
              <span className="text-sm text-gray-600 font-medium">Tags:</span>{' '}
              <span className="text-sm text-blue-600">{hoveredTask.tags}</span>
            </div>
          )}

          {/* Recurring Info */}
          {isRecurringTask(hoveredTask) && (
            <div className="mb-2">
              <span className="text-sm text-gray-600 font-medium">Recurrence:</span>{' '}
              <span className="text-sm text-blue-600 font-medium">
                ↻ Every {hoveredTask.recurrence_interval_days} days
              </span>
            </div>
          )}

          {/* Description */}
          {hoveredTask.description && (
            <div className="mt-3 pt-2 border-t border-gray-200">
              <p className="text-sm text-gray-600 font-medium mb-1">Description:</p>
              <p className="text-sm text-gray-700 break-words whitespace-pre-wrap">
                {hoveredTask.description}
              </p>
            </div>
          )}
        </div>,
        document.body
      )}
    </>
  );
};

// Memoize to prevent re-renders when tasks haven't changed
export const ProjectGanttView = React.memo(ProjectGanttViewComponent);
