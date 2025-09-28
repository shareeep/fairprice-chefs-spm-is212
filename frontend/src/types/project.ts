// Type definitions for projects and related entities
export interface ProjectMember {
  user_id: string; // Changed to string for Supabase UUID compatibility
  user_name: string;
  role: "staff" | "manager" | "admin" | "hr";
  added_date: string;
}

export interface Task {
  task_id: string;
  title: string;
  description: string;
  status: "todo" | "in_progress" | "done" | "blocked";
  priority: "low" | "medium" | "high" | "urgent";
  assignee?: string;
  due_date?: string;
  created_date: string;
}

export interface Project {
  project_id: string;
  name: string;
  description: string;
  status: "active" | "completed" | "on_hold" | "cancelled";
  owner_id: string; // Changed to string for Supabase UUID compatibility
  owner_name: string;
  type: "regular" | "personal"; // Project type for RBAC and deletion logic
  members: ProjectMember[];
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
