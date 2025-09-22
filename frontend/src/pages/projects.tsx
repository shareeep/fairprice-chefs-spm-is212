import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNavigate } from "react-router-dom";

// Types based on your schema
interface ProjectMember {
  user_id: number;
  user_name: string;
  role: "staff" | "manager";
  added_date: string;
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
  tasks: string[];
}

// Mock data - same as home page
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
    tasks: ["TSK-001", "TSK-002", "TSK-003"]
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
    tasks: ["TSK-004", "TSK-005"]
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
    tasks: ["TSK-006"]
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
    tasks: ["TSK-007", "TSK-008"]
  }
];

export default function Projects() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>(initialProjects);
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

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active": return "text-green-700 bg-green-50 border-green-200";
      case "completed": return "text-blue-700 bg-blue-50 border-blue-200";
      case "on_hold": return "text-yellow-700 bg-yellow-50 border-yellow-200";
      case "cancelled": return "text-red-700 bg-red-50 border-red-200";
      default: return "text-gray-700 bg-gray-50 border-gray-200";
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (editingProject) {
      // Edit existing project
      setProjects(projects.map(project => 
        project.project_id === editingProject.project_id
          ? { ...project, ...formData, updated_date: new Date().toISOString() }
          : project
      ));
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

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top bar */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Button 
              variant="ghost" 
              onClick={() => navigate('/home')}
              className="text-gray-600 hover:text-gray-900"
            >
              ← Back to Home
            </Button>
            <h1 className="text-xl font-semibold text-gray-900">Projects</h1>
          </div>
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button>Add New Project</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <form onSubmit={handleSubmit}>
                <DialogHeader>
                  <DialogTitle>Add New Project</DialogTitle>
                  <DialogDescription>
                    Create a new project to organize your work and collaborate with team members.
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
      </header>

      {/* Main content */}
      <main className="p-6">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">All Projects</h2>
          <p className="text-gray-600">Manage and track your projects</p>
        </div>

        {/* Projects Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((project) => (
            <Card key={project.project_id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="text-lg mb-1">{project.name}</CardTitle>
                    <span className={`inline-block px-2 py-1 rounded-full text-xs border ${getStatusColor(project.status)}`}>
                      {project.status.replace('_', ' ')}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEditDialog(project)}
                    className="ml-2"
                  >
                    ✏️
                  </Button>
                </div>
                <CardDescription className="mt-2">
                  {project.description}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm text-gray-600">
                  <div className="flex justify-between">
                    <span>Owner:</span>
                    <span className="font-medium">{project.owner_name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Members:</span>
                    <span className="font-medium">{project.members.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tasks:</span>
                    <span className="font-medium">{project.tasks.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Created:</span>
                    <span className="font-medium">
                      {new Date(project.created_date).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {projects.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg mb-4">No projects found</p>
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button>Create Your First Project</Button>
              </DialogTrigger>
            </Dialog>
          </div>
        )}
      </main>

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
