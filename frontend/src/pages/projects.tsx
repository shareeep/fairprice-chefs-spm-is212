import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Types based on your schema
interface ProjectMember {
  user_id: number;
  user_name: string;
  role: "staff" | "manager";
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
  tasks: Task[];
}

// Mock data - enhanced with detailed tasks
const initialProjects: Project[] = [
  {
    project_id: "PRJ-A1B2C3",
    name: "Website Redesign",
    description: "Complete overhaul of company website with modern design and improved user experience",
    status: "active",
    owner_id: 1,
    owner_name: "John Doe",
    members: [
      { user_id: 2, user_name: "Jane Smith", role: "staff", added_date: "2025-09-15T00:00:00Z" },
      { user_id: 3, user_name: "Bob Wilson", role: "staff", added_date: "2025-09-16T00:00:00Z" }
    ],
    created_date: "2025-09-15T00:00:00Z",
    updated_date: "2025-09-22T00:00:00Z",
    tasks: [
      {
        task_id: "TSK-001",
        title: "Design homepage mockup",
        description: "Create wireframes and mockups for the new homepage design",
        status: "in_progress",
        priority: "high",
        assignee: "Jane Smith",
        due_date: "2025-09-25T00:00:00Z",
        created_date: "2025-09-15T00:00:00Z"
      },
      {
        task_id: "TSK-002", 
        title: "Implement responsive navigation",
        description: "Build mobile-first navigation component with accessibility features",
        status: "todo",
        priority: "medium",
        assignee: "Bob Wilson",
        due_date: "2025-09-28T00:00:00Z",
        created_date: "2025-09-16T00:00:00Z"
      },
      {
        task_id: "TSK-003",
        title: "Content audit and migration",
        description: "Review existing content and migrate to new structure",
        status: "done",
        priority: "medium",
        assignee: "John Doe",
        created_date: "2025-09-17T00:00:00Z"
      }
    ]
  },
  {
    project_id: "PRJ-D4E5F6",
    name: "Mobile App Development", 
    description: "Native mobile app for iOS and Android platforms with full feature parity",
    status: "active",
    owner_id: 4,
    owner_name: "Alice Johnson",
    members: [
      { user_id: 5, user_name: "Charlie Brown", role: "staff", added_date: "2025-09-10T00:00:00Z" }
    ],
    created_date: "2025-09-10T00:00:00Z",
    updated_date: "2025-09-21T00:00:00Z",
    tasks: [
      {
        task_id: "TSK-004",
        title: "Setup React Native project",
        description: "Initialize React Native project with required dependencies",
        status: "done",
        priority: "high",
        assignee: "Charlie Brown",
        created_date: "2025-09-10T00:00:00Z"
      },
      {
        task_id: "TSK-005",
        title: "Implement user authentication",
        description: "Build login and registration screens with backend integration",
        status: "in_progress",
        priority: "high",
        assignee: "Alice Johnson",
        due_date: "2025-09-26T00:00:00Z",
        created_date: "2025-09-12T00:00:00Z"
      }
    ]
  },
  {
    project_id: "PRJ-G7H8I9",
    name: "Data Migration",
    description: "Migrate legacy data to new system while ensuring data integrity and minimal downtime",
    status: "on_hold",
    owner_id: 1,
    owner_name: "John Doe",
    members: [],
    created_date: "2025-09-05T00:00:00Z",
    updated_date: "2025-09-20T00:00:00Z",
    tasks: [
      {
        task_id: "TSK-006",
        title: "Database schema analysis",
        description: "Analyze legacy database structure and plan migration strategy",
        status: "blocked",
        priority: "urgent",
        assignee: "John Doe",
        created_date: "2025-09-05T00:00:00Z"
      }
    ]
  },
  {
    project_id: "PRJ-J1K2L3",
    name: "API Integration",
    description: "Integrate third-party APIs for enhanced functionality",
    status: "completed",
    owner_id: 4,
    owner_name: "Alice Johnson",
    members: [
      { user_id: 2, user_name: "Jane Smith", role: "staff", added_date: "2025-08-15T00:00:00Z" }
    ],
    created_date: "2025-08-15T00:00:00Z",
    updated_date: "2025-09-01T00:00:00Z",
    tasks: [
      {
        task_id: "TSK-007",
        title: "Payment gateway integration",
        description: "Integrate Stripe payment processing",
        status: "done",
        priority: "high",
        assignee: "Alice Johnson",
        created_date: "2025-08-15T00:00:00Z"
      },
      {
        task_id: "TSK-008",
        title: "Email service integration",
        description: "Setup SendGrid for transactional emails",
        status: "done",
        priority: "medium",
        assignee: "Jane Smith",
        created_date: "2025-08-20T00:00:00Z"
      }
    ]
  }
];

