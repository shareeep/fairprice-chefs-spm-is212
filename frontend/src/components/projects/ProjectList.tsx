import React from "react";
import { getTaskBasedMemberCount } from '@/utils/projectUtils';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Types
interface ProjectMember {
  user_id: number;
  user_name: string;
  role: "staff" | "manager" | "admin" | "hr";
  added_date: string;
}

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

interface Project {
  project_id: string;
  name: string;
  description: string;
  status: "active" | "completed" | "on_hold" | "cancelled";
  owner_id: number;
  owner_name: string;
  members: ProjectMember[];
  created_date: string;
  updated_date: string;
  tasks?: Task[];
  task_count?: number;
  member_count?: number;
}

interface ProjectListProps {
  projects: Project[];
  selectedProject: Project | null;
  onSelectProject: (project: Project) => void;
  onEditProject: (project: Project) => void;
  onCreateProject: (formData: { name: string; description: string }) => Promise<void>;
  loading?: boolean;
}

interface ProjectFormData {
  name: string;
  description: string;
  status: "active" | "completed" | "on_hold" | "cancelled";
}

export default function ProjectList({
  projects,
  selectedProject,
  onSelectProject,
  onEditProject,
  onCreateProject,
  loading = false
}: ProjectListProps) {
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  const [formData, setFormData] = React.useState<ProjectFormData>({
    name: "",
    description: "",
    status: "active"
  });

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onCreateProject({
        name: formData.name,
        description: formData.description,
      });
      setIsAddDialogOpen(false);
      setFormData({ name: "", description: "", status: "active" });
    } catch (error) {
      console.error('Failed to create project:', error);
    }
  };

  const closeDialog = () => {
    setIsAddDialogOpen(false);
    setFormData({ name: "", description: "", status: "active" });
  };

  return (
    <div className="w-80 bg-white border-r border-slate-200 flex flex-col">
      <div className="p-4 border-b border-slate-200">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-semibold text-slate-900">All Projects</h2>
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="text-slate-600 border-slate-300 hover:bg-slate-50">
                <span className="mr-1">+</span>
                New
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <form onSubmit={handleSubmit}>
                <DialogHeader>
                  <DialogTitle>Create New Project</DialogTitle>
                  <DialogDescription>
                    Start a new project to organize your work and collaborate with team members.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="name">Project Name</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Enter project name"
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Describe your project"
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="status">Status</Label>
                    <Select value={formData.status} onValueChange={(value: "active" | "completed" | "on_hold" | "cancelled") => setFormData({ ...formData, status: value })}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="on_hold">On Hold</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={closeDialog}>
                    Cancel
                  </Button>
                  <Button type="submit">Create Project</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        <p className="text-sm text-slate-600">View project details</p>
      </div>
      
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="p-4 text-center">
            <div className="text-slate-500">Loading projects...</div>
          </div>
        ) : (
          <div className="p-3 space-y-2">
            {projects.map((project) => (
              <div
                key={project.project_id}
                onClick={() => onSelectProject(project)}
                className={`group p-4 rounded-lg border cursor-pointer transition-all duration-200 ${
                  selectedProject && selectedProject.project_id === project.project_id
                    ? "bg-blue-50 border-blue-200 ring-1 ring-blue-200"
                    : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-start justify-between mb-3">
                  <h3 className="font-medium text-slate-900 text-sm leading-tight pr-2">
                    {project.name}
                  </h3>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditProject(project);
                    }}
                    className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 hover:bg-slate-100 shrink-0"
                  >
                    ✏️
                  </Button>
                </div>
                
                <div className="flex items-center gap-2 mb-3">
                  <span className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium border ring-1 ${getStatusColor(project.status)}`}>
                    {formatStatus(project.status)}
                  </span>
                </div>
                
                <p className="text-xs text-slate-600 line-clamp-2 mb-3">
                  {project.description}
                </p>
                
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{project.tasks?.length || 0} tasks</span>
                  <span>{(() => {
                    const count = getTaskBasedMemberCount(project.tasks);
                    return `${count} ${count === 1 ? 'member' : 'members'}`;
                  })()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
