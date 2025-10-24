import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { getTeamReport, getTeamReportIndex, runTeamReports } from "@/services/teamReportsApi";
import type {
  TeamReportMeta,
  TeamReportSnapshot,
  TeamReportProject,
  TeamReportTaskSummary,
} from "@/types/report";
import { formatDueDate, statusLabel } from "@/utils/reportUtils";
import { toJpeg } from "html-to-image";
import jsPDF from "jspdf";

function formatIso(iso: string): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-SG", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

function formatDateRange(snapshot?: TeamReportSnapshot | null): string {
  if (!snapshot) return "Select a report";
  const { period } = snapshot;
  const start = formatIso(period.startDate);
  const end = formatIso(period.endDate);
  return `${start} – ${end}`;
}

function priorityDisplay(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "number") return value.toFixed(2);
  return String(value);
}

function renderAssignedUsers(users?: TeamReportTaskSummary["assignedUsers"]): string {
  if (!users || users.length === 0) return "—";
  return users.map((u) => u.displayName || u.userId).join(", ");
}

function SummaryMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col border border-slate-200 rounded-lg p-4">
      <span className="text-xs uppercase tracking-wide text-slate-500">{label}</span>
      <span className="text-lg font-semibold text-slate-900">{value}</span>
    </div>
  );
}

