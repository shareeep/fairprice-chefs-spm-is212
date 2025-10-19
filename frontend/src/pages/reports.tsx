import React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { projectsApi } from "@/services/projectsApi";
import { getUserReport } from "@/services/reportsApi";
import type { Project, Task } from "@/types/project";
import type { ReportMetrics, UserReportResponse } from "@/types/report";
import {
  calculateMetrics,
  getSubtasksMapFromResponse,
  getTasksFromResponse,
  formatReportDate,
  formatDueDate,
  getTaskCompletionPct,
  statusLabel,
  yesNo,
} from "@/utils/reportUtils";
import { useUserNames } from "@/hooks/useUserService";
import { Search, Users, ArrowLeft } from "lucide-react";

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


  // Report data state
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [metrics, setMetrics] = React.useState<ReportMetrics | null>(null);
  const [generatedAt, setGeneratedAt] = React.useState<string>("");

  // UI state
  const [error, setError] = React.useState<string | null>(null);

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

  // Filter projects based on search
  React.useEffect(() => {
    if (!projectSearch.trim()) {
      setFilteredProjects(projects);
    } else {
      const filtered = projects.filter(project =>
        project.name.toLowerCase().includes(projectSearch.toLowerCase()) ||
        project.description.toLowerCase().includes(projectSearch.toLowerCase())
      );
      setFilteredProjects(filtered);
    }
  }, [projectSearch, projects]);

  // Prepare member IDs for name resolution
  const memberIds = React.useMemo(() => {
    if (!selectedProject) return [] as string[];
    const m = selectedProject.members as any[];
    if (!Array.isArray(m) || m.length === 0) return [];
    // members can be array of strings (user_id) or objects { user_id, user_name, ... }
    return typeof m[0] === "string" ? (m as string[]) : (m as any[]).map((x) => x.user_id);
  }, [selectedProject]);

  // Resolve user names for current project's members
  const { userNames } = useUserNames(memberIds);

  // Handle project selection
  const handleProjectSelect = (project: Project) => {
    setSelectedProject(project);
    setCurrentView('users');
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

  const handleExportPdf = () => {
    window.print();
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
              <div className="font-semibold">Search Projects</div>
            </CardHeader>
            <CardContent>
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search projects by name or description..."
                  value={projectSearch}
                  onChange={(e) => setProjectSearch(e.target.value)}
                  className="pl-10"
                />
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
                  <Badge variant={project.status === 'active' ? 'default' : 'secondary'}>
                    {project.status}
                  </Badge>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-slate-600 mb-3">
                    {project.description || 'No description available'}
                  </p>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>{project.members?.length || 0} members</span>
                    <span>{project.status}</span>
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
                {selectedProject.members?.map((m) => {
                  const memberId = typeof m === "string" ? m : m.user_id;
                  const memberRole = typeof m === "string" ? "staff" : String(m.role || "staff");
                  const memberName =
                    userNames.get(memberId) ||
                    (typeof m === "string" ? memberId : (m.user_name || memberId));

                  return (
                    <Card
                      key={memberId}
                      className="cursor-pointer hover:shadow-md transition-shadow"
                      onClick={() => handleUserSelect(memberId)}
                    >
                      <CardContent className="pt-6">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-slate-200 rounded-full flex items-center justify-center">
                            <Users className="h-5 w-5 text-slate-600" />
                          </div>
                          <div>
                            <div className="font-medium">{memberName}</div>
                            <div className="text-sm text-slate-500">
                              {memberId} • {memberRole}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              {(!selectedProject.members || selectedProject.members.length === 0) && (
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
                onClick={handleBackToUsers}
                className="flex items-center gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Users
              </Button>
              <div>
                <h1 className="text-2xl font-bold">Task Performance Report</h1>
                <p className="text-sm text-slate-600">
                  User: {selectedUserName || selectedUserId} • Project: {selectedProject?.name}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                className="export-button"
                onClick={handleExportPdf}
                disabled={!metrics || tasks.length === 0}
                variant="default"
              >
                Export to PDF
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