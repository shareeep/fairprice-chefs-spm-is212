
import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import { Task } from "@/components/taskboard/taskcard";
import { useAuth } from "./useAuth";
export type ColumnKey = "to_do" | "in_progress" | "done" | "blocked";
export type BoardState = Record<ColumnKey, Task[]>;

const socket = io("http://localhost:5702");

function groupByStatus(tasks: Task[]): BoardState {
  const empty: BoardState = { to_do: [], in_progress: [], done: [], blocked: [] };
  for (const t of tasks) (empty[(t.status ?? "to_do") as ColumnKey] ?? empty.to_do).push(t);
  return empty;
}

export function useTaskBoard(currentUserId: string) {
  const [board, setBoard] = useState<BoardState>({ to_do: [], in_progress: [], done: [], blocked: [] });
  const [query, setQuery] = useState("");

  const { user } = useAuth();
  useEffect(() => {
    let ignore = false;
    console.log(user);


    const handleTaskCreated = (task: Task) => {
      setBoard((prev) => ({ ...prev, to_do: [task, ...prev.to_do] }));
    };

    socket.on("task_created", handleTaskCreated);

    socket.on("task_moved", (update: { taskId: string; status: ColumnKey }) => {
      setBoard((prev) => {
        const next: BoardState = { to_do: [], in_progress: [], done: [], blocked: [] };
        for (const col of Object.keys(prev) as ColumnKey[]) {
          for (const task of prev[col]) {
            if (task.taskId === update.taskId) {
              task.status = update.status;
              next[update.status].push(task);
            } else {
              next[col].push(task);
            }
          }
        }
        return next;
      });
    });

    socket.on("task_deleted", (data: { taskId: string }) => {
      setBoard((prev) => {
        const next: BoardState = {
          to_do: prev.to_do.filter((t) => t.taskId !== data.taskId),
          in_progress: prev.in_progress.filter((t) => t.taskId !== data.taskId),
          done: prev.done.filter((t) => t.taskId !== data.taskId),
          blocked: prev.blocked.filter((t) => t.taskId !== data.taskId),
        };
        return next;
      });
    });

    socket.on("task_updated", (update: any) => {
      setBoard((prev) => {
        const next: BoardState = { to_do: [], in_progress: [], done: [], blocked: [] };
        for (const col of Object.keys(prev) as ColumnKey[]) {
          for (const task of prev[col]) {
            if (task.taskId === update.taskId) {
              const merged = { ...task, ...update };
              next[(merged.status ?? task.status) as ColumnKey].push(merged);
            } else {
              next[col].push(task);
            }
          }
        }
        return next;
      });
    });

    (async () => {
      try {
        const res = await fetch(`http://localhost:5702/get_tasks/${user.id}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const tasks: Task[] = await res.json();
        if (!ignore) setBoard(groupByStatus(tasks));
      } catch (e) {
        console.error("Failed to fetch tasks", e);
      }
    })();

    return () => {
      ignore = true;
      socket.off("task_created", handleTaskCreated);
      socket.off("task_moved");
      socket.off("task_deleted");
      socket.off("task_updated");
    };
  }, [currentUserId]);

  const filtered = useMemo<BoardState>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return board;
    const match = (t: Task) =>
      t.title.toLowerCase().includes(q) ||
      (t.description ?? "").toLowerCase().includes(q) ||
      (t.tags ?? "").toLowerCase().includes(q) ||
      (t.project ?? "").toLowerCase().includes(q) ||
      (t.assigned_users ?? []).join(",").toLowerCase().includes(q);
    return {
      to_do: board.to_do.filter(match),
      in_progress: board.in_progress.filter(match),
      done: board.done.filter(match),
      blocked: board.blocked.filter(match),
    };
  }, [query, board]);

  function onDragEnd(result: any) {
    const { source, destination } = result;
    if (!destination) return;
    const from = source.droppableId as ColumnKey;
    const to = destination.droppableId as ColumnKey;
    if (from === to && source.index === destination.index) return;

    setBoard((prev) => {
      const next: BoardState = { ...prev, [from]: [...prev[from]], [to]: [...prev[to]] };
      const [moved] = next[from].splice(source.index, 1);
      moved.status = to;

      fetch("http://localhost:5702/update_task_status", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: moved.taskId, status: to }),
      }).catch((err) => console.error("Error updating task:", err));

      next[to].splice(destination.index, 0, moved);
      return next;
    });
  }

  function onDelete(taskId?: string) {
    fetch(`http://localhost:5702/delete_task/${taskId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
    })
      .then(async (res) => {
        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.error || "Failed to delete task");
        }
        return res.json();
      })
      .then((data) => console.log("Task deleted:", data))
      .catch((err) => console.error("Error deleting task:", err));
  }

  return { board, filtered, query, setQuery, onDragEnd, onDelete };
}