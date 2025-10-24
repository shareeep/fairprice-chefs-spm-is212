// Utilities for due date computations used by TaskCard and TaskBoard modal
// Accepts due date strings in DD-MM-YYYY format (as used across the app)

export type DueState = "overdue" | "soon" | "ok";

export function parseDueDateDDMMYYYY(d: string): Date | null {
  if (!d) return null;
  const parts = d.split("-");
  if (parts.length !== 3) return null;
  const [dd, mm, yyyy] = parts;
  const day = Number(dd);
  const month = Number(mm) - 1;
  const year = Number(yyyy);
  if (Number.isNaN(day) || Number.isNaN(month) || Number.isNaN(year)) return null;
  const dt = new Date(year, month, day);
  // normalize to start of day
  dt.setHours(0, 0, 0, 0);
  return dt;
}

// Returns ms remaining from now until due date (due - now). If past, negative.
export function msUntilDue(d: string): number | null {
  const dt = parseDueDateDDMMYYYY(d);
  if (!dt) return null;
  return dt.getTime() - Date.now();
}

// Determine due state according to requirements:
// - overdue: due date before today (msRemaining < 0)
// - soon: due within next 48 hours (including within 24-48h window and within 24h)
// - ok: otherwise
export function getDueState(d: string | undefined): DueState {
  if (!d) return "ok";
  const ms = msUntilDue(d);
  if (ms === null) return "ok";
  if (ms < 0) return "overdue";
  const hours = ms / (1000 * 60 * 60);
  if (hours <= 48) return "soon";
  return "ok";
}

// Tailwind-ish class helper for badge background/text/border
export function dueBadgeClass(state: DueState): string {
  switch (state) {
    case "overdue":
      return "bg-red-100 text-red-700 border-red-200 border";
    case "soon":
      return "bg-yellow-100 text-amber-800 border-amber-200 border";
    default:
      return "bg-black/[0.06] text-black/60";
  }
}
