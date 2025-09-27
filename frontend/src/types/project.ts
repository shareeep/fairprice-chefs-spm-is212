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
  members: ProjectMember[];
  created_date: string;
  updated_date: string;
  tasks?: Task[]; // Optional as it may not be included in list responses
  task_count?: number; // For summary info
  member_count?: number; // For summary info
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
