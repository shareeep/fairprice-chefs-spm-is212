"use client";

import React, { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { Project } from "@/types/project";
import type { User } from "@/contexts/AuthContext";
import { memberHasTasks, canDeleteMember, getDeleteBlockReason } from "@/utils/projectUtils";
import { UserName } from "@/components/projects/UserName";

export interface ProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  title: string;
  description: string;
  status?: string;
  projectName: string;
  projectDescription: string;
  onProjectNameChange: (value: string) => void;
  onProjectDescriptionChange: (value: string) => void;
  onStatusChange?: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
  onDelete?: () => void;
  onRemoveMember?: (memberId: string) => Promise<void>;
  showDeleteButton?: boolean;
  editingProject?: Project | null;
  currentUser?: User | null;
  isSubmitDisabled?: boolean;
  submitButtonText?: string;
}

export function ProjectDialog({
  open,
  onOpenChange,
  mode,
  title,
  description,
  status = "active",
  projectName,
  projectDescription,
  onProjectNameChange,
  onProjectDescriptionChange,
  onStatusChange,
  onSubmit,
  onCancel,
  onDelete,
  onRemoveMember,
  showDeleteButton = false,
  editingProject,
  currentUser,
  isSubmitDisabled = false,
  submitButtonText,
}: ProjectDialogProps) {
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  // RBAC logic for delete button
  const isPersonalProject = Boolean(
    editingProject?.project_id?.startsWith("OWN-")
  );
  const isProjectOwner = editingProject?.owner_id === currentUser?.id;
  const isHR = String(currentUser?.role || '').toLowerCase() === 'hr';
  const canDeleteProject = !isPersonalProject && (isProjectOwner || isHR);
  const canManageMembers = isProjectOwner || isHR;

  const getDeleteTooltip = () => {
    if (isPersonalProject) return "Personal projects cannot be deleted";
    if (!isProjectOwner && !isHR)
      return "Only project owners or HR can delete projects";
    return "";
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  const handleCancel = () => {
    onCancel();
    onOpenChange(false);
  };

  const handleDeleteWithConfirmation = () => setShowDeleteConfirmation(true);

  const handleConfirmDelete = () => {
    setShowDeleteConfirmation(false);
    onDelete?.();
  };

  const handleCancelDelete = () => setShowDeleteConfirmation(false);

  const handleRemoveMember = async (memberId: string) => {
    if (!onRemoveMember) return;

    setRemovingMemberId(memberId);
    setRemoveError(null);

    try {
      await onRemoveMember(memberId);
      // Success - member list will be refreshed by parent component
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Failed to remove member';
      setRemoveError(errorMsg);
      console.error('Failed to remove member:', error);
    } finally {
      setRemovingMemberId(null);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto bg-white">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-slate-900">
              {title}
            </DialogTitle>
            <DialogDescription className="text-slate-600">
              {description}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Project Details Section */}
            <div className="space-y-4 border-b pb-4">
              <div className="space-y-2">
                <Label
                  htmlFor="projectName"
                  className="text-sm font-medium text-slate-700"
                >
                  Project Name
                </Label>
                <Input
                  id="projectName"
                  type="text"
                  value={projectName}
                  onChange={(e) => onProjectNameChange(e.target.value)}
                  placeholder="Enter project name"
                  className="w-full"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="projectDescription"
                  className="text-sm font-medium text-slate-700"
                >
                  Description
                </Label>
                <Textarea
                  id="projectDescription"
                  value={projectDescription}
                  onChange={(e) => onProjectDescriptionChange(e.target.value)}
                  placeholder="Describe your project"
                  rows={4}
                  className="w-full resize-none"
                />
              </div>

              {mode === "edit" && onStatusChange && (
                <div className="space-y-2">
                  <Label
                    htmlFor="projectStatus"
                    className="text-sm font-medium text-slate-700"
                  >
                    Status
                  </Label>
                  <Select value={status} onValueChange={onStatusChange}>
                    <SelectTrigger id="projectStatus" className="w-full">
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
              )}
            </div>

            {/* Team Members Section (only in edit mode if user can manage) */}
            {mode === "edit" && canManageMembers && editingProject && (
              <div className="space-y-4 border-b pb-4">
                <h3 className="font-semibold text-slate-900">Team Members</h3>

                {removeError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-md text-sm text-red-800">
                    {removeError}
                  </div>
                )}

                {editingProject.members && editingProject.members.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Project Owner Card */}
                    <div className="p-3 border border-slate-200 rounded-lg bg-blue-50">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-slate-900 truncate">
                            <UserName 
                              userId={editingProject.owner_id} 
                              fallback={editingProject.owner_name}
                            />
                          </div>
                          <div className="text-xs text-slate-600 mt-1">
                            <span className="inline-block px-2 py-1 rounded bg-blue-100 text-blue-700">
                              Project Owner
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Member Cards - exclude the owner from this list */}
                    {editingProject.members
                      .filter((member) => {
                        // Filter out string entries and the owner
                        if (typeof member === 'string') return false;
                        return member.user_id !== editingProject.owner_id;
                      })
                      .map((member) => {
                        // Type guard for ProjectMember
                        if (typeof member === 'string') return null;
                      const hasTasksInProject = memberHasTasks(member.user_id, editingProject.tasks);
                      const canDeleteThisMember = canDeleteMember(currentUser?.id, currentUser?.role, editingProject.owner_id, member.user_id);
                      const blockReason = getDeleteBlockReason(canDeleteThisMember, hasTasksInProject, member.user_id, currentUser?.id);
                      const isRemoving = removingMemberId === member.user_id;
                      const isDisabled = !!blockReason || isRemoving;

                      return (
                        <div key={member.user_id} className={`p-3 border rounded-lg transition-all ${
                          isDisabled
                            ? 'border-slate-200 bg-slate-50'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className={`font-medium truncate ${
                                isDisabled ? 'text-slate-500' : 'text-slate-900'
                              }`}>
                                <UserName 
                                  userId={member.user_id} 
                                  fallback={member.user_name}
                                />
                              </div>
                              <div className="text-xs mt-1.5 flex flex-wrap gap-2">
                                <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                                  isDisabled
                                    ? 'bg-slate-200 text-slate-600'
                                    : 'bg-slate-100 text-slate-700'
                                } capitalize`}>
                                  {member.role}
                                </span>
                                {hasTasksInProject && (
                                  <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                                    isDisabled
                                      ? 'bg-amber-100 text-amber-600'
                                      : 'bg-amber-100 text-amber-700'
                                  }`}>
                                    ⚠️ Has tasks
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex-shrink-0 relative group">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleRemoveMember(member.user_id)}
                                disabled={isDisabled}
                                title={blockReason || 'Remove member from project'}
                                className={`flex-shrink-0 transition-colors ${
                                  isDisabled
                                    ? 'text-slate-300 cursor-not-allowed hover:bg-transparent'
                                    : 'text-red-600 hover:text-red-700 hover:bg-red-50'
                                }`}
                              >
                                {isRemoving ? (
                                  <span className="text-xs font-medium">Removing...</span>
                                ) : (
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                  </svg>
                                )}
                              </Button>
                              {/* Enhanced tooltip for disabled state */}
                              {isDisabled && blockReason && (
                                <div className="absolute bottom-full right-0 mb-2 px-3 py-2 bg-slate-800 text-white text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap z-50 pointer-events-none">
                                  {blockReason}
                                  <div className="absolute top-full right-2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-slate-800" />
                                </div>
                              )}
                            </div>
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

            <DialogFooter className="gap-3">
              <div className="flex w-full justify-between items-center">
                {/* Delete button on the left (only for edit mode) */}
                <div className="flex-shrink-0">
                  {mode === "edit" && showDeleteButton && onDelete && (
                    <div className="relative group">
                      <Button
                        type="button"
                        variant="destructive"
                        onClick={
                          canDeleteProject
                            ? handleDeleteWithConfirmation
                            : undefined
                        }
                        disabled={!canDeleteProject}
                        className={`font-medium text-white ${
                          !canDeleteProject
                            ? "opacity-50 cursor-not-allowed"
                            : ""
                        }`}
                      >
                        Delete Project
                      </Button>
                      {/* Tooltip for why delete is disabled */}
                      {!canDeleteProject && (
                        <div className="absolute bottom-full left-0 mb-2 px-3 py-2 bg-slate-800 text-white text-sm rounded-md opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap z-50">
                          {getDeleteTooltip()}
                          <div className="absolute top-full left-4 w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-slate-800" />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Cancel and Submit buttons on the right */}
                <div className="flex gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCancel}
                    className="font-medium"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitDisabled}
                    className="font-medium"
                  >
                    {submitButtonText ||
                      (mode === "create" ? "Create Project" : "Update Project")}
                  </Button>
                </div>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={showDeleteConfirmation}
        onOpenChange={setShowDeleteConfirmation}
      >
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-slate-900">
              Confirm Delete
            </DialogTitle>
            <DialogDescription className="text-slate-600">
              Are you sure you want to delete "{projectName}"? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={handleCancelDelete}
              className="font-medium"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              className="font-medium text-white"
            >
              Yes, Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
