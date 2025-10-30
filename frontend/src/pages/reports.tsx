import React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { projectsApi } from "@/services/projectsApi";
import { getUserReport, getProjectReport } from "@/services/reportsApi";
import type { Project, Task, ProjectMember } from "@/types/project";
import type { ReportMetrics, UserReportResponse, ReportMode, ProjectReportResponse } from "@/types/report";
import {
  calculateMetrics,
  getSubtasksMapFromResponse,
  getTasksFromResponse,
  formatReportDate,
  formatDueDate,
  getTaskCompletionPct,
  statusLabel,
  yesNo,
  convertProjectMetrics,
} from "@/utils/reportUtils";
import { useUserNames, useUserProfiles } from "@/hooks/useUserService";
import { Search, Users, ArrowLeft } from "lucide-react";
import { toJpeg } from 'html-to-image';
import jsPDF from 'jspdf';

/**
 * Task Performance Reports Page
 * - Manager/HR only (route protected via ProtectedRoute in router)
 * - Step 1: Show all projects with search/filtering
 * - Step 2: Click project to see users in that project
 * - Step 3: Click user to generate their report
 * - Step 4: Export to PDF via window.print()
 */
export default function ReportsPage() {
  const { user } = useAuth();

  // Navigation state
  const [currentView, setCurrentView] = React.useState<'projects' | 'users' | 'report'>('projects');
  const [selectedProject, setSelectedProject] = React.useState<Project | null>(null);
  const [selectedUserId, setSelectedUserId] = React.useState<string>("");
  const [selectedUserName, setSelectedUserName] = React.useState<string>("");

  // Projects state
  const [projects, setProjects] = React.useState<Project[]>([]);
  const [filteredProjects, setFilteredProjects] = React.useState<Project[]>([]);
  const [projectSearch, setProjectSearch] = React.useState("");
  const [projectStatusFilter, setProjectStatusFilter] = React.useState<string>("all");


  // Report data state
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [metrics, setMetrics] = React.useState<ReportMetrics | null>(null);
  const [generatedAt, setGeneratedAt] = React.useState<string>("");
  // Report mode: user or project
  const [reportMode, setReportMode] = React.useState<ReportMode>('user');
  // Project-only metric
  const [projectStaffCount, setProjectStaffCount] = React.useState<number>(0);
  const [projectTimeHours, setProjectTimeHours] = React.useState<number | null | undefined>(null);
  const [projectStaff, setProjectStaff] = React.useState<string[]>([]);

  // UI state
  const [error, setError] = React.useState<string | null>(null);
  const [exporting, setExporting] = React.useState<boolean>(false);

  // Load projects on mount
  React.useEffect(() => {
    const loadProjects = async () => {
      setError(null);
      try {
        const response = await projectsApi.getProjects({ limit: 100 }); // Get all projects for HR/Manager
        setProjects(response.projects);
        setFilteredProjects(response.projects);
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : "Failed to load projects";
        setError(message);
      }
    };
    loadProjects();
  }, []);

  // Filter projects based on search and status
  React.useEffect(() => {
    let filtered = projects;

    // Apply search filter
    if (projectSearch.trim()) {
      filtered = filtered.filter(project =>
        project.name.toLowerCase().includes(projectSearch.toLowerCase()) ||
        project.description.toLowerCase().includes(projectSearch.toLowerCase())
      );
    }

    // Apply status filter
    if (projectStatusFilter !== "all") {
      filtered = filtered.filter(project => project.status === projectStatusFilter);
    }

    setFilteredProjects(filtered);
  }, [projectSearch, projectStatusFilter, projects]);

  // Prepare owner IDs from all projects for name resolution
  const ownerIds = React.useMemo<string[]>(() => {
    return projects.map(p => p.owner_id).filter(Boolean);
  }, [projects]);

  // Resolve user names for project owners
  const { userNames: ownerNames } = useUserNames(ownerIds);

  // Prepare member IDs for name resolution, now sourced from either the project report or the project details
  const memberIds = React.useMemo<string[]>(() => {
    if (reportMode === 'project' && projectStaff.length > 0) {
      return projectStaff;
    }
    if (!selectedProject) return [];
    const members = selectedProject.members as Project["members"];
    
    // For personal tasks (no members), include the owner
    if (!Array.isArray(members) || members.length === 0) {
      return selectedProject.owner_id ? [selectedProject.owner_id] : [];
    }
    
    return typeof members[0] === "string"
      ? (members as string[])
      : (members as ProjectMember[]).map((x) => x.user_id);
  }, [selectedProject, reportMode, projectStaff]);

  // Resolve user names for current project's members
  const { userNames } = useUserNames(memberIds);
  
  // Fetch full user profiles to get actual system roles
  const { userProfiles } = useUserProfiles(memberIds);

  // Normalize members to a consistent shape for rendering with actual user roles
  const normalizedMembers = React.useMemo(
    () =>
      memberIds.map((id) => {
        const profile = userProfiles.get(id);
        return {
          user_id: id,
          user_name: profile?.username || userNames.get(id) || id,
          role: profile?.role || "Staff", // Use actual system role from Supabase
        };
      }),
    [memberIds, userProfiles, userNames]
  );

  // Handle project selection
  const handleProjectSelect = (project: Project) => {
    setSelectedProject(project);
    if (reportMode === 'project') {
      // Directly generate project report in project mode
      void handleGenerateProjectReport(project.project_id);
    } else {
      setCurrentView('users');
    }
  };

  // Handle user selection and generate report
  const handleUserSelect = async (userId: string) => {
    setSelectedUserId(userId);
    // Resolve and store a friendly user name for header/export
    setSelectedUserName(userNames.get(userId) || userId);
    setCurrentView('report');
    setError(null);

    try {
      const resp: UserReportResponse = await getUserReport(
        userId,
        selectedProject?.project_id
      );

      const t: Task[] = getTasksFromResponse(resp);
      const subtasksMap = getSubtasksMapFromResponse(resp);

      const m = calculateMetrics(t, subtasksMap);
      setTasks(t);
      setMetrics(m);
      setGeneratedAt(new Date().toISOString());
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to generate report";
      setError(message);
    }
  };

  // Handle project report generation
  const handleGenerateProjectReport = async (projectId: string) => {
    // Ensure no user-specific context is shown
    setSelectedUserId("");
    setSelectedUserName("");
    setError(null);
    setCurrentView('report');

    try {
      const resp: ProjectReportResponse = await getProjectReport(projectId);

      const t: Task[] = Array.isArray(resp?.tasks) ? resp.tasks : [];
      setTasks(t);
      // Server returns snake_case metrics; convert to our UI's camelCase metrics
      setMetrics(convertProjectMetrics(resp.metrics));
      // Staff count is separate from metrics
      
      setProjectStaffCount(typeof resp?.staff_count === 'number' ? resp.staff_count : 0);
      setProjectTimeHours(resp?.metrics?.time_taken_hours ?? null);
      setProjectStaff(Array.isArray(resp?.staff_ids) ? resp.staff_ids : []);
      setGeneratedAt(new Date().toISOString());
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to generate project report";
      setError(message);
    }
  };

  // Navigation handlers
  const handleBackToProjects = () => {
    setCurrentView('projects');
    setSelectedProject(null);
    setSelectedUserId("");
    setTasks([]);
    setMetrics(null);
    setError(null);
  };

  const handleBackToUsers = () => {
    setCurrentView('users');
    setSelectedUserId("");
    setTasks([]);
    setMetrics(null);
    setError(null);
  };

  const handleExportPdf = async () => {
    setError(null);
    setExporting(true);

    const reportElement = document.querySelector('.report-container') as HTMLElement | null;
    if (!reportElement) {
        setError("Report content not found.");
        setExporting(false);
        return;
    }

    try {
        console.log("[Export] Starting PDF generation with html-to-image...");
        const dataUrl = await toJpeg(reportElement, {
            quality: 0.95, // Jpeg quality from 0 to 1
            pixelRatio: 2,
            
        });
        console.log("[Export] Image data URL created successfully.");

        const safe = (s?: string) =>
            (s || "")
                .toString()
                .trim()
                .replace(/\s+/g, "_")
                .replace(/[^\w.-]/g, "");
        const descriptor =
          reportMode === 'project'
            ? `project-report_${safe(selectedProject?.name || "project")}`
            : `task-report_${safe(selectedUserName || selectedUserId || "user")}_${safe(selectedProject?.name || "project")}`;
        const filename = `${descriptor}_${new Date().toISOString().slice(0, 10)}.pdf`;

        const pdf = new jsPDF({
            orientation: 'p',
            unit: 'mm',
            format: 'a4',
        });

        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();
        const imgProps = pdf.getImageProperties(dataUrl);
        const imgWidth = imgProps.width;
        const imgHeight = imgProps.height;
        const ratio = imgWidth / imgHeight;

        let finalImgWidth = pdfWidth - 20; // with margin
        let finalImgHeight = finalImgWidth / ratio;

        // If the image is too tall for the page, we'll scale it down
        // and adjust the width accordingly
        if (finalImgHeight > pdfHeight - 20) {
            finalImgHeight = pdfHeight - 20; // with margin
            finalImgWidth = finalImgHeight * ratio;
        }

        const x = (pdfWidth - finalImgWidth) / 2;
        const y = 10; // 10mm margin from top

        pdf.addImage(dataUrl, 'JPEG', x, y, finalImgWidth, finalImgHeight);
        pdf.save(filename);
        console.log(`[Export] PDF "${filename}" saved.`);

    } catch (e: unknown) {
        const error = e as Error;
        console.error("[Export] PDF export failed", error);
        setError(`Failed to export PDF: ${error.message}`);
    } finally {
        setExporting(false);
    }
};

  const roleText = (user?.role || "").toString();

  return (
    <div className="p-4 sm:p-6">
      {/* Print Styles */}
      <style>{`
        @media print {
          nav, .no-print, .filters-section {
            display: none !important;
          }
          body {
            background: white;
          }
          .report-container {
            width: 100%;
            max-width: none;
            padding: 0.25in;
          }
          .metric-card, .task-row {
            page-break-inside: avoid;
          }
          .task-table {
            page-break-before: auto;
          }
          * {
            color: black !important;
            background: white !important;
          }
          .border {
            border-color: #333 !important;
          }
        }
      `}</style>

      {/* Projects View */}
      {currentView === 'projects' && (
        <>
          <div className="flex items-center justify-between mb-4 no-print">
            <div>
              <h1 className="text-2xl font-bold">Task Performance Reports</h1>
              <p className="text-sm text-slate-600">
                Manager/HR only. Select a project to view users and generate reports.
              </p>
            </div>
          </div>

          <Card className="no-print mb-6">
            <CardHeader>
              <div className="font-semibold">Report Mode</div>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2">
                <Button
                  variant={reportMode === 'user' ? 'default' : 'outline'}
                  onClick={() => setReportMode('user')}
                  className="flex-1"
                >
                  User Report
                </Button>
                <Button
                  variant={reportMode === 'project' ? 'default' : 'outline'}
                  onClick={() => setReportMode('project')}
                  className="flex-1"
                >
                  Project Report
                </Button>
              </div>
              <p className="text-xs text-slate-500 mt-2">
                {reportMode === 'user'
                  ? 'Generate report for individual users within a project'
                  : 'Generate comprehensive report for entire project'}
              </p>
            </CardContent>
          </Card>

          <Card className="no-print mb-6">
            <CardHeader>
              <div className="font-semibold">Search Projects</div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search projects by name or description..."
                    value={projectSearch}
                    onChange={(e) => setProjectSearch(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-sm font-medium">Status:</label>
                  <Select value={projectStatusFilter} onValueChange={setProjectStatusFilter}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="completed">Done</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProjects.map((project) => (
              <Card
                key={project.project_id}
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => handleProjectSelect(project)}
              >
                <CardHeader>
                  <CardTitle className="text-lg">{project.name}</CardTitle>
                  <Badge variant={project.status === 'active' ? 'info' : project.status === 'completed' ? 'success' : 'secondary'}>
                    {project.status}
                  </Badge>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-slate-600 mb-3">
                    {project.description || 'No description available'}
                  </p>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-slate-500">
                      <span>
                        {(() => {
                          const count = project.members?.length || (project.owner_id ? 1 : 0);
                          return `${count} member${count === 1 ? '' : 's'}`;
                        })()}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      <span className="font-medium">Owner:</span> {
                        // If owner_name is just "User {uuid}", try to resolve the actual name
                        (project.owner_name && !project.owner_name.startsWith('User '))
                          ? project.owner_name
                          : (ownerNames.get(project.owner_id) || project.owner_name || project.owner_id || 'Unknown')
                      }
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {filteredProjects.length === 0 && (
            <div className="text-center py-8 text-slate-500">
              {projectSearch ? 'No projects match your search.' : 'No projects available.'}
            </div>
          )}
        </>
      )}

      {/* Users View */}
      {currentView === 'users' && selectedProject && (
        <>
          <div className="flex items-center justify-between mb-4 no-print">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleBackToProjects}
                className="flex items-center gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Projects
              </Button>
              <div>
                <h1 className="text-2xl font-bold">{selectedProject.name}</h1>
                <p className="text-sm text-slate-600">
                  Select a user to generate their task performance report.
                </p>
              </div>
            </div>
          </div>

          <Card className="mb-6">
            <CardHeader>
              <div className="font-semibold">Project Members</div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {normalizedMembers.map((member) => (
                  <Card
                    key={member.user_id}
                    className="cursor-pointer hover:shadow-md transition-shadow"
                    onClick={() => handleUserSelect(member.user_id)}
                  >
                    <CardContent className="pt-6">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-slate-200 rounded-full flex items-center justify-center">
                          <Users className="h-5 w-5 text-slate-600" />
                        </div>
                        <div>
                          <div className="font-medium">{member.user_name}</div>
                          <div className="text-sm text-slate-500 capitalize">
                            {member.role}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {normalizedMembers.length === 0 && (
                <div className="text-center py-8 text-slate-500">
                  No members in this project.
                </div>
              )}
            </CardContent>
          </Card>

        </>
      )}

      {/* Report View */}
      {currentView === 'report' && (
        <>
          <div className="flex items-center justify-between mb-4 no-print">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={reportMode === 'project' ? handleBackToProjects : handleBackToUsers}
                className="flex items-center gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                {reportMode === 'project' ? 'Back to Projects' : 'Back to Users'}
              </Button>
              <div>
                <h1 className="text-2xl font-bold">Task Performance Report</h1>
                <p className="text-sm text-slate-600">
                  {reportMode === 'project'
                    ? <>Project: {selectedProject?.name} • Staff: {projectStaffCount}</>
                    : <>User: {selectedUserName || selectedUserId} • Project: {selectedProject?.name}</>}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                className="export-button transition-all hover:opacity-90 active:scale-95 disabled:opacity-60"
                onClick={handleExportPdf}
                disabled={exporting || !metrics || tasks.length === 0}
                aria-busy={exporting}
                title={exporting ? "Exporting..." : "Export report to PDF"}
                variant="default"
              >
                {exporting ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24" aria-hidden="true">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
                    </svg>
                    Exporting...
                  </span>
                ) : (
                  "Export to PDF"
                )}
              </Button>
            </div>
          </div>

          <div className="report-container">
            <Card className="mb-6">
              <CardContent className="pt-6">
                <div className="flex justify-between items-start flex-wrap gap-3">
                  <div>
                    <div className="text-lg font-semibold">Task Performance Report</div>
                    <div className="text-sm text-slate-600">
                      User: <span className="font-mono">{selectedUserName || selectedUserId || "—"}</span>
                    </div>
                    <div className="text-sm text-slate-600">
                      Project: <span className="font-mono">{selectedProject?.name || "—"}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-slate-600">
                      Generated: {generatedAt ? formatReportDate(new Date(generatedAt)) : "—"}
                    </div>
                    <div className="text-xs text-slate-500">
                      Access Role: {roleText || "Unknown"}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

        {/* Metrics */}
        <Card className="mb-6">
          <CardHeader>
            <div className="font-semibold">Summary Metrics</div>
          </CardHeader>
          <CardContent>
            {!metrics ? (
              <div className="text-sm text-slate-600">No data. Generate a report to view metrics.</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {reportMode === 'project' && (
                  <>
                    <div className="metric-card border rounded p-3">
                      <div className="text-xs text-slate-500">Project Staff</div>
                      <div className="text-2xl font-bold">{projectStaffCount}</div>
                    </div>
                    <div className="metric-card border rounded p-3">
                      <div className="text-xs text-slate-500">Time Taken (hrs)</div>
                      <div className="text-2xl font-bold">
                        {typeof projectTimeHours === 'number' ? projectTimeHours.toFixed(1) : '0.0'}
                      </div>
                    </div>
                  </>
                )}
                <div className="metric-card border rounded p-3">
                  <div className="text-xs text-slate-500">Total Tasks</div>
                  <div className="text-2xl font-bold">{metrics.totalTasks}</div>
                </div>
                <div className="metric-card border rounded p-3">
                  <div className="text-xs text-slate-500">Completed Tasks</div>
                  <div className="text-2xl font-bold">
                    {metrics.completedTasks}
                    <span className="text-base text-slate-500 ml-1">
                      ({getTaskCompletionPct(metrics)}%)
                    </span>
                  </div>
                </div>
                <div className="metric-card border rounded p-3">
                  <div className="text-xs text-slate-500">Overdue</div>
                  <div className="text-2xl font-bold">
                    {metrics.overdueTasks}
                    <span className="text-base text-slate-500 ml-1">
                      ({metrics.overduePercentage}%)
                    </span>
                  </div>
                </div>
                <div className="metric-card border rounded p-3">
                  <div className="text-xs text-slate-500">Subtask Completion</div>
                  <div className="text-2xl font-bold">
                    {metrics.subtaskCompletionRate === null
                      ? "N/A"
                      : `${metrics.completedSubtasks} / ${metrics.totalSubtasks} (${metrics.subtaskCompletionRate}%)`}
                  </div>
                </div>
              </div>
            )}

            {metrics && (
              <div className="mt-4 text-sm text-slate-600">
                Breakdown: Regular Tasks {metrics.regularTasksCount} • Recurring Tasks {metrics.recurringTasksCount}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Task Table */}
        {reportMode === 'project' && projectStaff.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Project Members ({projectStaffCount})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {projectStaff.map(userId => (
                  <Badge key={userId} variant="secondary">
                    {userNames.get(userId) || userId}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="task-table">
          <CardHeader>
            <div className="font-semibold">Task Details</div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {tasks.length === 0 ? (
              <div className="text-sm text-slate-600">No tasks to display.</div>
            ) : (
              <table className="min-w-full text-sm border border-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="text-left px-3 py-2 border-b border-slate-200">Task ID</th>
                    <th className="text-left px-3 py-2 border-b border-slate-200">Title</th>
                    <th className="text-left px-3 py-2 border-b border-slate-200">Status</th>
                    <th className="text-left px-3 py-2 border-b border-slate-200">Assigned To</th>
                    <th className="text-left px-3 py-2 border-b border-slate-200">Priority</th>
                    <th className="text-left px-3 py-2 border-b border-slate-200">Due Date</th>
                    <th className="text-left px-3 py-2 border-b border-slate-200">Recurring</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((t) => (
                    <tr key={t.taskId} className="task-row">
                      <td className="px-3 py-2 border-b border-slate-100 font-mono">{t.taskId}</td>
                      <td className="px-3 py-2 border-b border-slate-100">{t.title}</td>
                      <td className="px-3 py-2 border-b border-slate-100">{statusLabel(t.status)}</td>
                      <td className="px-3 py-2 border-b border-slate-100">
                        {
                          (t.assigned_users && t.assigned_users.length > 0)
                            ? t.assigned_users.map(uid => userNames.get(uid) || uid).join(', ')
                            : (userNames.get(t.ownerId) || t.ownerId || userNames.get(t.creatorId) || t.creatorId || 'Unassigned')
                        }
                      </td>
                      <td className="px-3 py-2 border-b border-slate-100">
                        {typeof t.priority === "number" ? t.priority : (t.priority || "—")}
                      </td>
                      <td className="px-3 py-2 border-b border-slate-100">{formatDueDate(t.due_date)}</td>
                      <td className="px-3 py-2 border-b border-slate-100">{yesNo(t.is_recurring)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
          </div>
        </>
      )}

      {/* Error Display */}
      {error && (
        <div className="fixed bottom-4 right-4 bg-red-50 border border-red-200 rounded-lg p-4 max-w-md">
          <div className="text-sm text-red-700">{error}</div>
        </div>
      )}
    </div>
  );
}