import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface TaskFormData {
  title: string;
  description: string;
  priority: "low" | "medium" | "high" | "urgent";
  assignee: string;
  due_date: string;
  // Recurring task fields
  is_recurring?: boolean;
  recurrence_interval_days?: number;
}

interface AddTaskDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (taskData: TaskFormData) => Promise<void>;
  projectName?: string;
}

export default function AddTaskDialog({ isOpen, onClose, onSubmit, projectName }: AddTaskDialogProps) {
  const [formData, setFormData] = React.useState<TaskFormData>({
    title: "",
    description: "",
    priority: "medium",
    assignee: "",
    due_date: ""
  });
  
  // Recurring task state
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceInterval, setRecurrenceInterval] = useState<string>('1');
  const [useManualDate, setUseManualDate] = useState(false); // New state to track mode

  // Calculate due date based on recurrence interval
  useEffect(() => {
    if (isRecurring && !useManualDate && recurrenceInterval) {
      const interval = parseInt(recurrenceInterval, 10);
      if (!isNaN(interval) && interval > 0) {
        const today = new Date();
        const dueDate = new Date(today);
        dueDate.setDate(today.getDate() + interval);
        const formattedDate = dueDate.toISOString().split('T')[0];
        setFormData(prev => ({ ...prev, due_date: formattedDate }));
      }
    }
  }, [isRecurring, recurrenceInterval, useManualDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Prepare data with recurring fields if needed
      const submitData = { ...formData };
      
      if (isRecurring) {
        submitData.is_recurring = true;
        // If using manual date, calculate interval
        if (useManualDate && formData.due_date) {
          const today = new Date();
          const dueDate = new Date(formData.due_date);
          const timeDiff = dueDate.getTime() - today.getTime();
          const dayDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));
          submitData.recurrence_interval_days = Math.max(1, dayDiff); // Ensure at least 1 day
        } else {
          // Use the interval from input
          submitData.recurrence_interval_days = parseInt(recurrenceInterval, 10) || 1;
        }
      }
      
      await onSubmit(submitData);
      // Reset form
      setFormData({
        title: "",
        description: "",
        priority: "medium",
        assignee: "",
        due_date: ""
      });
      setIsRecurring(false);
      setRecurrenceInterval('1');
      setUseManualDate(false);
      onClose();
    } catch (error) {
      console.error('Failed to add task:', error);
    }
  };

  const handleClose = () => {
    setFormData({
      title: "",
      description: "",
      priority: "medium",
      assignee: "",
      due_date: ""
    });
    setIsRecurring(false);
    setRecurrenceInterval('1');
    setUseManualDate(false);
    onClose();
  };

  // Handle manual date change
  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newDate = e.target.value;
    setFormData({ ...formData, due_date: newDate });
    
    // If recurring and using manual date, update interval
    if (isRecurring && useManualDate && newDate) {
      const today = new Date();
      const dueDate = new Date(newDate);
      const timeDiff = dueDate.getTime() - today.getTime();
      const dayDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));
      setRecurrenceInterval(Math.max(1, dayDiff).toString());
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Add New Task</DialogTitle>
            <DialogDescription>
              Create a new task for {projectName}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="task-title">Task Title</Label>
              <Input
                id="task-title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Enter task title"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="task-description">Description</Label>
              <Textarea
                id="task-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Describe the task"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="task-priority">Priority</Label>
              <Select value={formData.priority} onValueChange={(value: "low" | "medium" | "high" | "urgent") => setFormData({ ...formData, priority: value })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="task-assignee">Assignee (Optional)</Label>
              <Input
                id="task-assignee"
                value={formData.assignee}
                onChange={(e) => setFormData({ ...formData, assignee: e.target.value })}
                placeholder="Assign to team member"
              />
            </div>
            
            {/* Recurring Task Options */}
            <div className="grid gap-2">
              <div className="flex items-center gap-2">
                <input
                  id="is_recurring"
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                />
                <Label htmlFor="is_recurring">Recurring Task</Label>
              </div>
            </div>

            {isRecurring && (
              <>
                <div className="grid gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      id="use-manual-date"
                      type="checkbox"
                      checked={useManualDate}
                      onChange={(e) => setUseManualDate(e.target.checked)}
                    />
                    <Label htmlFor="use-manual-date">Set due date manually</Label>
                  </div>
                </div>

                {!useManualDate ? (
                  <div className="grid gap-2">
                    <Label htmlFor="recurrence_interval">Recurrence Interval (days)</Label>
                    <Input
                      id="recurrence_interval"
                      type="text"
                      inputMode="numeric"
                      pattern="\d*"
                      value={recurrenceInterval}
                      onKeyDown={(e) => {
                        const allowed = ['Backspace','Delete','ArrowLeft','ArrowRight','Tab','Home','End'];
                        if (e.ctrlKey || e.metaKey) return;
                        if (allowed.includes(e.key)) return;
                        if (!/^[0-9]$/.test(e.key)) { e.preventDefault(); }
                      }}
                      onPaste={(e) => {
                        const text = (e.clipboardData || (window as any).clipboardData).getData('text');
                        if (!/^\d+$/.test(text)) { e.preventDefault(); }
                      }}
                      onChange={(e) => {
                        const v = e.target.value.replace(/\D/g, '');
                        setRecurrenceInterval(v);
                      }}
                    />
                    {formData.due_date && (
                      <div className="text-sm text-gray-500">
                        Due date will be set to: {new Date(formData.due_date).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid gap-2">
                    <Label htmlFor="task-due-date">Due Date</Label>
                    <Input
                      id="task-due-date"
                      type="date"
                      value={formData.due_date}
                      onChange={handleDateChange}
                    />
                    {recurrenceInterval && (
                      <div className="text-sm text-gray-500">
                        Recurrence interval calculated as: {recurrenceInterval} days
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {!isRecurring && (
              <div className="grid gap-2">
                <Label htmlFor="task-due-date">Due Date (Optional)</Label>
                <Input
                  id="task-due-date"
                  type="date"
                  value={formData.due_date}
                  onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit">
              Add Task
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
