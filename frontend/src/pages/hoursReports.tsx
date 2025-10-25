import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { projectsApi } from '@/services/projectsApi'
import {
  getDepartmentHoursReport,
  getProjectHoursReport,
  listReportDepartments,
} from '@/services/reportsApi'
import type { Project } from '@/types/project'
import type { DepartmentHoursReport, ProjectHoursReport } from '@/types/report'
import { toJpeg } from 'html-to-image'
import jsPDF from 'jspdf'
import { useUserMap } from '@/hooks/useUsers'
import { formatReportDate } from '@/utils/reportUtils'

const formatHours = (value: number | null | undefined): string => {
  if (value === null || value === undefined) return '0.00'
  return value.toFixed(2)
}

type ReportMode = 'project' | 'department'

export default function HoursReportsPage() {
  const [mode, setMode] = useState<ReportMode>('project')
  const [projects, setProjects] = useState<Project[]>([])
  const [departments, setDepartments] = useState<string[]>([])
  const [selectedProject, setSelectedProject] = useState<string>('')
  const [selectedDepartment, setSelectedDepartment] = useState<string>('')
  const [projectReport, setProjectReport] = useState<ProjectHoursReport | null>(null)
  const [departmentReport, setDepartmentReport] = useState<DepartmentHoursReport | null>(null)
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [exporting, setExporting] = useState<boolean>(false)
  const reportRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const loadProjects = async () => {
      setError(null)
      try {
        const response = await projectsApi.getProjects({ limit: 100 })
        setProjects(response.projects)
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Failed to load projects'
        setError(message)
      }
    }
    void loadProjects()
  }, [])

  useEffect(() => {
    const loadDepartments = async () => {
      setError(null)
      try {
        const values = await listReportDepartments()
        setDepartments(values)
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Failed to load departments'
        setError(message)
      }
    }
    void loadDepartments()
  }, [])

  const projectOptions = useMemo(() => {
    return projects
      .filter(p => p.type !== 'personal')
      .map(project => ({ value: project.project_id, label: project.name || project.project_id }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [projects])

  const personalProjectIds = useMemo(() => {
    return new Set(projects.filter(p => p.type === 'personal').map(p => p.project_id))
  }, [projects])

  const departmentOptions = useMemo(() => {
    return departments.slice().sort((a, b) => a.localeCompare(b))
  }, [departments])

  const activeReport = mode === 'project' ? projectReport : departmentReport
  const userIds = useMemo(() => (activeReport?.user_contributions || []).map(u => u.user_id), [activeReport])
  const userMap = useUserMap(userIds)

  const handleModeChange = (nextMode: ReportMode) => {
    if (mode === nextMode) return
    setMode(nextMode)
    setError(null)
    setProjectReport(null)
    setDepartmentReport(null)
    setSelectedProject('')
    setSelectedDepartment('')
  }

  const fetchProjectReport = async (projectId: string) => {
    if (!projectId) return
    setLoading(true)
    setError(null)
    try {
      const data = await getProjectHoursReport(projectId)
      setProjectReport(data)
      setDepartmentReport(null)
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Failed to load project report'
      setError(message)
      setProjectReport(null)
    } finally {
      setLoading(false)
    }
  }

  const fetchDepartmentReport = async (department: string) => {
    if (!department) return
    setLoading(true)
    setError(null)
    try {
      const data = await getDepartmentHoursReport(department)
      setDepartmentReport(data)
      setProjectReport(null)
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Failed to load department report'
      setError(message)
      setDepartmentReport(null)
    } finally {
      setLoading(false)
    }
  }

  const handleExport = async () => {
    if (!activeReport || !reportRef.current) return
    try {
      setExporting(true)
      const reportElement = reportRef.current
      const dataUrl = await toJpeg(reportElement, {
        quality: 0.95,
        backgroundColor: '#ffffff',
        pixelRatio: 2,
      })
      const pdf = new jsPDF('p', 'mm', 'a4')
      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()
      const margin = 10
      const imgProps = pdf.getImageProperties(dataUrl)
      let imgWidth = pageWidth - margin * 2
      let imgHeight = (imgProps.height * imgWidth) / imgProps.width
      const maxHeight = pageHeight - margin * 2
      if (imgHeight > maxHeight) {
        imgHeight = maxHeight
        imgWidth = (imgProps.width * imgHeight) / imgProps.height
      }
      pdf.addImage(dataUrl, 'JPEG', margin, margin, imgWidth, imgHeight)
      const now = new Date()
      const yyyy = now.getFullYear()
      const mm = String(now.getMonth() + 1).padStart(2, '0')
      const dd = String(now.getDate()).padStart(2, '0')
      const hh = String(now.getHours()).padStart(2, '0')
      const mn = String(now.getMinutes()).padStart(2, '0')
      const stamp = `${yyyy}${mm}${dd}-${hh}${mn}`
      const filename = mode === 'project'
        ? `project-hours-${projectReport?.project_id || 'report'}-${stamp}.pdf`
        : `department-hours-${departmentReport?.department || 'report'}-${stamp}.pdf`
      pdf.save(filename)
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to export report'
      setError(message)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Hours Reports</h1>
          <p className="text-sm text-slate-600">
            Generate summaries of logged hours by project or department.
          </p>
        </div>
        <Button
          onClick={handleExport}
          disabled={!activeReport || exporting}
          className="self-start sm:self-auto"
        >
          {exporting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Preparing PDF...
            </>
          ) : (
            <>
              <Download className="mr-2 h-4 w-4" />
              Export PDF
            </>
          )}
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-lg">Report filters</CardTitle>
          <div className="flex gap-2">
            <Button
              variant={mode === 'project' ? 'default' : 'outline'}
              onClick={() => handleModeChange('project')}
            >
              By Project
            </Button>
            <Button
              variant={mode === 'department' ? 'default' : 'outline'}
              onClick={() => handleModeChange('department')}
            >
              By Department
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {mode === 'project' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Project</label>
                <Select
                  value={selectedProject}
                  onValueChange={(value) => {
                    setSelectedProject(value)
                    void fetchProjectReport(value)
                  }}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Select a project" />
                  </SelectTrigger>
                  <SelectContent>
                    {projectOptions.map(option => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Department</label>
                <Select
                  value={selectedDepartment}
                  onValueChange={(value) => {
                    setSelectedDepartment(value)
                    void fetchDepartmentReport(value)
                  }}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Select a department" />
                  </SelectTrigger>
                  <SelectContent>
                    {departmentOptions.map(option => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          {error && (
            <div className="text-sm text-red-600">{error}</div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Report summary</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-10 text-slate-600">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Generating report...
            </div>
          ) : !activeReport ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Select a {mode === 'project' ? 'project' : 'department'} to view the report.
            </div>
          ) : (
            <div ref={reportRef} className="space-y-6">
              <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">
                    {mode === 'project'
                      ? projectReport?.project_name || projectReport?.project_id
                      : departmentReport?.department}
                  </h2>
                  <p className="text-sm text-slate-500">
                    {mode === 'project'
                      ? 'Total logged hours across all members in this project.'
                      : 'Total logged hours for this department with project and user breakdowns.'}
                  </p>
                  <p className="text-xs text-slate-400">Exported: {formatReportDate(new Date())}</p>
                </div>
                <Badge variant="secondary" className="text-base font-medium">
                  Total Hours: {formatHours(activeReport.total_hours)}
                </Badge>
              </div>

              {mode === 'department' && departmentReport?.project_breakdown?.length ? (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                    Hours by project
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200">
                      <thead>
                        <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                          <th className="py-2 pr-4">Project</th>
                          <th className="py-2 pr-4">Hours</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                        {departmentReport.project_breakdown
                          .filter(item => !personalProjectIds.has(item.project_id))
                          .map(item => (
                          <tr key={item.project_id}>
                            <td className="py-2 pr-4">{item.project_name || item.project_id}</td>
                            <td className="py-2 pr-4 font-medium">{formatHours(item.hours)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}

              {activeReport.user_contributions.length ? (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                    Hours by user
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200">
                      <thead>
                        <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                          <th className="py-2 pr-4">User</th>
                          <th className="py-2 pr-4">Hours</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                        {activeReport.user_contributions.map((item) => (
                          <tr key={item.user_id}>
                            <td className="py-2 pr-4">{userMap[item.user_id]?.username || item.user_id}</td>
                            <td className="py-2 pr-4 font-medium">{formatHours(item.hours)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="rounded border border-dashed border-slate-200 p-4 text-sm text-slate-500">
                  No logged hours found for this selection.
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
