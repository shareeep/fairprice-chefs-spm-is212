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
  showDeleteButton = false,
  editingProject,
  currentUser,
  isSubmitDisabled = false,
  submitButtonText,
}: ProjectDialogProps) {
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);

  // RBAC logic for delete button
  const isPersonalProject = Boolean(
    editingProject?.project_id?.startsWith("OWN-")
  );
  const isProjectOwner = editingProject?.owner_id === currentUser?.id;
  const isHR = String(currentUser?.role || '').toLowerCase() === 'hr';
  const canDeleteProject = !isPersonalProject && (isProjectOwner || isHR);

  const getDeleteTooltip = () => {
    if (isPersonalProject) return "Personal projects can only be deleted by HR";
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

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg bg-white">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-slate-900">
              {title}
            </DialogTitle>
            <DialogDescription className="text-slate-600">
              {description}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-5">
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
