import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Subtask } from "@/hooks/useSubtasks";

interface SubtaskDetailDialogProps {
  openSubtask: Subtask | null;
  userMap: Record<string, { username: string }>;
  currentUserId: string;
  onClose: () => void;
  onEdit: (subtask: Subtask) => void;
  onDelete: (subtask: Subtask) => void;
}

const STATUS_LABELS: Record<string, string> = {
  to_do: "To Do",
  in_progress: "In Progress",
  done: "Done",
  blocked: "Blocked",
};

export function SubtaskDetailDialog({
  openSubtask,
  userMap,
  currentUserId,
  onClose,
  onEdit,
  onDelete,
}: SubtaskDetailDialogProps) {
  if (!openSubtask) return null;

  return (
    <Dialog open={!!openSubtask} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[95vw] max-w-md sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{openSubtask.title}</DialogTitle>
        </DialogHeader>

        <div className="text-xs text-black/60 mb-2">Parent Task: {openSubtask.parentTaskId}</div>
        <div className="text-xs text-black/60 mb-2">ID: {openSubtask.subtaskId}</div>
        <div className="text-sm text-black/70 mb-3">{openSubtask.description ?? "No description."}</div>

        <div className="text-sm text-black/80 space-y-1 mb-3">
          <div>Priority: {openSubtask.priority}</div>
          <div>Due Date: {openSubtask.due_date}</div>
          {openSubtask.tags && <div>Tags: {openSubtask.tags}</div>}
          <div>Created By: {userMap[openSubtask.creatorId ?? ""]?.username ?? openSubtask.creatorId}</div>
          <div>Main Assignee: {userMap[openSubtask.ownerId ?? ""]?.username ?? openSubtask.ownerId}</div>
          {!!openSubtask.assigned_users?.length && (
            <div>Assignees: {openSubtask.assigned_users.map((id: string) => userMap[id]?.username ?? id).join(", ")}</div>
          )}
          <div>Status: {STATUS_LABELS[openSubtask.status ?? "to_do"] || openSubtask.status}</div>
        </div>

        <DialogFooter className="gap-2">
          <DialogClose asChild>
            <Button variant="outline">Close</Button>
          </DialogClose>
          {openSubtask.creatorId === currentUserId && (
            <>
              <Button onClick={() => onEdit(openSubtask)}>Edit</Button>
              <Button variant="destructive" onClick={() => onDelete(openSubtask)}>Delete</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
