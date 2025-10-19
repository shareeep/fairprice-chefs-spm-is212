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