import { useEffect, useMemo, useState, useCallback } from "react"
import type { Project } from "@/types/project"
import projectsApi from "@/services/projectsApi"
import { timesheetApi, type Timesheet } from "@/services/timesheetApi"
import { useAuth } from "@/hooks/useAuth"
import { Card } from "@/components/ui/card"

type Row = {
  project: Project
  timesheet?: Timesheet | null
  hoursInput: string // user input field
  saving: boolean
  error?: string | null
  savedAt?: string
}

// Utility
const formatDate = (iso?: string) => {
  if (!iso) return "-"
  try {
    return new Date(iso).toLocaleString()
  } catch {
    return iso
  }
}

export default function TimesheetPage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState<Row[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [filter, setFilter] = useState("")

  // Load all projects the user can access AND can log hours for
  const loadAllProjects = useCallback(async (): Promise<Project[]> => {
    // Probe total
    const perPage = 100
    let total = 0
    try {
      const probe = await projectsApi.getProjects({ page: 1, limit: 1 })
      total = Math.max(0, probe.pagination?.total ?? 0)
    } catch {
      total = 0
    }
    // Fetch all pages
    const totalPages = Math.max(1, Math.ceil(total / perPage))
    const all: Project[] = []
    for (let p = 1; p <= totalPages; p++) {
      try {
        const resp = await projectsApi.getProjects({ page: p, limit: perPage })
        if (Array.isArray(resp.projects)) {
          all.push(...resp.projects)
        }
      } catch {
        // continue best-effort
      }
    }
    // De-dup by project_id and filter out personal projects
    const map = new Map(all.map(p => [p.project_id, p]))
    let list = Array.from(map.values()).filter(p => p.type !== 'personal')
    
    // For timesheet, only show projects where the user is a member or has tasks
    // This ensures users (including HR) only see projects they can actually log hours for
    if (user?.id) {
      list = list.filter(project => {
        // User is the owner
        if (project.owner_id === user.id) {
          return true
        }
        // User is in the members list
        const members = project.members || []
        const isMember = members.some(m => {
          if (typeof m === 'string') return m === user.id
          if (typeof m === 'object' && m !== null) return m.user_id === user.id
          return false
        })
        if (isMember) {
          return true
        }
        // Note: We can't check task membership from frontend without additional API calls
        // The backend will still enforce access when saving, providing an additional safety check
        return false
      })
    }
    
    // sort by name asc for stable UI
    list.sort((a, b) => a.name.localeCompare(b.name))
    return list
  }, [user?.id])

  // Load timesheets for projects (best-effort, don't block UI entirely)
  const hydrateTimesheets = useCallback(async (projects: Project[]) => {
    setRows(projects.map(p => ({
      project: p,
      timesheet: undefined,
      hoursInput: "",
      saving: false,
      error: null
    })))
    // Batch fetch timesheets
    const batchSize = 20
    for (let i = 0; i < projects.length; i += batchSize) {
      const batch = projects.slice(i, i + batchSize)
      const results = await Promise.allSettled(
        batch.map(p => timesheetApi.getByProject(p.project_id))
      )
      setRows(prev => {
        const byId = new Map(prev.map(r => [r.project.project_id, r]))
        results.forEach((res, idx) => {
          const proj = batch[idx]
          const current = byId.get(proj.project_id)
          if (!current) return
          if (res.status === "fulfilled") {
            const ts = res.value
            byId.set(proj.project_id, {
              ...current,
              timesheet: ts,
              hoursInput: (typeof ts.hours === "number" ? String(ts.hours) : "")
            })
          } else {
            // Not found or error — leave blank (user can set)
            byId.set(proj.project_id, {
              ...current,
              timesheet: null,
              hoursInput: ""
            })
          }
        })
        return Array.from(byId.values())
      })
    }
  }, [])

  useEffect(() => {
    let mounted = true
    ;(async () => {
      try {
        setLoading(true)
        setLoadError(null)
        const list = await loadAllProjects()
        if (!mounted) return
        await hydrateTimesheets(list)
      } catch (e) {
        if (!mounted) return
        setLoadError(e instanceof Error ? e.message : "Failed to load projects")
      } finally {
        if (mounted) setLoading(false)
      }
    })()
    return () => { mounted = false }
  }, [loadAllProjects, hydrateTimesheets])

  const filteredRows = useMemo(() => {
    if (!filter.trim()) return rows
    const q = filter.trim().toLowerCase()
    return rows.filter(r =>
      r.project.name.toLowerCase().includes(q) ||
      r.project.project_id.toLowerCase().includes(q)
    )
  }, [rows, filter])

  const onChangeHours = (projectId: string, value: string) => {
    setRows(prev => prev.map(r => r.project.project_id === projectId ? { ...r, hoursInput: value, error: null } : r))
  }

  const onSave = async (projectId: string) => {
    setRows(prev => prev.map(r => r.project.project_id === projectId ? { ...r, saving: true, error: null } : r))
    const row = rows.find(r => r.project.project_id === projectId)
    if (!row) return
    const raw = row.hoursInput.trim()
    const num = Number(raw)
    if (!raw.length || Number.isNaN(num) || !Number.isFinite(num) || num < 0) {
      setRows(prev => prev.map(r =>
        r.project.project_id === projectId
          ? { ...r, saving: false, error: "Enter a non-negative number" }
          : r
      ))
      return
    }
    try {
      const ts = await timesheetApi.upsert(projectId, num)
      setRows(prev => prev.map(r =>
        r.project.project_id === projectId
          ? {
              ...r,
              saving: false,
              error: null,
              timesheet: ts,
              hoursInput: String(ts.hours ?? num),
              savedAt: new Date().toISOString()
            }
          : r
      ))
    } catch (e) {
      setRows(prev => prev.map(r =>
        r.project.project_id === projectId
          ? { ...r, saving: false, error: e instanceof Error ? e.message : "Failed to save" }
          : r
      ))
    }
  }

  if (!user) {
    return (
      <div className="p-6">
        <div className="text-slate-700">Please log in to view your timesheet.</div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="p-4 sm:p-6">
        <Card className="p-4 sm:p-6 shadow-soft">
          <div className="h-6 w-40 bg-slate-200 rounded mb-4 animate-pulse" />
          <div className="h-10 w-full bg-slate-100 rounded mb-6 animate-pulse" />
          {[...Array(6)].map((_, i) => (
            <div key={i} className="grid grid-cols-12 gap-3 py-3 border-b border-slate-100">
              <div className="col-span-6 h-5 bg-slate-100 rounded" />
              <div className="col-span-2 h-8 bg-slate-100 rounded" />
              <div className="col-span-2 h-5 bg-slate-100 rounded" />
              <div className="col-span-2 h-8 bg-slate-100 rounded" />
            </div>
          ))}
        </Card>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="p-6">
        <Card className="p-6 shadow-soft">
          <div className="text-red-600 font-medium mb-2">Failed to load timesheet</div>
          <div className="text-slate-700 mb-4">{loadError}</div>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Retry
          </button>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-dvh">
      <main className="mx-auto w-full max-w-7xl p-4 sm:p-6">
        <Card className="shadow-soft overflow-hidden">
          <div className="border-b border-slate-200 p-4 sm:p-6 bg-white">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Timesheet</h1>
            <p className="text-slate-600 mt-1 text-sm">
              Log total hours you've spent per project. You can update anytime.
            </p>
            <div className="mt-4">
              <input
                value={filter}
                onChange={e => setFilter(e.target.value)}
                placeholder="Filter by project name or ID..."
                className="w-full sm:w-96 border border-slate-300 rounded px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>
          </div>

          <div className="p-3 sm:p-6 bg-slate-50">
            {filteredRows.length === 0 ? (
              <div className="text-slate-600 text-sm">No projects found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full bg-white border border-slate-200 rounded">
                  <thead className="bg-slate-100">
                    <tr className="text-left text-slate-700 text-sm">
                      <th className="px-3 py-3 w-[40%]">Project</th>
                      <th className="px-3 py-3 w-[15%]">Hours</th>
                      <th className="px-3 py-3 w-[15%]">Department</th>
                      <th className="px-3 py-3 w-[15%]">Team</th>
                      <th className="px-3 py-3 w-[15%]">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.map(r => {
                      const ts = r.timesheet || undefined
                      const hasChanged = (() => {
                        const current = r.hoursInput.trim()
                        if (!current.length) return false
                        const num = Number(current)
                        if (Number.isNaN(num)) return false
                        return typeof ts?.hours === "number" ? ts.hours !== num : current.length > 0
                      })()
                      return (
                        <tr key={r.project.project_id} className="border-t border-slate-200 text-sm">
                          <td className="px-3 py-3">
                            <div className="font-medium text-slate-900">{r.project.name}</div>
                            <div className="text-slate-500 text-xs">{r.project.project_id}</div>
                          </td>
                          <td className="px-3 py-3">
                            <input
                              inputMode="decimal"
                              pattern="[0-9]*"
                              value={r.hoursInput}
                              onChange={(e) => onChangeHours(r.project.project_id, e.target.value)}
                              placeholder={typeof ts?.hours === "number" ? String(ts.hours) : "0"}
                              className="w-28 border border-slate-300 rounded px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-blue-200"
                            />
                            <div className="text-[11px] text-slate-500 mt-1">
                              Last updated: {formatDate(ts?.updated_date || ts?.created_date)}
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="text-slate-700">{ts?.department || "-"}</div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="text-slate-700">{ts?.team || "-"}</div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => onSave(r.project.project_id)}
                                disabled={r.saving || !hasChanged}
                                className={`px-3 py-1.5 rounded text-white text-sm ${
                                  r.saving || !hasChanged
                                    ? "bg-slate-300 cursor-not-allowed"
                                    : "bg-blue-600 hover:bg-blue-700"
                                }`}
                                title={!hasChanged ? "No changes to save" : "Save hours"}
                              >
                                {r.saving ? "Saving..." : "Save"}
                              </button>
                              {r.error && (
                                <span className="text-red-600 text-xs">{r.error}</span>
                              )}
                              {!r.error && r.savedAt && (
                                <span className="text-green-600 text-xs">Saved</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Card>
      </main>
    </div>
  )
}