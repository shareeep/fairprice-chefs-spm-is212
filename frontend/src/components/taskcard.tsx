import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type Task = {
  creatorId?: string;
  ownerId?: string;
  taskId?: string; // shown on card (fallback "error")
  title: string;
  description?: string;
  priority?: "Low" | "Medium" | "High";
  assigned_users?: string[];       // ["user003","user004"]
  tags?: string;                   // "frontend,urgent"
  project?: string;                // e.g., "PRJ-123"
  status?: "to_do" | "in_progress" | "done" | "blocked";
  due_date?: string;
  date_created: string;
};

type Props = { task: Task; onOpen?: (t: Task) => void };

const priorityPill: Record<NonNullable<Task["priority"]>, string> = {
  High: "bg-red-100 text-red-700",
  Medium: "bg-amber-100 text-amber-700",
  Low: "bg-emerald-100 text-emerald-700",
};

export default function TaskCard({ task, onOpen }: Props) {
  const idBadge = task.taskId ?? "error";
  const assignees = (task.assigned_users ?? []).join(", ");
  const priority = task.priority ?? "Low";

  return (
    <Card
      className="relative p-3 border-black/10 hover:shadow-md transition cursor-pointer"
      onClick={() => onOpen?.(task)}
    >
      {/* taskId badge (fallback "error") */}
      <span className="absolute right-2 top-2 text-[10px] px-2 py-0.5 rounded bg-black/5 text-black/70">
        {idBadge}
      </span>

      <div className="font-semibold pr-14">{task.title}</div>

      <div className="mt-1 flex flex-wrap items-center gap-2">
        <span className={cn("text-xs px-2 py-0.5 rounded",
          priorityPill[priority as keyof typeof priorityPill] ?? "bg-gray-100 text-gray-700"
        )}>
          {priority}
        </span>
        {task.project && (
          <span className="text-xs px-2 py-0.5 rounded bg-blue-50 text-blue-700">{task.project}</span>
        )}
      </div>

      {task.description && (
        <div className="text-sm text-black/70 mt-1">{task.description}</div>
      )}

      {assignees && (
        <div className="text-xs text-black/60 mt-1">👤 {assignees}</div>
      )}

      {task.tags && (
        <div className="text-[11px] text-black/60 mt-1 italic">#{task.tags}</div>
      )}

      {task.due_date && (
        <div className="text-[11px] text-black/60 mt-1 italic">Due: {task.due_date}</div>
      )}
    </Card>
  );
}
