import { supabase } from '@/lib/supabase'
import { getServiceUrl } from '@/services/apiRoutes'

// Prefer explicit base in DEV to avoid proxy setup issues
const TIMESHEETS_API_BASE_URL =
  import.meta.env.DEV ? 'http://localhost:5705' : getServiceUrl('timesheets')

// Types (kept local for now; can be moved to @/types/timesheet later)
export interface Timesheet {
  user_id: string
  project_id: string
  project_name?: string
  hours: number
  department?: string
  team?: string
  created_date?: string
  updated_date?: string
  created_by?: string
  updated_by?: string
}

type ApiError = {
  code?: string
  message?: string
}

type ApiEnvelope<T> = {
  success: boolean
  data?: T
  message?: string
  error?: ApiError
}

// Utility guards
function isEnvelope<T>(v: unknown): v is ApiEnvelope<T> {
  return typeof v === 'object' && v !== null && 'success' in (v as Record<string, unknown>)
}

class TimesheetApiService {
  private base = TIMESHEETS_API_BASE_URL

  private async getHeaders(): Promise<Record<string, string>> {
    const { data: { session } } = await supabase.auth.getSession()
    const token = session?.access_token
    if (!token) throw new Error('Authentication required. Please log in.')
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    }
  }

  private async handleResponse<T>(response: Response): Promise<T> {
    if (!response.ok) {
      let message = `HTTP ${response.status}`
      try {
        const body = await response.json()
        if (isEnvelope<unknown>(body) && body.error?.message) {
          message = body.error.message
        } else if (typeof body?.error === 'string') {
          message = body.error
        }
      } catch { /* ignore parse errors */ }
      throw new Error(message)
    }

    // Parse and unwrap envelope
    const json = await response.json().catch(() => ({}))
    if (isEnvelope<T>(json)) {
      if (json.success === false) throw new Error(json.error?.message || 'Request failed')
      return (json.data as T)
    }
    return json as T
  }

  // GET /api/timesheets
  async list(): Promise<Timesheet[]> {
    const resp = await fetch(`${this.base}/api/timesheets`, {
      method: 'GET',
      headers: await this.getHeaders(),
    })
    return this.handleResponse<Timesheet[]>(resp)
  }

  // GET /api/timesheets/project/:id
  async getByProject(projectId: string): Promise<Timesheet> {
    const resp = await fetch(`${this.base}/api/timesheets/project/${projectId}`, {
      method: 'GET',
      headers: await this.getHeaders(),
    })
    return this.handleResponse<Timesheet>(resp)
  }

  // POST /api/timesheets { project_id, hours }
  async upsert(projectId: string, hours: number): Promise<Timesheet> {
    const resp = await fetch(`${this.base}/api/timesheets`, {
      method: 'POST',
      headers: await this.getHeaders(),
      body: JSON.stringify({ project_id: projectId, hours }),
    })
    // Envelope returns {success, message, data}; unwrap to Timesheet
    const data = await this.handleResponse<{ user_id: string } | Timesheet | { [k: string]: unknown }>(resp)
    // If backend returns envelope data as object with keys
    return data as Timesheet
  }

  // GET /api/timesheets/all?project_id=&department=&team=  (HR/Manager)
  async listAll(filters?: { project_id?: string; department?: string; team?: string }): Promise<Timesheet[]> {
    const qs = new URLSearchParams()
    if (filters?.project_id) qs.set('project_id', filters.project_id)
    if (filters?.department) qs.set('department', filters.department)
    if (filters?.team) qs.set('team', filters.team)
    const url = `${this.base}/api/timesheets/all${qs.toString() ? `?${qs.toString()}` : ''}`
    const resp = await fetch(url, {
      method: 'GET',
      headers: await this.getHeaders(),
    })
    return this.handleResponse<Timesheet[]>(resp)
  }
}

export const timesheetApi = new TimesheetApiService()
export default timesheetApi