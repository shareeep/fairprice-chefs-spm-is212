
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
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [projectFilter, setProjectFilter] = useState<string>(() => {
    // Load from localStorage on initialization
    if (typeof window !== 'undefined') {
      return localStorage.getItem('taskboard-project-filter') || "all";
    }
    return "all";
  });
  const [tagFilter, setTagFilter] = useState<string[]>(() => {
    // Load from localStorage on initialization
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('taskboard-tag-filter');
      return saved ? JSON.parse(saved) : [];
    }
    return [];
  });

  const { user } = useAuth();
  
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('taskboard-project-filter', projectFilter);
    }
  }, [projectFilter]);
  
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('taskboard-tag-filter', JSON.stringify(tagFilter));
    }
  }, [tagFilter]);
  
  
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
        const next: BoardState = { ...prev };
        
        // Find and update the task in its current column
        for (const col of Object.keys(prev) as ColumnKey[]) {
          const taskIndex = prev[col].findIndex((t) => t.taskId === update.taskId);
          if (taskIndex !== -1) {
            const merged = { ...prev[col][taskIndex], ...update };
            const newStatus = (merged.status ?? col) as ColumnKey;
            
            // If status changed, move to new column
            if (newStatus !== col) {
              next[col] = prev[col].filter((t) => t.taskId !== update.taskId);
              next[newStatus] = [...prev[newStatus], merged]; // Add to end of new column
            } else {
              // Status didn't change, update in place to preserve order
              next[col] = [...prev[col]];
              next[col][taskIndex] = merged;
            }
            break;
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

  // Function to sort tasks by priority and due date
  const sortTasksByPriority = (tasks: Task[]): Task[] => {
    return [...tasks].sort((a, b) => {
      // First sort by priority (higher number = higher priority)
      const priorityA = typeof a.priority === 'number' ? a.priority : 
                       typeof a.priority === 'string' ? parseInt(a.priority) || 0 : 0;
      const priorityB = typeof b.priority === 'number' ? b.priority : 
                       typeof b.priority === 'string' ? parseInt(b.priority) || 0 : 0;
      
      if (priorityA !== priorityB) {
        return priorityB - priorityA; // Higher priority first
      }
      
      // If same priority, sort by due date (earlier dates first)
      if (a.due_date && b.due_date) {
        const dateA = new Date(a.due_date.split('-').reverse().join('-'));
        const dateB = new Date(b.due_date.split('-').reverse().join('-'));
        return dateA.getTime() - dateB.getTime();
      }
      
      // If one has due date and other doesn't, prioritize the one with due date
      if (a.due_date && !b.due_date) return -1;
      if (!a.due_date && b.due_date) return 1;
      
      return 0;
    });
  };

  const filtered = useMemo<BoardState>(() => {
    const q = query.trim().toLowerCase();
    const priority = priorityFilter;
    const project = projectFilter;
    const tags = tagFilter;
    
    let filteredBoard = board;
    
    if (q) {
      const match = (t: Task) =>
        t.title.toLowerCase().includes(q) ||
        (t.description ?? "").toLowerCase().includes(q) ||
        (t.tags ?? "").toLowerCase().includes(q) ||
        (t.project ?? "").toLowerCase().includes(q) ||
        (t.assigned_users ?? []).join(",").toLowerCase().includes(q);
      
      filteredBoard = {
        to_do: board.to_do.filter(match),
        in_progress: board.in_progress.filter(match),
        done: board.done.filter(match),
        blocked: board.blocked.filter(match),
      };
    }
    
    if (priority !== "all") {
      const priorityMatch = (t: Task) => {
        const taskPriority = typeof t.priority === 'number' ? t.priority : 
                           typeof t.priority === 'string' ? parseInt(t.priority) || 0 : 0;
        
        switch (priority) {
          case "high":
            return taskPriority >= 8;
          case "medium":
            return taskPriority >= 4 && taskPriority <= 7;
          case "low":
            return taskPriority >= 1 && taskPriority <= 3;
          default:
            return true;
        }
      };
      
      filteredBoard = {
        to_do: filteredBoard.to_do.filter(priorityMatch),
        in_progress: filteredBoard.in_progress.filter(priorityMatch),
        done: filteredBoard.done.filter(priorityMatch),
        blocked: filteredBoard.blocked.filter(priorityMatch),
      };
    }
    
    if (project !== "all") {
      const projectMatch = (t: Task) => {
        return t.project === project;
      };
      
      filteredBoard = {
        to_do: filteredBoard.to_do.filter(projectMatch),
        in_progress: filteredBoard.in_progress.filter(projectMatch),
        done: filteredBoard.done.filter(projectMatch),
        blocked: filteredBoard.blocked.filter(projectMatch),
      };
    }
    
    // Apply tag filter
    if (tags.length > 0) {
      const tagMatch = (t: Task) => {
        if (!t.tags) return false;
        const taskTags = t.tags.split(',').map(tag => tag.trim().toLowerCase());
        // Check if any of the selected tags match any of the task's tags
        return tags.some(selectedTag => 
          taskTags.some(taskTag => taskTag.includes(selectedTag.toLowerCase()))
        );
      };
      
      filteredBoard = {
        to_do: filteredBoard.to_do.filter(tagMatch),
        in_progress: filteredBoard.in_progress.filter(tagMatch),
        done: filteredBoard.done.filter(tagMatch),
        blocked: filteredBoard.blocked.filter(tagMatch),
      };
    }
    
    return {
      to_do: sortTasksByPriority(filteredBoard.to_do),
      in_progress: sortTasksByPriority(filteredBoard.in_progress),
      done: sortTasksByPriority(filteredBoard.done),
      blocked: sortTasksByPriority(filteredBoard.blocked),
    };
  }, [query, priorityFilter, projectFilter, tagFilter, board]);

  function onDragEnd(result: any) {
    const { source, destination, draggableId } = result;
    if (!destination) return;
    const from = source.droppableId as ColumnKey;
    const to = destination.droppableId as ColumnKey;
    if (from === to && source.index === destination.index) return;

    setBoard((prev) => {
      // Find the task by draggableId (which is the taskId) instead of using index
      const taskToMove = prev[from].find((task) => task.taskId === draggableId);
      if (!taskToMove) return prev;

      const next: BoardState = {
        ...prev,
        [from]: prev[from].filter((task) => task.taskId !== draggableId),
        [to]: from === to ? prev[from].filter((task) => task.taskId !== draggableId) : [...prev[to]]
      };

      taskToMove.status = to;
      next[to].splice(destination.index, 0, taskToMove);

      fetch("http://localhost:5702/update_task_status", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: taskToMove.taskId, status: to }),
      }).catch((err) => console.error("Error updating task:", err));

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

  return { board, filtered, query, setQuery, priorityFilter, setPriorityFilter, projectFilter, setProjectFilter, tagFilter, setTagFilter, onDragEnd, onDelete };
}