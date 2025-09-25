//DEPRECIATED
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
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";

import { X } from "lucide-react";
import { io } from "socket.io-client";
import { cn } from "@/lib/utils";

const socket = io("http://localhost:5702");

type ColumnKey = "to_do" | "in_progress" | "done" | "blocked";
type BoardState = Record<ColumnKey, Task[]>;

const PROJECTS = ["PRJ-123", "Website Redesign", "Mobile App"];
const USERS = ["user001", "user002", "user003", "user004", "user005"];

function groupByStatus(tasks: Task[]): BoardState {
  const empty: BoardState = { to_do: [], in_progress: [], done: [], blocked: [] };
  for (const t of tasks) (empty[(t.status ?? "to_do") as ColumnKey] ?? empty.to_do).push(t);
  return empty;
}

export default function TaskBoard() {
  const [board, setBoard] = useState<BoardState>({ to_do: [], in_progress: [], done: [], blocked: [] });

  const [query, setQuery] = useState("");
  const [openTask, setOpenTask] = useState<Task | null>(null);

  // Create
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState<"Low" | "Medium" | "High">("Low");
  const [newAssignees, setNewAssignees] = useState<string[]>([]);
  const [newTags, setNewTags] = useState("");
  const [newProject, setNewProject] = useState(PROJECTS[0]);
  const [newDueDate, setNewDueDate] = useState("");
  const [newColumn, setNewColumn] = useState<ColumnKey>("to_do");
  const isCreateDisabled = !newTitle.trim() || !newDesc.trim() || !newDueDate.trim();

  // Edit
  const [showEdit, setShowEdit] = useState(false);
  const [editDraft, setEditDraft] = useState<Task | null>(null);
  const [editDueDate, setEditDueDate] = useState("");
  const [editAssignees, setEditAssignees] = useState<string[]>([]);
  const isEditDisabled = !editDraft?.title?.trim() || !editDraft?.description?.trim() || !editDueDate.trim();

  // Fetch tasks
  useEffect(() => {
    let ignore = false;

    const handleTaskCreated = (task: Task) => {
      setBoard((prev) => ({ ...prev, to_do: [task, ...prev.to_do] }));
    };

    socket.on("task_created", handleTaskCreated);

    //socket for updating task status on board movement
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

    //socket for task deletion
    socket.on("task_deleted", (data: { taskId: string }) => {
      console.log("Task deleted event:", data);
      setBoard((prev) => {
        const next: BoardState = {
          to_do: prev.to_do.filter(t => t.taskId !== data.taskId),
          in_progress: prev.in_progress.filter(t => t.taskId !== data.taskId),
          done: prev.done.filter(t => t.taskId !== data.taskId),
          blocked: prev.blocked.filter(t => t.taskId !== data.taskId),
        };
        return next;
      });
    });
    //socket listener for edit to task details
    socket.on("task_updated", (update: any) => {
      console.log("Task updated event:", update);
      setBoard((prev) => {
        const next: BoardState = { to_do: [], in_progress: [], done: [], blocked: [] };
        for (const col of Object.keys(prev) as ColumnKey[]) {
          for (const task of prev[col]) {
            if (task.taskId === update.taskId) {
              // merge updated fields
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
        const res = await fetch("http://localhost:5702/get_tasks/user002");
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
  }, []);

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

  function onDragEnd(result: DropResult) {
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

  function createTask() {
    if (isCreateDisabled) return;
    const payload = {
      creatorId: "user002", // ##EDIT NEED TO CHANGE TO WHOEVER CEREATE
      ownerId: "user002", //##EDIT NEED TO CHANGE TO WHOEVER OWNS
      title: newTitle.trim(),
      description: newDesc.trim(),
      priority: newPriority,
      assigned_users: newAssignees,
      tags: newTags.trim(),
      project: newProject,
      due_date: newDueDate,
      status: newColumn,
    };

    fetch("http://localhost:5702/add_task", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(JSON.stringify(json));
      })
      .catch((err) => console.error("Create failed:", err))
      .finally(() => {
        setShowCreate(false);
        setNewTitle(""); setNewDesc(""); setNewPriority("Low");
        setNewAssignees([]); setNewTags(""); setNewProject(PROJECTS[0]);
        setNewColumn("to_do"); setNewDueDate("");
      });
  }

  function openEdit(t: Task) {
    setEditDraft({ ...t });
    setEditAssignees([...(t.assigned_users ?? [])]);
    setEditDueDate(t.due_date ?? "");
    setShowEdit(true);
  }

  function saveEdit() {
    if (!editDraft || isEditDisabled) return;
  
    const currentUserId = "user002"; // ##EDIT NEED TO CHANGE TO WHATEVER CURRENT USERID IS
  
    const basePayload: any = {
      taskId: editDraft.taskId,
      title: editDraft.title?.trim(),
      description: editDraft.description?.trim(),
      priority: editDraft.priority,
      tags: editDraft.tags?.trim(),
      project: editDraft.project,
      due_date: editDueDate,
    };
  
    if (editDraft.creatorId === currentUserId) {
      basePayload.assigned_users = editAssignees;
    }
  
    fetch("http://localhost:5702/update_task_details", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(basePayload),
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(JSON.stringify(json));
        setShowEdit(false);
        setOpenTask(null);
      })
      .catch((err) => console.error("Failed to update:", err));
  }

  function onDelete(taskId?: string) { 
    fetch(`http://localhost:5702/delete_task/${taskId}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
      },
    })
      .then(async (res) => {
        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.error || "Failed to delete task");
        }
        return res.json();
      })
      .then((data) => {
        console.log("Task deleted:", data);
      })
      .catch((err) => {
        console.error("Error deleting task:", err);
      });
  }
  

  return (
    <div className="min-h-dvh bg-[#f5f6f8]">
      <Topbar />

      <main className="max-w-[1200px] mx-auto px-6 py-6">
        <h1 className="text-3xl md:text-4xl font-extrabold mb-4">Welcome Back, User 001!</h1>

        <Card className="shadow-soft min-h-[calc(100vh-150px)]">
          <CardHeader className="pb-3">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <CardTitle className="justify-self-start text-lg font-extrabold">Your Task Board</CardTitle>

              <div className="justify-self-center flex gap-2">
                <Input className="w-80" type="search" placeholder="Search tasks..." value={query} onChange={(e) => setQuery(e.target.value)} />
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
                {(["to_do","in_progress","done","blocked"] as ColumnKey[]).map((col) => (
                  <Droppable droppableId={col} key={col}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className={cn("bg-gray-50 border border-black/5 rounded-xl p-3 min-h-[320px] flex flex-col gap-3",
                          snapshot.isDraggingOver && "outline outline-2 outline-dashed outline-black/15 -outline-offset-4")}
                      >
                        <div className="font-bold mb-1">
                          {col === "to_do" ? "To-Do" : col === "in_progress" ? "In Progress" : col === "done" ? "Done" : "Blocked"}
                        </div>

                        {filtered[col].length ? (
                          filtered[col].map((t, idx) => (
                            <Draggable draggableId={t.taskId ?? `${t.title}-${idx}`} index={idx} key={t.taskId ?? `${t.title}-${idx}`}>
                              {(dragProvided, dragSnapshot) => (
                                <div ref={dragProvided.innerRef} {...dragProvided.draggableProps} {...dragProvided.dragHandleProps}
                                     className={dragSnapshot.isDragging ? "rotate-[0.2deg]" : ""}>
                                  <TaskCard task={t} onOpen={setOpenTask} onDeleteClick={() => onDelete(t.taskId)} />
                                </div>
                              )}
                            </Draggable>
                          ))
                        ) : (
                          <div className="border border-dashed border-black/20 rounded-lg py-6 text-center text-sm text-black/60">No tasks</div>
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

      <Dialog open={!!openTask} onOpenChange={(o) => !o && setOpenTask(null)}>
        <DialogContent className="max-w-[560px]">
          <DialogHeader><DialogTitle>{openTask?.title}</DialogTitle></DialogHeader>

          {openTask?.taskId && <div className="text-xs text-black/60 mb-2">ID: {openTask.taskId}</div>}
          <div className="text-sm text-black/70 mb-3">{openTask?.description || "No description."}</div>

          <div className="text-sm text-black/80 space-y-1 mb-3">
            {openTask?.creatorId && <div>Created by: <span className="font-medium">{openTask.creatorId}</span></div>}
            {openTask?.ownerId && <div>Main assignment to: <span className="font-medium">{openTask.ownerId}</span></div>}
          </div>

          <div className="mt-2 space-y-1 text-sm">
            {openTask?.priority && <div>Priority: {openTask.priority}</div>}
            {openTask?.project && <div>Project: {openTask.project}</div>}
            {!!openTask?.assigned_users?.length && <div>Assignees: {openTask.assigned_users!.join(", ")}</div>}
            {openTask?.tags && <div>Tags: {openTask.tags}</div>}
            {openTask?.due_date && <div>Due Date: {openTask.due_date}</div>}
          </div>

          <DialogFooter className="gap-2">
            <DialogClose asChild><Button variant="outline">Close</Button></DialogClose>
            {openTask && <Button onClick={() => openEdit(openTask)}>Edit</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create task */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-[560px]">
          <DialogHeader><DialogTitle>Create New Task</DialogTitle></DialogHeader>

          <div className="space-y-3">
            <div><Label htmlFor="title">Title</Label>
              <Input id="title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g., Fix homepage bug" />
            </div>

            <div><Label htmlFor="desc">Description</Label>
              <Textarea id="desc" rows={3} value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Details…" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Priority</Label>
                <Select value={newPriority} onValueChange={(v: "Low"|"Medium"|"High") => setNewPriority(v)}>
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
                  <SelectContent>{PROJECTS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
      
            <div>
              
              <Label>Assigned Users</Label>
              <UserMultiSelect value={newAssignees} onChange={setNewAssignees} options={USERS} placeholder="Search users…" /> 
            </div>

            <div><Label htmlFor="tags">Tags (comma-separated)</Label>
              <Input id="tags" value={newTags} onChange={(e) => setNewTags(e.target.value)} placeholder="frontend,urgent" />
            </div>

            <div>
              <Label htmlFor="due_date">Due Date</Label>
              <Input id="due_date" type="date" min={new Date().toISOString().split("T")[0]}
                onChange={(e) => { const [yyyy,mm,dd] = e.target.value.split("-"); setNewDueDate(`${dd}-${mm}-${yyyy}`); }}
                placeholder="DD-MM-YYYY" />
            </div>
          </div>

          <DialogFooter className="mt-2">
            <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
            <Button onClick={createTask} disabled={isCreateDisabled}>Create Task</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showEdit} onOpenChange={setShowEdit}>
        <DialogContent className="max-w-[560px]">
          <DialogHeader><DialogTitle>Edit Task</DialogTitle></DialogHeader>

          <div className="space-y-3">
            <div><Label htmlFor="e_title">Title</Label>
              <Input id="e_title" value={editDraft?.title ?? ""} onChange={(e) => setEditDraft((d) => (d ? { ...d, title: e.target.value } : d))} />
            </div>

            <div><Label htmlFor="e_desc">Description</Label>
              <Textarea id="e_desc" rows={3} value={editDraft?.description ?? ""} onChange={(e) => setEditDraft((d) => (d ? { ...d, description: e.target.value } : d))} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Priority</Label>
                <Select value={editDraft?.priority ?? "Low"} onValueChange={(v: "Low"|"Medium"|"High") => setEditDraft((d) => (d ? { ...d, priority: v } : d))}>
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
                <Select value={editDraft?.project ?? PROJECTS[0]} onValueChange={(v) => setEditDraft((d) => (d ? { ...d, project: v } : d))}>
                  <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
                  <SelectContent>{PROJECTS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>

            {editDraft?.creatorId === "user002" && ( //##EDIT Need to change user002 to whatever the current userId is
  <div>
    <Label>Assigned Users</Label>
    <UserMultiSelect
      value={editAssignees}
      onChange={setEditAssignees}
      options={USERS}
      placeholder="Search users…"
    />
  </div>
)}

            <div><Label htmlFor="e_tags">Tags (comma-separated)</Label>
              <Input id="e_tags" value={editDraft?.tags ?? ""} onChange={(e) => setEditDraft((d) => (d ? { ...d, tags: e.target.value } : d))} />
            </div>

            <div>
              <Label htmlFor="e_due">Due Date</Label>
              <Input id="e_due" type="date" onChange={(e) => { const [yyyy,mm,dd] = e.target.value.split("-"); setEditDueDate(`${dd}-${mm}-${yyyy}`); }}
                     placeholder="DD-MM-YYYY" />
              {editDraft?.due_date && <div className="text-xs text-black/60 mt-1">Current: {editDraft.due_date}</div>}
            </div>
          </div>

          <DialogFooter className="mt-2">
            <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
            <Button onClick={saveEdit} disabled={isEditDisabled}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function UserMultiSelect({
  value, onChange, options, placeholder
}: { value: string[]; onChange: (v: string[]) => void; options: string[]; placeholder?: string;}) {
  const [open, setOpen] = useState(false);
  function toggleUser(u: string) { onChange(value.includes(u) ? value.filter((x) => x !== u) : [...value, u]); }

  return (
    <div>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" role="combobox" className="w-full justify-between">
            {value.length ? `${value.length} selected` : "Select users"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[320px] p-0">
          <Command>
            <CommandInput placeholder={placeholder ?? "Search…"} />
            <CommandEmpty>No users found.</CommandEmpty>
            <CommandList>
              <CommandGroup>
                {options.map((u) => (
                  <CommandItem key={u} onSelect={() => toggleUser(u)}>
                    <div className={cn("mr-2 h-3 w-3 rounded border", value.includes(u) ? "bg-black" : "bg-transparent")} />
                    {u}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {!!value.length && (
        <div className="mt-2 flex flex-wrap gap-1">
          {value.map((u) => (
            <span key={u} className="inline-flex items-center gap-1 rounded-full bg-black/10 px-2 py-0.5 text-xs">
              {u}
              <button className="text-black/60 hover:text-black" onClick={() => onChange(value.filter((x) => x !== u))} aria-label={`remove ${u}`}>
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}