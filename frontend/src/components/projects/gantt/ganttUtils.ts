/**
 * Gantt Chart Utilities
 * 
 * Helper functions for converting Task data to Gantt chart format
 * and handling date parsing, filtering, and priority mapping.
 */

import type { Task } from '@/types/project';
import type { GanttFeature, GanttStatus } from '@/components/ui/shadcn-io/gantt';
import { parse, isValid, addDays } from 'date-fns';

/**
 * Parse DD-MM-YYYY date format to Date object
 */
export function parseDMYDate(dateStr: string | undefined): Date | null {
  if (!dateStr) return null;
  
  try {
    const parsed = parse(dateStr, 'dd-MM-yyyy', new Date());
    return isValid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Parse ISO datetime string to Date object
 */
export function parseISODate(dateStr: string | undefined): Date | null {
  if (!dateStr) return null;
  
  try {
    const parsed = new Date(dateStr);
    return isValid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Get task start date (creation date)
 * Tries datetime_created (ISO) first, then falls back to created_date
 */
export function getTaskStartDate(task: Task): Date {
  // Try datetime_created (ISO format) first
  if (task.datetime_created) {
    const date = parseISODate(task.datetime_created);
    if (date) return date;
  }
  
  // Fall back to created_date (DD-MM-YYYY format)
  if (task.created_date) {
    const date = parseDMYDate(task.created_date);
    if (date) return date;
  }
  
  // Default to today if no valid dates
  console.warn(`Task ${task.taskId} has no valid creation date, using today as fallback`);
  return new Date();
}

/**
 * Get task end date (due date)
 * Adds 2 days to due date for proper timeline display
 * Due date represents "end of day", and Gantt calculates bar width using differenceInDays
 * which gives the number of days spanned. Adding 2 ensures the bar extends through EOD on due date.
 */
export function getTaskEndDate(task: Task): Date {
  if (task.due_date) {
    const dueDate = parseDMYDate(task.due_date);
    if (dueDate) {
      // Add 2 days: +1 for EOD of due date, +1 more for differenceInDays calculation
      return addDays(dueDate, 2);
    }
  }
  
  // No due date - default to 7 days from start
  const startDate = getTaskStartDate(task);
  return addDays(startDate, 7);
}

/**
 * Priority color mapping (1-10 scale)
 * Matches card view colors: 8-10 red (high), 4-7 amber (medium), 1-3 emerald (low)
 * Returns both the main color and background color for consistent styling
 */
export function getPriorityColor(priority: number | string): string {
  const numPriority = typeof priority === 'string' ? parseInt(priority, 10) : priority;
  
  if (numPriority >= 8) {
    return '#b91c1c'; // Red 700 - High/Urgent (8-10)
  } else if (numPriority >= 4) {
    return '#b45309'; // Amber 700 - Medium (4-7)
  } else {
    return '#047857'; // Emerald 700 - Low (1-3)
  }
}

/**
 * Get priority background color (light version for badges)
 * Matches card view bg-red-50, bg-amber-50, bg-emerald-50
 */
export function getPriorityBgColor(priority: number | string): string {
  const numPriority = typeof priority === 'string' ? parseInt(priority, 10) : priority;
  
  if (numPriority >= 8) {
    return '#fef2f2'; // Red 50 - High/Urgent (8-10)
  } else if (numPriority >= 4) {
    return '#fffbeb'; // Amber 50 - Medium (4-7)
  } else {
    return '#ecfdf5'; // Emerald 50 - Low (1-3)
  }
}

/**
 * Get priority border color
 * Matches card view border-red-200, border-amber-200, border-emerald-200
 */
export function getPriorityBorderColor(priority: number | string): string {
  const numPriority = typeof priority === 'string' ? parseInt(priority, 10) : priority;
  
  if (numPriority >= 8) {
    return '#fecaca'; // Red 200 - High/Urgent (8-10)
  } else if (numPriority >= 4) {
    return '#fde68a'; // Amber 200 - Medium (4-7)
  } else {
    return '#a7f3d0'; // Emerald 200 - Low (1-3)
  }
}

/**
 * Get priority label for display
 */
export function getPriorityLabel(priority: number | string): string {
  const numPriority = typeof priority === 'string' ? parseInt(priority, 10) : priority;
  
  if (numPriority >= 8) {
    return 'High';
  } else if (numPriority >= 4) {
    return 'Medium';
  } else {
    return 'Low';
  }
}

/**
 * Create GanttStatus object from task priority
 */
export function createGanttStatus(task: Task): GanttStatus {
  const priority = task.priority;
  const numPriority = typeof priority === 'string' ? parseInt(priority, 10) : priority;
  
  return {
    id: `priority-${numPriority}`,
    name: `Priority ${numPriority}`,
    color: getPriorityColor(priority),
  };
}

/**
 * 🔍 TASK FILTERING LOGIC
 * 
 * Filter tasks to show only those assigned to the current user.
 * A task is included if:
 * 1. User is the task creator (creatorId matches currentUserId), OR
 * 2. User is the task owner/main assignee (ownerId matches currentUserId), OR
 * 3. User is in the assigned_users array
 * 
 * This matches the backend query logic in projects/routes/projects.py:
 * {"$or": [{"creatorId": user_id}, {"ownerId": user_id}, {"assigned_users": {"$in": [user_id]}}]}
 */
export function filterUserTasks(tasks: Task[], currentUserId: string): Task[] {
  return tasks.filter(task => {
    // Check if user is the creator
    const isCreator = task.creatorId === currentUserId;
    
    // Check if user is the owner (main assignee)
    const isOwner = task.ownerId === currentUserId;
    
    // Check if user is in assigned_users array
    const isAssigned = task.assigned_users?.includes(currentUserId) ?? false;
    
    // Include task if user is creator, owner, OR assigned
    return isCreator || isOwner || isAssigned;
  });
}

/**
 * Convert Task to GanttFeature format
 * This is the main adapter function that bridges our Task type with shadcn's Gantt component
 */
export function taskToGanttFeature(task: Task): GanttFeature {
  const startAt = getTaskStartDate(task);
  const endAt = getTaskEndDate(task);
  
  return {
    id: task.taskId,
    name: task.title,
    startAt: startAt,
    endAt: endAt, // Now always returns a Date, never null
    status: createGanttStatus(task),
    lane: undefined, // We don't use lanes for now, but could group by status later
  };
}

/**
 * Convert array of Tasks to GanttFeatures
 * 🔍 Includes filtering logic for current user
 */
export function tasksToGanttFeatures(
  tasks: Task[] | undefined, 
  currentUserId: string
): GanttFeature[] {
  if (!tasks || tasks.length === 0) return [];
  
  // 🔍 FILTER: Only include tasks where user is owner or assigned
  const userTasks = filterUserTasks(tasks, currentUserId);
  
  // Convert to GanttFeature format
  return userTasks.map(taskToGanttFeature);
}

/**
 * Sort tasks by priority (highest first) then by start date
 */
export function sortTasksByPriority(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const aPriority = typeof a.priority === 'string' ? parseInt(a.priority, 10) : a.priority;
    const bPriority = typeof b.priority === 'string' ? parseInt(b.priority, 10) : b.priority;
    
    // Sort by priority descending (highest first)
    if (aPriority !== bPriority) {
      return bPriority - aPriority;
    }
    
    // If same priority, sort by start date
    const aStart = getTaskStartDate(a);
    const bStart = getTaskStartDate(b);
    return aStart.getTime() - bStart.getTime();
  });
}

/**
 * Group tasks by priority level for organized display
 */
export function groupTasksByPriority(tasks: Task[]): Record<string, Task[]> {
  const groups: Record<string, Task[]> = {
    high: [],      // 8-10
    medium: [],    // 4-7
    low: [],       // 1-3
  };
  
  tasks.forEach(task => {
    const priority = typeof task.priority === 'string' 
      ? parseInt(task.priority, 10) 
      : task.priority;
    
    if (priority >= 8) {
      groups.high.push(task);
    } else if (priority >= 4) {
      groups.medium.push(task);
    } else {
      groups.low.push(task);
    }
  });
  
  return groups;
}

/**
 * Check if a task is recurring
 */
export function isRecurringTask(task: Task): boolean {
  return task.is_recurring === true && (task.recurrence_interval_days ?? 0) > 0;
}

/**
 * Get display name for task (includes recurring indicator)
 */
export function getTaskDisplayName(task: Task): string {
  const baseName = task.title;
  
  if (isRecurringTask(task)) {
    return `↻ ${baseName}`;
  }
  
  return baseName;
}