export default function TeamReportsPage() {
  const [index, setIndex] = useState<TeamReportMeta[]>([]);
  const [snapshot, setSnapshot] = useState<TeamReportSnapshot | null>(null);
  const [selectedCollection, setSelectedCollection] = useState<string>("");
  const [teamFilter, setTeamFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [loadingIndex, setLoadingIndex] = useState<boolean>(false);
  const [loadingSnapshot, setLoadingSnapshot] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState<"weekly" | "monthly" | null>(null);

  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loadIndex = async () => {
      setLoadingIndex(true);
      setError(null);
      try {
        const payload = await getTeamReportIndex();
        setIndex(payload);
        if (payload.length > 0) {
          setSelectedCollection(payload[0].collection);
        }
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : "Failed to load reports";
        setError(message);
      } finally {
        setLoadingIndex(false);
      }
    };

    void loadIndex();
  }, []);

  useEffect(() => {
    const loadSnapshot = async () => {
      if (!selectedCollection) {
        setSnapshot(null);
        return;
      }
      setLoadingSnapshot(true);
      setError(null);
      try {
        const payload = await getTeamReport(selectedCollection);
        setSnapshot(payload);
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : "Failed to load report";
        setError(message);
      } finally {
        setLoadingSnapshot(false);
      }
    };

    void loadSnapshot();
  }, [selectedCollection]);

  const teams = useMemo(() => {
    const names = new Set(index.map((item) => item.team));
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [index]);

  const filteredIndex = useMemo(() => {
    return index.filter((entry) => {
      const teamMatch = teamFilter === "all" || entry.team === teamFilter;
      const typeMatch = typeFilter === "all" || entry.periodType === typeFilter;
      return teamMatch && typeMatch;
    });
  }, [index, teamFilter, typeFilter]);

  useEffect(() => {
    if (filteredIndex.length === 0) {
      setSelectedCollection("");
      return;
    }
    const exists = filteredIndex.some((entry) => entry.collection === selectedCollection);
    if (!exists) {
      setSelectedCollection(filteredIndex[0].collection);
    }
  }, [filteredIndex, selectedCollection]);

  const handleSelect = (collection: string) => {
    setSelectedCollection(collection);
  };

  const handleExport = async () => {
    if (!reportRef.current || !snapshot) return;
    try {
      setExporting(true);
      const reportElement = reportRef.current;

      // Render the full report panel to an image
      const dataUrl = await toJpeg(reportElement, {
        quality: 0.95,
        backgroundColor: "#ffffff",
        pixelRatio: 2,
      });

      // Load the image to read its pixel dimensions
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Failed to load image for export"));
        img.src = dataUrl;
      });

      const imgWidthPx = img.width;
      const imgHeightPx = img.height;

      // Prepare a multi-page A4 PDF with margins
      const pdf = new jsPDF("p", "mm", "a4");
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 10; // mm
      const usableWidth = pageWidth - margin * 2;
      const usableHeight = pageHeight - margin * 2;

      // At the chosen scale, how many image pixels correspond to 1 mm of PDF width
      const pxPerMm = imgWidthPx / usableWidth;

      // Pixel height per page slice so each slice fits into usableHeight mm
      const sliceHeightPx = Math.floor(usableHeight * pxPerMm);

      // Slice the tall image into page-sized chunks using an offscreen canvas
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Canvas context not available");
      }
      canvas.width = imgWidthPx;

      let y = 0;
      let pageIndex = 0;

      while (y < imgHeightPx) {
        const sliceHeightCurrentPx = Math.min(sliceHeightPx, imgHeightPx - y);
        if (canvas.height !== sliceHeightCurrentPx) {
          canvas.height = sliceHeightCurrentPx;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(
          img,
          0,
          y,
          imgWidthPx,
          sliceHeightCurrentPx,
          0,
          0,
          imgWidthPx,
          sliceHeightCurrentPx
        );

        const sliceDataUrl = canvas.toDataURL("image/jpeg", 0.95);

        if (pageIndex > 0) {
          pdf.addPage();
        }

        // Height of this slice in mm at the current scale
        const sliceHeightMm = sliceHeightCurrentPx / pxPerMm;

        pdf.addImage(
          sliceDataUrl,
          "JPEG",
          margin,
          margin,
          usableWidth,
          sliceHeightMm
        );

        y += sliceHeightPx;
        pageIndex++;
      }

      const periodDate = new Date(snapshot.period.endDate).toISOString().split('T')[0];
      const safeTeam = snapshot.team.replace(/[^a-z0-9]+/gi, "-");
      pdf.save(`${safeTeam}-${snapshot.periodType}-${periodDate}-summary.pdf`);
    } catch (e) {
      console.error("Failed to export report", e);
    } finally {
      setExporting(false);
    }
  };

  const handleRun = async (periodType: "weekly" | "monthly") => {
    try {
      setRunning(periodType);
      setError(null);
      await runTeamReports(periodType);
      // Refresh index after generation
      setLoadingIndex(true);
      const payload = await getTeamReportIndex();
      setIndex(payload);
      if (payload.length > 0) {
        setSelectedCollection(payload[0].collection);
      } else {
        setSelectedCollection("");
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to run report generation";
      setError(message);
    } finally {
      setLoadingIndex(false);
      setRunning(null);
    }
  };


  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Team Summary Reports</h1>
          <p className="text-sm text-slate-600">
            View automatically generated weekly and monthly summaries for every team.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
          <Button
            variant="outline"
            onClick={() => handleRun("weekly")}
            disabled={Boolean(running) || loadingIndex}
            className="w-full md:w-auto"
          >
            {running === "weekly" ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Running weekly...
              </>
            ) : (
              <>Run Weekly</>
            )}
          </Button>
          <Button
            variant="outline"
            onClick={() => handleRun("monthly")}
            disabled={Boolean(running) || loadingIndex}
            className="w-full md:w-auto"
          >
            {running === "monthly" ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Running monthly...
              </>
            ) : (
              <>Run Monthly</>
            )}
          </Button>
        <Button
          onClick={handleExport}
          disabled={!snapshot || exporting || loadingSnapshot}
          className="w-full md:w-auto"
        >
          {exporting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Exporting...
            </>
          ) : (
            <>
              <Download className="mr-2 h-4 w-4" /> Export PDF
            </>
          )}
        </Button>
      </div>
    </div>
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold text-slate-800">
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Team
            </span>
            <Select value={teamFilter} onValueChange={setTeamFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All teams" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All teams</SelectItem>
                {teams.map((team) => (
                  <SelectItem key={team} value={team}>
                    {team}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Period type
            </span>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base font-semibold text-slate-800 flex items-center justify-between">
              <span>Available reports</span>
              {loadingIndex && <Loader2 className="h-4 w-4 animate-spin text-slate-500" />}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {filteredIndex.length === 0 && !loadingIndex ? (
              <p className="text-sm text-slate-500">No reports found for the selected filters.</p>
            ) : (
              <ul className="space-y-2">
                {filteredIndex.map((entry) => (
                  <li key={entry.collection}>
                    <button
                      type="button"
                      onClick={() => handleSelect(entry.collection)}
                      className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${
                        selectedCollection === entry.collection
                          ? "border-blue-500 bg-blue-50 text-blue-700"
                          : "border-slate-200 hover:border-blue-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between text-sm font-medium">
                        <span>{entry.team}</span>
                        <Badge variant="outline" className="text-xs capitalize">
                          {entry.periodType}
                        </Badge>
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        {formatIso(entry.periodStart)} – {formatIso(entry.periodEnd)}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <div ref={reportRef} className="h-full">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-slate-900">
                {snapshot ? snapshot.team : "Select a report"}
              </CardTitle>
              <p className="text-sm text-slate-500">
                {snapshot
                  ? `${snapshot.periodType.toUpperCase()} • ${formatDateRange(snapshot)}`
                  : "Choose a report to see the summary."}
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              {loadingSnapshot ? (
                <div className="flex items-center justify-center py-10 text-slate-500">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading report...
                </div>
              ) : !snapshot ? (
                <p className="text-sm text-slate-500">
                  Select one of the reports on the left to view its details.
                </p>
              ) : (
                <div className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <SummaryMetric label="Generated" value={formatIso(snapshot.period.generatedOn)} />
                    <SummaryMetric label="Total tasks" value={snapshot.metrics.totalTasks.toString()} />
                    <SummaryMetric label="Completion rate" value={`${snapshot.metrics.completionRate.toFixed(2)}%`} />
                    <SummaryMetric
                      label="Avg. completed priority"
                      value={priorityDisplay(snapshot.metrics.averageCompletedPriority)}
                    />
                  </div>

                  {snapshot.projects.length === 0 ? (
                    <p className="text-sm text-slate-500">No tasks found for this team during the selected period.</p>
                  ) : (
                    <div className="space-y-6">
                      {snapshot.projects.map((project: TeamReportProject) => (
                        <div key={project.projectId} className="space-y-3">
                          <div className="flex items-center justify-between">
                            <h3 className="text-base font-semibold text-slate-800">{project.projectName}</h3>
                            <span className="text-xs text-slate-500">
                              {project.tasks.length} task{project.tasks.length === 1 ? "" : "s"}
                            </span>
                          </div>
                          <div className="overflow-x-auto">
                            <table className="min-w-full text-left text-sm">
                              <thead>
                                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                                  <th className="px-3 py-2">Task</th>
                                  <th className="px-3 py-2">Status</th>
                                  <th className="px-3 py-2">Priority</th>
                                  <th className="px-3 py-2">Due</th>
                                  <th className="px-3 py-2">Owner</th>
                                  <th className="px-3 py-2">Assigned</th>
                                </tr>
                              </thead>
                              <tbody>
                                {project.tasks.length === 0 ? (
                                  <tr>
                                    <td className="px-3 py-3 text-sm text-slate-500" colSpan={6}>
                                      No tasks in this project snapshot.
                                    </td>
                                  </tr>
                                ) : (
                                  project.tasks.map((task: TeamReportTaskSummary, taskIndex: number) => (
                                    <tr
                                      key={task.taskId || `${project.projectId}-${taskIndex}`}
                                      className="border-b border-slate-100"
                                    >
                                      <td className="px-3 py-2 font-medium text-slate-800">
                                        {task.title || task.taskId || "Untitled"}
                                      </td>
                                      <td className="px-3 py-2 text-slate-600">{statusLabel(task.status || "")}</td>
                                      <td className="px-3 py-2 text-slate-600">{priorityDisplay(task.priority)}</td>
                                      <td className="px-3 py-2 text-slate-600">{formatDueDate(task.dueDate)}</td>
                                      <td className="px-3 py-2 text-slate-600">{task.ownerName || task.ownerId || "—"}</td>
                                      <td className="px-3 py-2 text-slate-600">{renderAssignedUsers(task.assignedUsers)}</td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </div>
        </Card>
      </div>
    </div>
    
  );
}
