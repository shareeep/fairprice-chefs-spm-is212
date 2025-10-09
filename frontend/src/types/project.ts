// Type definitions for projects and related entities
export interface ProjectMember {
  user_id: string; // Changed to string for Supabase UUID compatibility
  user_name: string;
  role: "staff" | "manager" | "admin" | "hr";
  added_date: string;
}

export interface Task {
  _id?: string; // MongoDB ObjectId (optional for new tasks)
  taskId: string; // Our task ID (TSK-XXXXXX)
  title: string;
  description: string;
  status: "to_do" | "in_progress" | "done" | "blocked";
  priority: number | string; // Supports 1–10 (preferred) or legacy strings ("Low" | "Medium" | "High" | "Urgent")
  creatorId: string; // User ID who created the task
  ownerId: string; // User ID who owns the task
  assigned_users: string[]; // Array of assigned user IDs
  tags?: string; // Tags (optional)
  project: string; // Project ID this task belongs to
  due_date?: string; // Due date in DD-MM-YYYY format
  created_date: string; // Creation date
  datetime_created?: string; // ISO datetime when created (from their backend)
  // Recurring task fields
  is_recurring?: boolean;
  recurrence_interval_days?: number;
  recurring_series_id?: string;
  recurring_parent_id?: string;
}

export interface Project {
  project_id: string;
  name: string;
  description: string;
  status: "active" | "completed" | "on_hold" | "cancelled";
  owner_id: string; // Changed to string for Supabase UUID compatibility
  owner_name: string;
  type: "regular" | "personal"; // Project type for RBAC and deletion logic
  // members may be an array of ProjectMember objects (backend) or an array of user_id strings (simplified mocks)
  members: ProjectMember[] | string[];
  created_date: string;
  updated_date: string;
  deleted: boolean; // Soft delete flag
  deletion_date?: string; // When project was deleted (optional)
  permanent_deletion_date?: string; // 30 days from deletion_date (optional)
  created_by: string; // User ID who created the project
  updated_by: string; // User ID who last updated the project
  tasks?: Task[]; // Optional as it may not be included in list responses
  task_count?: number; // For summary info (computed)
  member_count?: number; // For summary info (computed)
}

// WebSocket message types
export interface WebSocketMessage {
  type: 'project_created' | 'project_updated' | 'project_deleted' | 'task_created' | 'task_updated' | 'task_deleted';
  data: Project | Task | { project_id: string; task: Task } | { project: Project };
  timestamp: string;
}

export interface TaskCreateMessage {
  type: 'task_created';
  data: {
    project_id: string;
    task: Task;
  };
  timestamp: string;
}

export interface ProjectUpdateMessage {
  type: 'project_updated';
  data: {
    project: Project;
  };
  timestamp: string;
}
