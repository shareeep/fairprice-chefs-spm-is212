import React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { UserName } from "./UserName";

// Types (duplicated for now - we'll clean this up later)
interface Task {
  task_id: string;
  title: string;
  description: string;
  status: "todo" | "in_progress" | "done" | "blocked";
  priority: "low" | "medium" | "high" | "urgent";
  assignee?: string;
  due_date?: string;
  created_date: string;
}

interface ProjectMember {
  user_id: number;
  user_name: string;
  role: "staff" | "manager" | "admin" | "hr";
  added_date: string;
}

interface Project {
  project_id: string;
  name: string;
  description: string;
  status: "active" | "completed" | "on_hold" | "cancelled";
  owner_id: number;
  owner_name: string;
  type?: "regular" | "personal";
  members: ProjectMember[];
  created_date: string;
  updated_date: string;
  tasks?: Task[];
  task_count?: number;
  member_count?: number;
}

interface ProjectDetailsProps {
  project: Project;
  onEditProject: (project: Project) => void;
  onAddTask: () => void;
}

export default function ProjectDetails({ project, onEditProject, onAddTask }: ProjectDetailsProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case "active": return "text-emerald-700 bg-emerald-50 border-emerald-200 ring-emerald-600/20";
      case "completed": return "text-blue-700 bg-blue-50 border-blue-200 ring-blue-600/20";
      case "on_hold": return "text-amber-700 bg-amber-50 border-amber-200 ring-amber-600/20";
      case "cancelled": return "text-red-700 bg-red-50 border-red-200 ring-red-600/20";
      default: return "text-slate-700 bg-slate-50 border-slate-200 ring-slate-600/20";
    }
  };

  const formatStatus = (status: string) => {
    switch (status) {
      case "on_hold": return "On Hold";
      case "active": return "Active";
      case "completed": return "Completed";
      case "cancelled": return "Cancelled";
      default: return status.charAt(0).toUpperCase() + status.slice(1);
    }
  };

  const formatTaskStatus = (status: string) => {
    switch (status) {
      case "in_progress": return "In Progress";
      case "todo": return "To Do";
      case "done": return "Done";
      case "blocked": return "Blocked";
      default: return status.charAt(0).toUpperCase() + status.slice(1);
    }
  };

  const getTaskStatusColor = (status: string) => {
    switch (status) {
      case "todo": return "text-slate-600 bg-slate-100";
      case "in_progress": return "text-blue-600 bg-blue-100";
      case "done": return "text-green-600 bg-green-100";
      case "blocked": return "text-red-600 bg-red-100";
      default: return "text-slate-600 bg-slate-100";
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "urgent": return "text-red-600 border-red-200 bg-red-50";
      case "high": return "text-orange-600 border-orange-200 bg-orange-50";
      case "medium": return "text-yellow-600 border-yellow-200 bg-yellow-50";
      case "low": return "text-green-600 border-green-200 bg-green-50";
      default: return "text-slate-600 border-slate-200 bg-slate-50";
    }
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6">
        {/* Project Header */}
        <div className="mb-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 mb-2">
                {project.name}
              </h1>
              <p className="text-slate-600 mb-3">
                {project.description}
              </p>
              <div className="flex items-center gap-4">
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border ring-1 ${getStatusColor(project.status)}`}>
                  {formatStatus(project.status)}
                </span>
                <span className="text-sm text-slate-600">
                  Owner: <UserName userId={String(project.owner_id)} className="font-medium" />
                </span>
                <span className="text-sm text-slate-600">
                  Created: {new Date(project.created_date).toLocaleDateString()}
                </span>
              </div>
            </div>
            <Button
              variant="outline"
              onClick={() => onEditProject(project)}
              className="text-slate-600 border-slate-300"
            >
              Edit Project
            </Button>
          </div>

          {/* Project Stats */}
          <div className={`grid ${project.type === "personal" ? 'grid-cols-3' : 'grid-cols-4'} gap-4`}>
            <Card className="p-4">
              <div className="text-2xl font-bold text-slate-900">
                {project.tasks?.length || 0}
              </div>
              <div className="text-sm text-slate-600">Total Tasks</div>
            </Card>
            <Card className="p-4">
              <div className="text-2xl font-bold text-green-600">
                {project.tasks?.filter(t => t.status === "done").length || 0}
              </div>
              <div className="text-sm text-slate-600">Completed</div>
            </Card>
            <Card className="p-4">
              <div className="text-2xl font-bold text-blue-600">
                {project.tasks?.filter(t => t.status === "in_progress").length || 0}
              </div>
              <div className="text-sm text-slate-600">In Progress</div>
            </Card>
            {project.type !== "personal" && (
              <Card className="p-4">
                <div className="text-2xl font-bold text-slate-900">
                    {Math.max(1, project.members?.length || 0)}
                  </div>
                  <div className="text-sm text-slate-600">{Math.max(1, project.members?.length || 0) === 1 ? 'Team Member' : 'Team Members'}</div>
              </Card>
            )}
          </div>
        </div>

        {/* Tasks Section */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900">Tasks</h2>
            <Button 
              size="sm" 
              className="bg-blue-600 hover:bg-blue-700"
              onClick={onAddTask}
            >
              <span className="mr-1">+</span>
              Add Task
            </Button>
          </div>

          {project.tasks && project.tasks.length > 0 ? (
            <div className="space-y-3">
              {project.tasks.map((task) => (
                <Card key={task.task_id} className="p-4 hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-medium text-slate-900">{task.title}</h3>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getTaskStatusColor(task.status)}`}>
                          {formatTaskStatus(task.status)}
                        </span>
                        <span className={`px-2 py-1 rounded border text-xs font-medium ${getPriorityColor(task.priority)}`}>
                          {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 mb-2">{task.description}</p>
                      <div className="flex items-center gap-4 text-xs text-slate-500">
                        {task.assignee && (
                          <span>Assigned to: <span className="font-medium">{task.assignee}</span></span>
                        )}
                        {task.due_date && (
                          <span>Due: {new Date(task.due_date).toLocaleDateString()}</span>
                        )}
                        <span>Created: {new Date(task.created_date).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" className="text-slate-400 hover:text-slate-600">
                      ⋮
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="p-8 text-center">
              <div className="text-slate-400 mb-2">📋</div>
              <h3 className="font-medium text-slate-900 mb-1">No tasks yet</h3>
              <p className="text-sm text-slate-600 mb-4">Start by adding your first task to this project</p>
              <Button 
                size="sm" 
                className="bg-blue-600 hover:bg-blue-700"
                onClick={onAddTask}
              >
                <span className="mr-1">+</span>
                Add Task
              </Button>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
