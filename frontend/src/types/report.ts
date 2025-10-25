// Report types for the User Task PDF export feature

import type { Task } from "@/types/project";

/**
 * Minimal Subtask representation used for metrics
 */
export interface Subtask {
  subtaskId: string;
  status: "to_do" | "in_progress" | "done" | "blocked" | string;
  parentTaskId: string;
  title?: string;
  due_date?: string; // DD-MM-YYYY
  priority?: number | string;
  assigned_users?: string[];
  datetime_created?: string; // ISO
}

/**
 * Computed metrics for the report
 */
export interface ReportMetrics {
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  overduePercentage: number;
  totalSubtasks: number;
  completedSubtasks: number;
  subtaskCompletionRate: number | null; // null when no subtasks
  regularTasksCount: number;
  recurringTasksCount: number;
}

/**
 * Combined data prepared for display/export
 */
export interface ReportData {
  userId: string;
  userName?: string;
  userRole?: string;
  projectId?: string;
  projectName?: string;
  dateRange?: {
    start?: string; // ISO or DD-MM-YYYY input normalized upstream
    end?: string;   // ISO or DD-MM-YYYY input normalized upstream
  };
  generatedAt: string; // ISO string when the report was generated
  tasks: Task[];
  metrics: ReportMetrics;
  totals?: {
    regularTasksCount: number;
    recurringTasksCount: number;
  };
}

/**
 * Raw API response shape from backend/export-report-user service
 * GET /get_user_report/:user_id
 */
export interface UserReportResponse {
  user_id: string;
  tasks: Task[];
  subtasks: Record<string, Subtask[]>; // key is taskId
  count: number;
}

/**
 * Helper alias for typed subtasks map
 */
export type SubtasksMap = Map<string, Subtask[]>;

// Project-level report types (server-calculated metrics)
export interface ProjectMetrics {
  total_tasks: number;
  completed_tasks: number;
  overdue_tasks: number;
  overdue_percentage: number;
  total_subtasks: number;
  completed_subtasks: number;
  subtask_completion_rate: number | null;
  regular_tasks_count: number;
  recurring_tasks_count: number;
  // When timesheet backend is added, this becomes the sum of members' reported hours.
  // Until then, backend may return null; the UI will display "Invalid data".
  time_taken_hours?: number | null;
}

// API response for project report
export interface ProjectReportResponse {
  project_id: string;
  project_name: string;
  staff_count: number;
  staff_ids: string[];
  tasks: Task[];
  subtasks: Record<string, Subtask[]>;
  metrics: ProjectMetrics;
}

export interface UserHoursContribution {
  user_id: string;
  hours: number;
}

export interface ProjectHoursReport {
  project_id: string;
  project_name: string;
  total_hours: number;
  user_contributions: UserHoursContribution[];
}

export interface DepartmentHoursReport {
  department: string;
  total_hours: number;
  project_breakdown: Array<{
    project_id: string;
    project_name: string;
    hours: number;
  }>;
  user_contributions: UserHoursContribution[];
}

// Report mode toggle
export type ReportMode = 'user' | 'project';

export interface TeamReportMeta {
  team: string;
  teamSlug: string;
  periodType: 'weekly' | 'monthly';
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
  collection: string;
}

export interface TeamReportUserRef {
  userId: string;
  displayName: string;
}

export interface TeamReportTaskSummary {
  taskId?: string;
  title?: string;
  status?: string;
  priority?: number | string;
  dueDate?: string;
  ownerId?: string | null;
  ownerName?: string | null;
  creatorId?: string | null;
  creatorName?: string | null;
  assignedUsers?: TeamReportUserRef[];
}

export interface TeamReportProject {
  projectId: string;
  projectName: string;
  tasks: TeamReportTaskSummary[];
}

export interface TeamReportMetrics {
  totalTasks: number;
  completedTasks: number;
  completionRate: number;
  averageCompletedPriority: number | null;
}

export interface TeamReportPeriod {
  periodType: 'weekly' | 'monthly';
  startDate: string;
  endDate: string;
  generatedOn: string;
}

export interface TeamReportSnapshot {
  team: string;
  teamSlug: string;
  periodType: 'weekly' | 'monthly';
  period: TeamReportPeriod;
  metrics: TeamReportMetrics;
  projects: TeamReportProject[];
}