export default function Projects() {
  const [searchParams] = useSearchParams();
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [selectedProject, setSelectedProject] = useState<Project>(initialProjects[0]);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [formData, setFormData] = useState<{
    name: string;
    description: string;
    status: "active" | "completed" | "on_hold" | "cancelled";
  }>({
    name: "",
    description: "",
    status: "active"
  });

  // Handle URL parameter to pre-select project
  useEffect(() => {
    const selectedProjectId = searchParams.get('selected');
    if (selectedProjectId) {
      const project = projects.find(p => p.project_id === selectedProjectId);
      if (project) {
        setSelectedProject(project);
      }
    }
  }, [searchParams, projects]);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (editingProject) {
      // Edit existing project
      const updatedProjects = projects.map(project => 
        project.project_id === editingProject.project_id
          ? { ...project, ...formData, updated_date: new Date().toISOString() }
          : project
      );
      setProjects(updatedProjects);
      // Update selected project if it was the one being edited
      if (selectedProject.project_id === editingProject.project_id) {
        setSelectedProject({ ...selectedProject, ...formData, updated_date: new Date().toISOString() });
      }
      setEditingProject(null);
    } else {
      // Add new project
      const newProject: Project = {
        project_id: `PRJ-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
        name: formData.name,
        description: formData.description,
        status: formData.status,
        owner_id: 1, // Mock current user
        owner_name: "Current User",
        members: [],
        created_date: new Date().toISOString(),
        updated_date: new Date().toISOString(),
        tasks: []
      };
      setProjects([newProject, ...projects]);
      setSelectedProject(newProject);
      setIsAddDialogOpen(false);
    }
    
    setFormData({ name: "", description: "", status: "active" });
  };

  const openEditDialog = (project: Project) => {
    setEditingProject(project);
    setFormData({
      name: project.name,
      description: project.description,
      status: project.status
    });
  };

  const closeDialog = () => {
    setIsAddDialogOpen(false);
    setEditingProject(null);
    setFormData({ name: "", description: "", status: "active" });
  };

  const selectProject = (project: Project) => {
    setSelectedProject(project);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Main Layout - Jira-like */}
      <div className="flex h-[calc(100vh-64px)]">{/* Adjusted for navigation height */}
        {/* Left Sidebar - Project List */}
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
            <p className="text-sm text-slate-600">Select a project to view details</p>
          </div>
          
          <div className="flex-1 overflow-y-auto">
            <div className="p-3 space-y-2">
              {projects.map((project) => (
                <div
                  key={project.project_id}
                  onClick={() => selectProject(project)}
                  className={`group p-4 rounded-lg border cursor-pointer transition-all duration-200 ${
                    selectedProject.project_id === project.project_id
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
                        openEditDialog(project);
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
                    <span>{project.tasks.length} tasks</span>
                    <span>{project.members.length} members</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Main Content - Selected Project Details */}
        <div className="flex-1 overflow-y-auto">
          {selectedProject ? (
            <div className="p-6">
              {/* Project Header */}
              <div className="mb-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h1 className="text-2xl font-bold text-slate-900 mb-2">
                      {selectedProject.name}
                    </h1>
                    <p className="text-slate-600 mb-3">
                      {selectedProject.description}
                    </p>
                    <div className="flex items-center gap-4">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border ring-1 ${getStatusColor(selectedProject.status)}`}>
                        {formatStatus(selectedProject.status)}
                      </span>
                      <span className="text-sm text-slate-600">
                        Owner: <span className="font-medium">{selectedProject.owner_name}</span>
                      </span>
                      <span className="text-sm text-slate-600">
                        Created: {new Date(selectedProject.created_date).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => openEditDialog(selectedProject)}
                    className="text-slate-600 border-slate-300"
                  >
                    Edit Project
                  </Button>
                </div>

                {/* Project Stats */}
                <div className="grid grid-cols-4 gap-4">
                  <Card className="p-4">
                    <div className="text-2xl font-bold text-slate-900">
                      {selectedProject.tasks.length}
                    </div>
                    <div className="text-sm text-slate-600">Total Tasks</div>
                  </Card>
                  <Card className="p-4">
                    <div className="text-2xl font-bold text-green-600">
                      {selectedProject.tasks.filter(t => t.status === "done").length}
                    </div>
                    <div className="text-sm text-slate-600">Completed</div>
                  </Card>
                  <Card className="p-4">
                    <div className="text-2xl font-bold text-blue-600">
                      {selectedProject.tasks.filter(t => t.status === "in_progress").length}
                    </div>
                    <div className="text-sm text-slate-600">In Progress</div>
                  </Card>
                  <Card className="p-4">
                    <div className="text-2xl font-bold text-slate-900">
                      {selectedProject.members.length}
                    </div>
                    <div className="text-sm text-slate-600">Team Members</div>
                  </Card>
                </div>
              </div>

              {/* Tasks Section */}
              <div className="mb-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-slate-900">Tasks</h2>
                  <Button size="sm" className="bg-blue-600 hover:bg-blue-700">
                    <span className="mr-1">+</span>
                    Add Task
                  </Button>
                </div>

                {selectedProject.tasks.length > 0 ? (
                  <div className="space-y-3">
                    {selectedProject.tasks.map((task) => (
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
                    <Button size="sm" className="bg-blue-600 hover:bg-blue-700">
                      <span className="mr-1">+</span>
                      Add Task
                    </Button>
                  </Card>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <div className="text-slate-400 text-4xl mb-4">📁</div>
                <h2 className="text-xl font-semibold text-slate-900 mb-2">Select a Project</h2>
                <p className="text-slate-600">Choose a project from the sidebar to view its details</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Edit Project Dialog */}
      <Dialog open={!!editingProject} onOpenChange={() => setEditingProject(null)}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>Edit Project</DialogTitle>
              <DialogDescription>
                Update project details and settings.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-name">Project Name</Label>
                <Input
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter project name"
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-description">Description</Label>
                <Textarea
                  id="edit-description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe your project"
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-status">Status</Label>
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
              <Button type="submit">Update Project</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
