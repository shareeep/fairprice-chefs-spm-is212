import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { memberHasTasks, canDeleteMember, getDeleteBlockReason } from "@/utils/projectUtils";

interface ProjectMember {
  user_id: string;
  user_name: string;
  role: string;
  added_date: string;
}

interface Project {
  project_id: string;
  name: string;
  description: string;
  status: "active" | "completed" | "on_hold" | "cancelled";
  owner_id: string;
  owner_name: string;
  members: ProjectMember[];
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
  onRemoveMember?: (projectId: string, memberId: string) => Promise<void>;
}

export default function EditProjectDialog({ 
  project, 
  onClose, 
  onSubmit,
  onRemoveMember,
}: EditProjectDialogProps) {
  const [formData, setFormData] = React.useState<ProjectFormData>({
    name: "",
    description: "",
    status: "active"
  });
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const { user } = useAuth();

  React.useEffect(() => {
    if (project) {
      setFormData({
        name: project.name,
        description: project.description,
        status: project.status
      });
      setRemoveError(null);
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

  const handleRemoveMember = async (memberId: string) => {
    if (!project || !onRemoveMember) return;

    setRemovingMemberId(memberId);
    setRemoveError(null);

    try {
      await onRemoveMember(project.project_id, memberId);
      // Note: Parent component should handle refetching project data
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Failed to remove member';
      setRemoveError(errorMsg);
      console.error('Failed to remove member:', error);
    } finally {
      setRemovingMemberId(null);
    }
  };

  const handleClose = () => {
    setFormData({ name: "", description: "", status: "active" });
    setRemoveError(null);
    onClose();
  };

  if (!project) return null;

  const isProjectOwner = user?.id === project.owner_id;
  const isHR = user?.role?.toLowerCase() === 'hr' || user?.role?.toLowerCase() === 'admin';
  const canManageMembers = isProjectOwner || isHR;

  return (
    <Dialog open={!!project} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Edit Project</DialogTitle>
            <DialogDescription>
              Update project details and manage team members.
            </DialogDescription>
          </DialogHeader>

          {/* Project Details Section */}
          <div className="grid gap-4 py-4 border-b pb-4">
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

          {/* Team Members Section */}
          {canManageMembers && (
            <div className="py-4 border-b pb-4">
              <h3 className="font-semibold text-slate-900 mb-4">Team Members</h3>
              
              {removeError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md text-sm text-red-800">
                  {removeError}
                </div>
              )}

              {project.members && project.members.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Project Owner Card */}
                  <div className="p-3 border border-slate-200 rounded-lg bg-blue-50">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-slate-900 truncate">
                          {project.owner_name}
                        </div>
                        <div className="text-xs text-slate-600 mt-1">
                          <span className="inline-block px-2 py-1 rounded bg-blue-100 text-blue-700">
                            Project Owner
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Member Cards */}
                  {project.members.map((member) => {
                    const hasTasksInProject = memberHasTasks(member.user_id, project.tasks);
                    const canDelete = canDeleteMember(user?.id, user?.role, project.owner_id, member.user_id);
                    const blockReason = getDeleteBlockReason(canDelete, hasTasksInProject, member.user_id, user?.id);
                    const isRemoving = removingMemberId === member.user_id;

                    return (
                      <div key={member.user_id} className="p-3 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 transition-colors">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-slate-900 truncate">
                              {member.user_name}
                            </div>
                            <div className="text-xs text-slate-600 mt-1">
                              <span className="inline-block px-2 py-1 rounded bg-slate-100 text-slate-700 capitalize">
                                {member.role}
                              </span>
                              {hasTasksInProject && (
                                <span className="inline-block ml-2 px-2 py-1 rounded bg-amber-100 text-amber-700">
                                  Has tasks
                                </span>
                              )}
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveMember(member.user_id)}
                            disabled={!!blockReason || isRemoving}
                            title={blockReason || 'Remove member from project'}
                            className="flex-shrink-0 text-red-600 hover:text-red-700 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {isRemoving ? (
                              <span className="text-xs">Removing...</span>
                            ) : (
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            )}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-6 text-center bg-slate-50 rounded-lg">
                  <p className="text-sm text-slate-600">No team members yet</p>
                </div>
              )}
            </div>
          )}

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
