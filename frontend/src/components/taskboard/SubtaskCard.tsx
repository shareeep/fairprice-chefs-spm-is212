import React from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Subtask } from "@/hooks/useSubtasks";

interface SubtaskCardProps {
  subtask: Subtask;
  userMap: Record<string, { username: string }>;
  currentUserId: string;
  onStatusChange: (subtaskId: string, status: "to_do" | "in_progress" | "done" | "blocked") => void;
  onView: (subtask: Subtask) => void;
  onEdit: (subtask: Subtask) => void;
  onDelete: (subtask: Subtask) => void;
}

const STATUS_LABELS: Record<string, string> = {
  to_do: "To Do",
  in_progress: "In Progress",
  done: "Done",
  blocked: "Blocked",
};

export function SubtaskCard({
  subtask,
  userMap,
  currentUserId,
  onStatusChange,
  onView,
  onEdit,
  onDelete,
}: SubtaskCardProps) {
  const canModify = currentUserId === subtask.creatorId || 
                   currentUserId === subtask.ownerId || 
                   (Array.isArray(subtask.assigned_users) && subtask.assigned_users.includes(currentUserId));

  return (
    <li className="rounded-md border p-2 bg-gray-50">
      <div className="flex justify-between items-start gap-2">
        <div>
          <div className="text-xs text-black/60">ID: {subtask.subtaskId}</div>
          <div className="font-medium">{subtask.title}</div>
          <div className="text-xs mt-1">
            <span className="mr-2">Priority: {subtask.priority}</span>
            <span className="mr-2">Due: {subtask.due_date}</span>
            <span className="mr-2">Assignee: {userMap[subtask.ownerId]?.username ?? subtask.ownerId}</span>
          </div>
          <div className="text-xs text-black/70 mt-1">
            Status: {STATUS_LABELS[subtask.status ?? "to_do"] ?? subtask.status}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="text-xs text-black/50">
            <Select 
              value={String(subtask.status ?? "to_do")} 
              onValueChange={(v: any) => onStatusChange(subtask.subtaskId, v as "to_do" | "in_progress" | "done" | "blocked")} 
              disabled={!canModify}
            >
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="to_do">To-Do</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="done">Done</SelectItem>
                <SelectItem value="blocked">Blocked</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => onView(subtask)}>
              View
            </Button>
            {subtask.creatorId === currentUserId && (
              <>
                <Button size="sm" variant="outline" onClick={() => onEdit(subtask)}>
                  Edit
                </Button>
                <Button size="sm" variant="outline" onClick={() => onDelete(subtask)}>
                  Delete
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}
