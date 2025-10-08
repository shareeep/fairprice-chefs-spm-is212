import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { UserMultiSelect } from "./UserMultiSelect";
import { Subtask } from "@/hooks/useSubtasks";

interface EditSubtaskDialogProps {
  showEditSubtask: boolean;
  editSubDraft: Subtask | null;
  newSubAssignees: string[];
  allUsers: any[];
  projUsers: any[];
  selectedOwnerId: string;
  onClose: () => void;
  onSave: () => void;
  onDraftChange: (draft: Subtask | null) => void;
  onAssigneesChange: (value: string[]) => void;
}

export function EditSubtaskDialog({
  showEditSubtask,
  editSubDraft,
  newSubAssignees,
  allUsers,
  projUsers,
  selectedOwnerId,
  onClose,
  onSave,
  onDraftChange,
  onAssigneesChange,
}: EditSubtaskDialogProps) {
  if (!editSubDraft) return null;

  return (
    <Dialog open={showEditSubtask} onOpenChange={onClose}>
      <DialogContent className="w-[95vw] max-w-md sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Subtask</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <Label>Title</Label>
            <Input 
              value={editSubDraft.title ?? ""} 
              onChange={(e) => onDraftChange({ ...editSubDraft, title: e.target.value })} 
            />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea 
              rows={3} 
              value={editSubDraft.description ?? ""} 
              onChange={(e) => onDraftChange({ ...editSubDraft, description: e.target.value })} 
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>Priority (1-10)</Label>
              <Select
                value={String(editSubDraft.priority ?? 1)}
                onValueChange={(v: string) => onDraftChange({ ...editSubDraft, priority: Number(v) })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Priority" />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                    <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Due date</Label>
              <Input 
                type="date" 
                onChange={(e) => {
                  const [yyyy, mm, dd] = e.target.value.split("-");
                  onDraftChange({ ...editSubDraft, due_date: `${dd}-${mm}-${yyyy}` });
                }} 
              />
              {editSubDraft.due_date && (
                <div className="text-xs text-black/60 mt-1">Current: {editSubDraft.due_date}</div>
              )}
            </div>
          </div>

          <div className="col-span-2">
            <Label>Status</Label>
            <Select 
              value={String(editSubDraft.status ?? "to_do")} 
              onValueChange={(v: any) => onDraftChange({ ...editSubDraft, status: v as "to_do" | "in_progress" | "done" | "blocked" })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="to_do">To-Do</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="done">Done</SelectItem>
                <SelectItem value="blocked">Blocked</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Assigned Users</Label>
            <UserMultiSelect
              value={newSubAssignees}
              onChange={onAssigneesChange}
              options={allUsers.filter(u => 
                projUsers.includes(u.user_id) && u.user_id !== selectedOwnerId
              ).map(u => ({ value: u.user_id, label: `${u.username} – ${u.department}` }))}
              placeholder="Search users…"
            />
          </div>
        </div>

        <DialogFooter className="mt-2">
          <DialogClose asChild>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          <Button onClick={onSave}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
