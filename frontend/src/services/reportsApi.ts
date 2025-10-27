// Reports API service to query backend/reports-service
// Dev note: This service calls the reports backend directly on port 5704.
// If you later add a Vite proxy, you can switch to relative paths.

import type {
  UserReportResponse,
  ProjectReportResponse,
  ProjectHoursReport,
  DepartmentHoursReport,
} from "@/types/report";

const REPORTS_BASE_URL =
  import.meta.env.VITE_REPORTS_SERVICE_URL || "http://localhost:5704";

function buildQuery(params: Record<string, string | undefined>): string {
  const usp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v && v.trim().length > 0) usp.append(k, v.trim());
  });
  const qs = usp.toString();
  return qs ? `?${qs}` : "";
}

/**
 * Fetch user's report raw data (tasks + subtasks) from the reports backend.
 * - userId: required
 * - projectId: optional (pass 'all' or undefined for all projects)
 * - startDate/endDate: ISO or DD-MM-YYYY string; backend normalizes internally
 */
export async function getUserReport(
  userId: string,
  projectId?: string,
  startDate?: string,
  endDate?: string
): Promise<UserReportResponse> {
  const query = buildQuery({
    project_id: projectId,
    start_date: startDate,
    end_date: endDate,
  });

  const url = `${REPORTS_BASE_URL}/get_user_report/${encodeURIComponent(
    userId
  )}${query}`;

  const res = await fetch(url, { method: "GET" });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Failed to fetch user report (${res.status}): ${text || res.statusText}`
    );
  }
  return (await res.json()) as UserReportResponse;
}

/**
 * Fetch project report raw data (all tasks + subtasks + pre-calculated metrics) from the reports backend.
 * - projectId: required
 */
export async function getProjectReport(
  projectId: string
): Promise<ProjectReportResponse> {
  const url = `${REPORTS_BASE_URL}/get_project_report/${encodeURIComponent(
    projectId
  )}`;

  const res = await fetch(url, { method: "GET" });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Failed to fetch project report (${res.status}): ${text || res.statusText}`
    );
  }
  return (await res.json()) as ProjectReportResponse;
}

export async function listReportDepartments(): Promise<string[]> {
  const url = `${REPORTS_BASE_URL}/hours/departments`;
  const res = await fetch(url, { method: "GET" });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Failed to list departments (${res.status}): ${text || res.statusText}`
    );
  }
  const payload = (await res.json()) as { departments?: unknown };
  if (!payload || !Array.isArray(payload.departments)) {
    return [];
  }
  return payload.departments.map((value) => String(value));
}

export async function getProjectHoursReport(
  projectId: string
): Promise<ProjectHoursReport> {
  const url = `${REPORTS_BASE_URL}/hours/project/${encodeURIComponent(
    projectId
  )}`;
  const res = await fetch(url, { method: "GET" });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Failed to fetch project hours (${res.status}): ${text || res.statusText}`
    );
  }
  return (await res.json()) as ProjectHoursReport;
}

export async function getDepartmentHoursReport(
  department: string
): Promise<DepartmentHoursReport> {
  const url = `${REPORTS_BASE_URL}/hours/department/${encodeURIComponent(
    department
  )}`;
  const res = await fetch(url, { method: "GET" });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Failed to fetch department hours (${res.status}): ${
        text || res.statusText
      }`
    );
  }
  return (await res.json()) as DepartmentHoursReport;
}