// Utilities for computing report metrics and formatting for the Reports page

import type { Task } from "@/types/project";
import type {
  ReportMetrics,
  Subtask,
  SubtasksMap,
  UserReportResponse,
  ProjectMetrics as ServerProjectMetrics,
} from "@/types/report";

/**
 * Parse a DD-MM-YYYY date string to a Date object.
 * Returns null if invalid or missing.
 */
export function parseDueDate(d?: string | null): Date | null {
  if (!d) return null;
  try {
    const [day, month, year] = d.split("-").map((n) => Number(n));
    if (!day || !month || !year) return null;
    return new Date(year, month - 1, day);
  } catch {
    return null;
  }
}

/**
 * Determine if a task is overdue based on:
 *  - due_date is before now
 *  - task.status is not "done"
 */
export function isTaskOverdue(task: Task, now: Date = new Date()): boolean {
  if (String(task.status) === "done") return false;
  const due = parseDueDate(task.due_date ?? null);
  if (!due) return false;
  return now > due;
}

/**
 * Round a number to 2 decimal places. If NaN, returns 0.
 */
export function round2(n: number): number {
  if (!isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

/**
 * Build a typed SubtasksMap from a plain record keyed by taskId.
 */
export function buildSubtasksMap(
  record: Record<string, Subtask[]>
): SubtasksMap {
  const m: SubtasksMap = new Map();
  Object.entries(record || {}).forEach(([taskId, list]) => {
    m.set(taskId, Array.isArray(list) ? list : []);
  });
  return m;
}

/**
 * Compute ReportMetrics from tasks and subtasks.
 * - completedTasks: tasks with status === "done"
 * - overdue: date_now > due_date AND status !== "done"
 * - subtask rate only computed when there is at least 1 subtask (otherwise null)
 * - counts both regular and recurring tasks
 */
export function calculateMetrics(
  tasks: Task[],
  subtasksMap: SubtasksMap
): ReportMetrics {
  const totalTasks = tasks.length;

  const completedTasks = tasks.reduce(
    (acc, t) => acc + (String(t.status) === "done" ? 1 : 0),
    0
  );

  const overdueTasks = tasks.reduce(
    (acc, t) => acc + (isTaskOverdue(t) ? 1 : 0),
    0
  );

  const overduePercentage =
    totalTasks > 0 ? round2((overdueTasks / totalTasks) * 100) : 0;

  const regularTasksCount = tasks.reduce(
    (acc, t) => acc + (!t.is_recurring ? 1 : 0),
    0
  );
  const recurringTasksCount = totalTasks - regularTasksCount;

  let totalSubtasks = 0;
  let completedSubtasks = 0;

  for (const t of tasks) {
    const subs = subtasksMap.get(t.taskId) || [];
    totalSubtasks += subs.length;
    completedSubtasks += subs.reduce(
      (acc, s) => acc + (String(s.status) === "done" ? 1 : 0),
      0
    );
  }

  const subtaskCompletionRate =
    totalSubtasks > 0
      ? round2((completedSubtasks / totalSubtasks) * 100)
      : null;

  return {
    totalTasks,
    completedTasks,
    overdueTasks,
    overduePercentage,
    totalSubtasks,
    completedSubtasks,
    subtaskCompletionRate,
    regularTasksCount,
    recurringTasksCount,
  };
}

/**
 * Format a Date for report header (SG locale).
 */
export function formatReportDate(date: Date): string {
  try {
    return date.toLocaleString("en-SG", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return date.toISOString();
  }
}

/**
 * Utility to safely extract tasks array from API response.
 */
export function getTasksFromResponse(resp: UserReportResponse): Task[] {
  return Array.isArray(resp?.tasks) ? (resp.tasks as Task[]) : [];
}

/**
 * Utility to safely extract subtasks record from API response and turn into Map.
 */
export function getSubtasksMapFromResponse(
  resp: UserReportResponse
): SubtasksMap {
  const record = resp?.subtasks || {};
  return buildSubtasksMap(record);
}

/**
 * Compute simple completion percentage for tasks.
 */
export function getTaskCompletionPct(metrics: ReportMetrics): number {
  return metrics.totalTasks > 0
    ? round2((metrics.completedTasks / metrics.totalTasks) * 100)
    : 0;
}

/**
 * Return a text label for task status (for tables/export).
 */
export function statusLabel(status: Task["status"] | string): string {
  switch (String(status)) {
    case "to_do":
      return "To Do";
    case "in_progress":
      return "In Progress";
    case "done":
      return "Done";
    case "blocked":
      return "Blocked";
    default:
      return String(status || "").trim() || "Unknown";
  }
}

/**
 * Safely format due date from DD-MM-YYYY to a short display string.
 * If invalid or missing, returns "—".
 */
export function formatDueDate(d?: string): string {
  const parsed = parseDueDate(d ?? null);
  if (!parsed) return "—";
  try {
    return parsed.toLocaleDateString("en-SG", {
      year: "2-digit",
      month: "2-digit",
      day: "2-digit",
    });
  } catch {
    return d ?? "—";
  }
}

/**
 * Render "Yes/No" for recurring flag.
 */
export function yesNo(b?: boolean): string {
  return b ? "Yes" : "No";
}

/**
 * Convert server-side ProjectMetrics (snake_case) into client ReportMetrics (camelCase)
 * for reuse in the existing Reports UI.
 */
export function convertProjectMetrics(
  server: ServerProjectMetrics
): ReportMetrics {
  return {
    totalTasks: server.total_tasks,
    completedTasks: server.completed_tasks,
    overdueTasks: server.overdue_tasks,
    overduePercentage: server.overdue_percentage,
    totalSubtasks: server.total_subtasks,
    completedSubtasks: server.completed_subtasks,
    subtaskCompletionRate: server.subtask_completion_rate,
    regularTasksCount: server.regular_tasks_count,
    recurringTasksCount: server.recurring_tasks_count,
  };
}