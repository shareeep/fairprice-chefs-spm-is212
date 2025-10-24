 // taskcard.tsx
 import * as React from "react";
 import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
 import { Button } from "@/components/ui/button";
import { formatDateDMY } from "@/lib/utils";
import { getTaskPriorityColor } from "@/utils/projectUtils";
import { getDueState, dueBadgeClass, DueState } from "@/lib/dueUtils";

export type ColumnKey = "to_do" | "in_progress" | "done" | "blocked";

export type Task = {
  taskId?: string;
  title: string;
  description?: string;
  creatorId?: string;
  ownerId?: string;
  priority?: number | string;
  assigned_users?: string[];
  tags?: string;
  project?: string;
  due_date?: string;     // "DD-MM-YYYY"
  status?: ColumnKey;
  // Recurring task fields
  is_recurring?: boolean;
  recurrence_interval_days?: number;
  recurring_series_id?: string;
  recurring_parent_id?: string;
};

const STATUS: Record<ColumnKey, { label: string; badge: string }> = {
  to_do: { label: "To-Do",        badge: "bg-gray-100 text-gray-700 border border-gray-200" },
  in_progress: { label: "In Progress", badge: "bg-blue-100 text-blue-700 border border-blue-200" },
  done: { label: "Done",          badge: "bg-emerald-100 text-emerald-700 border-emerald-200 border" },
  blocked: { label: "Blocked",    badge: "bg-red-100 text-red-700 border-red-200 border" },
};

type Props = {
  task: Task;
  onOpen?: (t: Task) => void;
  onDeleteClick?: (t: Task) => void;
  /** NEW: parent handles updates; TaskCard stays stateless */
  onStatusChange?: (t: Task, status: ColumnKey) => void;
  canDelete?: boolean;
  userMap?: Record<string, { username: string }>;
  projectMap?: Record<string, string>;
};

async function fetchUserMeta(userId: string) {
  const res = await fetch(`http://localhost:5710/get_user/${userId}`);
  if (!res.ok) return null;
  return await res.json();
}

export default function TaskCard({
  task,
  onOpen,
  onDeleteClick,
  onStatusChange,
  canDelete = true,
  projectMap, // add this
}: Props & { projectMap?: Record<string, string> }) {
  const [ownerName, setOwnerName] = React.useState<string | null>(null);
  const [dueState, setDueState] = React.useState<DueState>(() =>
    task.status === "done" ? "ok" : getDueState(task.due_date)
  );

  React.useEffect(() => {
    if (task.ownerId) {
      fetchUserMeta(task.ownerId).then((data) => {
        if (data) setOwnerName(data.username); // or data.name
      });
    }
  }, [task.ownerId]);

  // Refresh dueState every 60 seconds so highlighting updates in real time
  React.useEffect(() => {
    setDueState(task.status === "done" ? "ok" : getDueState(task.due_date));
    const id = setInterval(() => {
      setDueState(task.status === "done" ? "ok" : getDueState(task.due_date));
    }, 60 * 1000);
    return () => clearInterval(id);
  }, [task.due_date, task.status]);

  const status = (task.status ?? "to_do") as ColumnKey;
  const meta = STATUS[status];

  return (
    <Card
      role="button"
      onClick={() => onOpen?.(task)}
      className="group cursor-pointer rounded-xl border border-black/10 shadow-sm transition hover:shadow-md"
    >
          <CardHeader className="pb-2 pt-3">
        <div className="flex items-start gap-2">
          {/* 9/10, i disabled the dropdown feature cos it doent do anything*/}
          <div className="relative">
            <select
              value={status}
              disabled
              onChange={(e) => onStatusChange?.(task, e.target.value as ColumnKey)}
              className={`appearance-none rounded-full px-2 py-0.5 text-[10px] font-medium ${meta.badge} focus:outline-none`}
            >
              <option value="to_do">To-Do</option>
              <option value="in_progress">In Progress</option>
              <option value="done">Done</option>
              <option value="blocked">Blocked</option>
            </select>

          </div>

          {task.is_recurring && (
            <span className="text-[10px] font-medium text-blue-600 bg-blue-100 rounded-full px-2 py-0.5">
              ↻ Every {task.recurrence_interval_days} days
            </span>
          )}

          <span className="ml-auto text-[10px] font-medium text-black/50">
            {task.taskId ?? "error"}
          </span>
        </div>

        <CardTitle className="mt-2 text-[15px] leading-tight">
          {task.title}
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-3 pb-3">
        {task.description && <p className="text-[13px] text-black/70">{task.description}</p>}

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-black/60">
          {task.ownerId && (
            <span className="rounded-md bg-black/[0.06] px-2 py-0.5">
              Main Assignee: {ownerName ?? "loading…"}
            </span>
          )}
          {typeof task.priority !== "undefined" && (
            <span
              className={`inline-flex items-center justify-center w-9 h-5 rounded-full border text-[10px] font-medium ${getTaskPriorityColor(task.priority)}`}
              title="Task Priority"
            >
              {String(task.priority)}
            </span>
          )}
          {task.project && (
  <span className="rounded-md bg-black/[0.06] px-2 py-0.5">
    {projectMap?.[task.project] ?? task.project}
  </span>
)}
          {task.due_date && (
            <span className={`rounded-md px-2 py-0.5 ${dueState === "ok" ? "bg-black/[0.06] text-black/60" : dueBadgeClass(dueState)}`}>
              Due: {formatDateDMY(task.due_date)}
            </span>
          )}
        </div>

        {/* Delete button */}
        <div className="flex items-center justify-end gap-1 pt-1" onClick={(e) => e.stopPropagation()}>
          {canDelete && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => onDeleteClick?.(task)}
            >
              Delete
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

