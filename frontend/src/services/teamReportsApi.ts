import type { TeamReportMeta, TeamReportSnapshot } from "@/types/report";

const TEAM_REPORTS_BASE_URL =
  import.meta.env.VITE_TEAM_REPORTS_SERVICE_URL ||
  import.meta.env.VITE_REPORTS_SERVICE_URL ||
  "http://localhost:5712";

function buildQuery(params: Record<string, string | undefined>): string {
  const usp = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value && value.trim().length > 0) {
      usp.append(key, value.trim());
    }
  });
  const query = usp.toString();
  return query ? `?${query}` : "";
}

export async function getTeamReportIndex(
  team?: string,
  periodType?: "weekly" | "monthly"
): Promise<TeamReportMeta[]> {
  const query = buildQuery({
    team,
    periodType,
  });
  const response = await fetch(`${TEAM_REPORTS_BASE_URL}/team-reports${query}`);
  if (!response.ok) {
    const message = await response.text().catch(() => "");
    throw new Error(
      `Failed to load team report index (${response.status}): ${message || response.statusText}`
    );
  }
  const payload = await response.json();
  return Array.isArray(payload) ? (payload as TeamReportMeta[]) : [];
}

export async function getTeamReport(
  collection: string
): Promise<TeamReportSnapshot> {
  const response = await fetch(
    `${TEAM_REPORTS_BASE_URL}/team-reports/${encodeURIComponent(collection)}`
  );
  if (!response.ok) {
    const message = await response.text().catch(() => "");
    throw new Error(
      `Failed to load team report (${response.status}): ${message || response.statusText}`
    );
  }
  return (await response.json()) as TeamReportSnapshot;
}


// Trigger team summary generation for testing (weekly or monthly)
export async function runTeamReports(periodType: "weekly" | "monthly"): Promise<{ status: string; periodType: string }> {
  const response = await fetch(`${TEAM_REPORTS_BASE_URL}/team-reports/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ periodType }),
  });
  if (!response.ok) {
    const message = await response.text().catch(() => "");
    throw new Error(
      `Failed to trigger team reports run (${response.status}): ${message || response.statusText}`
    );
  }
  return (await response.json()) as { status: string; periodType: string };
}
