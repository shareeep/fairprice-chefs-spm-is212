import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface ProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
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
  isSubmitDisabled?: boolean;
  submitButtonText?: string;
}

export function ProjectDialog({
  open,
  onOpenChange,
  mode,
  title,
  description,
  status = 'active',
  projectName,
  projectDescription,
  onProjectNameChange,
  onProjectDescriptionChange,
  onStatusChange,
  onSubmit,
  onCancel,
  isSubmitDisabled = false,
  submitButtonText,
}: ProjectDialogProps) {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  const handleCancel = () => {
    onCancel();
    onOpenChange(false);
  };

  return (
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
            <Label htmlFor="projectName" className="text-sm font-medium text-slate-700">
              Project Name
            </Label>
            <Input
              id="projectName"
              type="text"
              value={projectName}
              onChange={(e) => onProjectNameChange(e.target.value)}
              placeholder="Enter project name"
              className="w-full"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="projectDescription" className="text-sm font-medium text-slate-700">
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

          {mode === 'edit' && onStatusChange && (
            <div className="space-y-2">
              <Label htmlFor="projectStatus" className="text-sm font-medium text-slate-700">
                Status
              </Label>
              <Select value={status} onValueChange={onStatusChange}>
                <SelectTrigger className="w-full">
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
              {submitButtonText || (mode === 'create' ? 'Create Project' : 'Update Project')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
