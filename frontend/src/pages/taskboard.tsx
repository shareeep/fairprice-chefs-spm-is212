import React, { useEffect, useMemo, useState } from "react";
import Topbar from "@/components/topbar";
import TaskCard, { Task } from "@/components/taskcard";
import { DragDropContext, Droppable, Draggable, type DropResult } from "@hello-pangea/dnd";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { io } from "socket.io-client";
const socket = io("http://localhost:5702");

/** Column/status keys expected from backend */
type ColumnKey = "to_do" | "in_progress" | "done" | "blocked";
type BoardState = Record<ColumnKey, Task[]>;

/** Project dropdown options (dummy list for now) */
const PROJECTS = ["PRJ-123", "Website Redesign", "Mobile App"];

/** Group tasks into board columns by their status */
function groupByStatus(tasks: Task[]): BoardState {
  const empty: BoardState = { to_do: [], in_progress: [], done: [], blocked: [] };
  for (const t of tasks) {
    const col = (t.status ?? "to_do") as ColumnKey;
    (empty[col] ?? empty.to_do).push(t);
  }
  return empty;
}

/** Convert a comma-separated string to string[] */
const parseCSV = (s: string) =>
  s.split(",").map((x) => x.trim()).filter(Boolean);

export default function TaskBoard() {
  const [board, setBoard] = useState<BoardState>({
    to_do: [], in_progress: [], done: [], blocked: [],
  });

  const [query, setQuery] = useState("");
  const [openTask, setOpenTask] = useState<Task | null>(null);

  /** Create Task modal state */
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState<"Low" | "Medium" | "High">("Low");
  const [newAssignees, setNewAssignees] = useState(""); // "user003,user004"
  const [newTags, setNewTags] = useState("");           // "frontend,urgent"
  const [newProject, setNewProject] = useState(PROJECTS[0]);
  const [newDueDate, setNewDueDate] = useState("");
  const [newColumn, setNewColumn] = useState<ColumnKey>("to_do");

  /** FETCH tasks for ownerId=user002 (you said this is already wired). */
  useEffect(() => {
    let ignore = false;
  
    const handleTaskCreated = (task: Task) => {
      setBoard((prev) => ({ ...prev, to_do: [...prev.to_do, task] }));
    };
  
    socket.on("task_created", handleTaskCreated);
    socket.on("task_moved", (update: { taskId: string, status: ColumnKey }) => {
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
  
    (async () => {
      try {
        const res = await fetch("http://localhost:5702/get_tasks/user002");
        const tasks: Task[] = await res.json();
        if (!ignore) setBoard(groupByStatus(tasks));
      } catch (e) {
        console.error("Failed to fetch tasks", e);
      }
    })();
  
    return () => {
      ignore = true;
      socket.off("task_created", handleTaskCreated);
    };
  }, []);
  

  /** Search across multiple fields */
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

  /** Drag & drop across columns */
  function onDragEnd(result: DropResult) {
    const { source, destination } = result;
    if (!destination) return; 
    const from = source.droppableId as ColumnKey;
    const to = destination.droppableId as ColumnKey;
    if (from === to && source.index === destination.index) return; 
    setBoard((prev) => {
      const next: BoardState = {
        ...prev,
        [from]: [...prev[from]],
        [to]: [...prev[to]],
      }; 
      const [moved] = next[from].splice(source.index, 1);
      moved.status = to; 
      // put request to backend
      fetch('http://localhost:5702/update_task_status', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          taskId: moved.taskId,
          status: to,
        }),
      })
      .then((res) => {
        if (!res.ok) {
          console.error("Failed to update status:", res.status);
        }
      })
      .catch((err) => console.error("Error updating task:", err));
      next[to].splice(destination.index, 0, moved);
      return next;
    });
  }
  function createTask() {
    if (!newTitle.trim()) return;
    const payload = {
      creatorId: "user002",         // we need to get current user from local storage ##EDIT
      ownerId: "user002",           //  we need to get current user from local storage ##EDIT
      title: newTitle.trim(),
      description: newDesc.trim(),
      priority: newPriority,
      assigned_users: parseCSV(newAssignees),
      tags: newTags.trim(),
      project: newProject,
      due_date: newDueDate,
    };
  
    fetch("http://localhost:5702/add_task", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.code === 200) {
          console.log("Task created:", data.inserted_id);

        } else {
          console.error("Backend error:", data.message);
        }
      })
      .catch((err) => {
        console.error("Request failed:", err);
      });
  
    // reset + close
    setShowCreate(false);
    setNewTitle("");
    setNewDesc("");
    setNewPriority("Low");
    setNewAssignees("");
    setNewTags("");
    setNewProject(PROJECTS[0]);
    setNewColumn("to_do");
  }
  

  return (
    <div className="min-h-dvh bg-[#f5f6f8]">
      <Topbar />

      <main className="max-w-[1200px] mx-auto px-6 py-6">
        <h1 className="text-3xl md:text-4xl font-extrabold mb-4">
          Welcome Back, User 001!
        </h1>

        <Card className="shadow-soft min-h-[calc(100vh-150px)]">
          <CardHeader className="pb-3">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <CardTitle className="justify-self-start text-lg font-extrabold">
                Your Task Board
              </CardTitle>

              {/* centered search */}
              <div className="justify-self-center flex gap-2">
                <Input
                  className="w-80"
                  type="search"
                  placeholder="Search tasks..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <Button variant="outline">Search</Button>
              </div>

              <div className="justify-self-end flex items-center gap-2">
                <div className="w-52 h-3 rounded-full bg-black/10" />
                <Button variant="secondary" size="icon" onClick={() => setShowCreate(true)}>＋</Button>
                <Button variant="secondary" size="icon">⋮</Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-4">
            <DragDropContext onDragEnd={onDragEnd}>
              <div className="grid gap-3 md:grid-cols-4">
                {(["to_do", "in_progress", "done", "blocked"] as ColumnKey[]).map((col) => (
                  <Droppable droppableId={col} key={col}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className={`bg-gray-50 border border-black/5 rounded-xl p-3 min-h-[320px] flex flex-col gap-3 ${
                          snapshot.isDraggingOver ? "outline outline-2 outline-dashed outline-black/15 -outline-offset-4" : ""
                        }`}
                      >
                        <div className="font-bold mb-1">
                          {col === "to_do" ? "To-Do" :
                           col === "in_progress" ? "In Progress" :
                           col === "done" ? "Done" : "Blocked"}
                        </div>

                        {filtered[col].length ? (
                          filtered[col].map((t, idx) => (
                            <Draggable draggableId={(t.taskId ?? `${t.title}-${idx}`)} index={idx} key={(t.taskId ?? `${t.title}-${idx}`)}>
                              {(dragProvided, dragSnapshot) => (
                                <div
                                  ref={dragProvided.innerRef}
                                  {...dragProvided.draggableProps}
                                  {...dragProvided.dragHandleProps}
                                  className={dragSnapshot.isDragging ? "rotate-[0.2deg]" : ""}
                                >
                                  <TaskCard task={t} onOpen={setOpenTask} />
                                </div>
                              )}
                            </Draggable>
                          ))
                        ) : (
                          <div className="border border-dashed border-black/20 rounded-lg py-6 text-center text-sm text-black/60">
                            No tasks
                          </div>
                        )}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                ))}
              </div>
            </DragDropContext>
          </CardContent>
        </Card>
      </main>

      {/* Task details modal (click card) */}
      <Dialog open={!!openTask} onOpenChange={(o) => !o && setOpenTask(null)}>
      <DialogContent className="max-w-[560px]">
        <DialogHeader>
          <DialogTitle>{openTask?.title}</DialogTitle>
        </DialogHeader>

        {/* Task ID */}
        {openTask?.taskId && (
          <div className="text-xs text-black/60 mb-2">ID: {openTask.taskId}</div>
        )}

        {/* Description */}
        <div className="text-sm text-black/70 mb-3">
          {openTask?.description || "No description."}
        </div>

        {/* Assignment info */}
        <div className="text-sm text-black/80 space-y-1 mb-3">
          {openTask?.creatorId && (
            <div>Created by: <span className="font-medium">{openTask.creatorId}</span></div>
          )}
          {openTask?.ownerId && (
            <div>Main assignment to: <span className="font-medium">{openTask.ownerId}</span></div>
          )}
        </div>

        {/* Other metadata */}
        <div className="mt-2 space-y-1 text-sm">
          {openTask?.priority && <div>Priority: {openTask.priority}</div>}
          {openTask?.project && <div>Project: {openTask.project}</div>}
          {!!(openTask?.assigned_users?.length) && (
            <div>Assignees: {openTask!.assigned_users!.join(", ")}</div>
          )}
          {openTask?.tags && <div>Tags: {openTask.tags}</div>}
          {openTask?.due_date && <div>Due Date: {openTask.due_date}</div>}
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Close</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>

      {/* Create task modal */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-[560px]">
          <DialogHeader><DialogTitle>Create New Task</DialogTitle></DialogHeader>

          <div className="space-y-3">
            <div>
              <Label htmlFor="title">Title</Label>
              <Input id="title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g., Fix homepage bug" />
            </div>

            <div>
              <Label htmlFor="desc">Description</Label>
              <Textarea id="desc" rows={3} value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Details…" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Priority</Label>
                <Select value={newPriority} onValueChange={(v: "Low" | "Medium" | "High") => setNewPriority(v)}>
                  <SelectTrigger><SelectValue placeholder="Select priority" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Low">Low</SelectItem>
                    <SelectItem value="Medium">Medium</SelectItem>
                    <SelectItem value="High">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Project</Label>
                <Select value={newProject} onValueChange={(v) => setNewProject(v)}>
                  <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
                  <SelectContent>
                    {PROJECTS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="assignees">Assigned Users (comma-separated)</Label>
              <Input id="assignees" value={newAssignees} onChange={(e) => setNewAssignees(e.target.value)} placeholder="user003,user004" />
            </div>

            <div>
              <Label htmlFor="tags">Tags (comma-separated)</Label>
              <Input id="tags" value={newTags} onChange={(e) => setNewTags(e.target.value)} placeholder="frontend,urgent" />
            </div>
            <div>
  <Label htmlFor="due_date">Due Date</Label>
  <Input
    id="due_date"
    type="date"
    min={new Date().toISOString().split("T")[0]} 
    onChange={(e) => {
      const [yyyy, mm, dd] = e.target.value.split("-");
      setNewDueDate(`${dd}-${mm}-${yyyy}`);
    }}
    placeholder="DD-MM-YYYY"
  />
</div>
          </div>

          <DialogFooter className="mt-2">
            <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
            <Button onClick={createTask}>Create Task</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
