import React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Project {
  project_id: string;
  name: string;
  description: string;
  status: "active" | "completed" | "on_hold" | "cancelled";
  owner_id: number;
  owner_name: string;
  members: Array<{
    user_id: number;
    user_name: string;
    role: string;
    added_date: string;
  }>;
  created_date: string;
  updated_date: string;
  tasks?: Array<{
    task_id: string;
    title: string;
    status: string;
  }>;
  task_count?: number;
  member_count?: number;
}

interface ProjectFormData {
  name: string;
  description: string;
  status: "active" | "completed" | "on_hold" | "cancelled";
}

interface EditProjectDialogProps {
  project: Project | null;
  onClose: () => void;
  onSubmit: (projectId: string, updates: { name?: string; description?: string }) => Promise<void>;
}

export default function EditProjectDialog({ project, onClose, onSubmit }: EditProjectDialogProps) {
  const [formData, setFormData] = React.useState<ProjectFormData>({
    name: "",
    description: "",
    status: "active"
  });

  React.useEffect(() => {
    if (project) {
      setFormData({
        name: project.name,
        description: project.description,
        status: project.status
      });
    }
  }, [project]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project) return;
    
    try {
      await onSubmit(project.project_id, {
        name: formData.name,
        description: formData.description,
      });
      onClose();
    } catch (error) {
      console.error('Failed to update project:', error);
    }
  };

  const handleClose = () => {
    setFormData({ name: "", description: "", status: "active" });
    onClose();
  };

  return (
    <Dialog open={!!project} onOpenChange={onClose}>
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
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit">Update Project</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
