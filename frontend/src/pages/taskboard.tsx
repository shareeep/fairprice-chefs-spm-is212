import React, { useState } from "react";
import TaskCard, { Task } from "@/components/taskcard";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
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
import { cn } from "@/lib/utils";
import { useTaskBoard, ColumnKey } from "@/hooks/useTaskBoard";
import { useAuth } from "@/hooks/useAuth";
import { useUserMap } from "@/hooks/useUsers";
import { supabase } from "@/lib/supabase";


const STATUS_LABELS: Record<string, string> = {
  to_do: "To Do",
  in_progress: "In Progress",
  done: "Done",
  blocked: "Blocked",
  "Not Started": "To Do",
  "In Progress": "In Progress",
  "Completed": "Done",
};

export default function TaskBoard() {
  const { user } = useAuth();
  const currentUserId = user.id;
  const currentUserRole = user.role;

  const [USERS, setUsers] = React.useState<any[]>([]);
  const [ALLUSERS, setAllUsers] = React.useState<any[]>([]);
  const [PROJUSERS, setProjUsers] = React.useState<any[]>([]);
  const [PROJECTS, setProjects] = React.useState<any[]>([]);
  const [selectedOwnerId, setSelectedOwnerId] = React.useState<string>(currentUserId);

  // Create task
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState<"Low" | "Medium" | "High">("Low");
  const [newAssignees, setNewAssignees] = useState<string[]>([]);
  const [newTags, setNewTags] = useState("");
  const [newProject, setNewProject] = useState<any>(PROJECTS[0]);
  const [newDueDate, setNewDueDate] = useState("");
  const [newColumn, setNewColumn] = useState<ColumnKey>("to_do");
  const isCreateDisabled = !newTitle.trim() || !newDesc.trim() || !newDueDate.trim();

  // Edit task
  const [showEdit, setShowEdit] = useState(false);
  const [editDraft, setEditDraft] = useState<Task | null>(null);
  const [editDueDate, setEditDueDate] = useState("");
  const [editAssignees, setEditAssignees] = useState<string[]>([]);
  const isEditDisabled = !editDraft?.title?.trim() || !editDraft?.description?.trim() || !editDueDate.trim();

  // Subtasks state
  const [taskSubtasks, setTaskSubtasks] = React.useState<Subtask[]>([]);
  const [loadingSubtasks, setLoadingSubtasks] = React.useState(false);

  const [openTask, setOpenTask] = useState<Task | null>(null);
  React.useEffect(() => {
    if (!openTask?.taskId) {
      setTaskSubtasks([]);
      return;
    }
    setLoadingSubtasks(true);
    fetch(`http://localhost:5799/get_subtasks/${openTask.taskId}`)
      .then((res) => res.json())
      .then((data) => {
        // backend might return array 
        setTaskSubtasks((Array.isArray(data) ? data : (data?.subtasks ?? [])) as Subtask[]);
      })
      .catch((err) => {
        console.error("Error fetching subtasks:", err);
        setTaskSubtasks([]);
      })
      .finally(() => setLoadingSubtasks(false));
  }, [openTask?.taskId]);

  // Subtask UI state
  const [openSubtask, setOpenSubtask] = useState<Subtask | null>(null);
  const [showAddSubtask, setShowAddSubtask] = useState(false);
  const [newSubTitle, setNewSubTitle] = useState("");
  const [newSubDesc, setNewSubDesc] = useState("");
  const [newSubPriority, setNewSubPriority] = useState<number | "">("");
  const [newSubDue, setNewSubDue] = useState("");
  const [newSubAssignees, setNewSubAssignees] = useState<string[]>([]);
  const [editSubDraft, setEditSubDraft] = useState<Subtask | null>(null);
  const [showEditSubtask, setShowEditSubtask] = useState(false);
  const [confirmDeleteSubtask, setConfirmDeleteSubtask] = useState<Subtask | null>(null);

  // validation: required fields
  const isAddSubtaskDisabled = !(
    newSubTitle.trim() &&
    newSubDesc.trim() &&
    typeof newSubPriority === "number" &&
    newSubPriority >= 1 &&
    newSubPriority <= 10 &&
    newSubDue.trim() &&
    !!selectedOwnerId &&
    newSubAssignees.length > 0 &&
    openTask
  );

  React.useEffect(() => {
    fetch(`http://localhost:5710/get_users?currentUserRole=${encodeURIComponent(currentUserRole)}&currentUserId=${encodeURIComponent(currentUserId)}`)
      .then(res => res.json())
      .then(data => setUsers(data))
      .catch(err => console.error(err));
  }, [currentUserRole, currentUserId]);

  React.useEffect(() => {
    fetch(`http://localhost:5710/get_all_users`)
      .then(res => res.json())
      .then(data => setAllUsers(data))
      .catch(err => console.error(err));
  });


//XXX
React.useEffect(() => {

  if (showAddSubtask && openTask?.taskId) {
    fetch(`http://localhost:5702/get_task_users/${openTask.taskId}/${currentUserId}`)
      .then((res) => res.json())
      .then((data) => {
        console.log("Task members fetched:", data);
        setProjUsers(data.task_users|| []);
      })
      .catch((err) => console.error("Error fetching task members:", err));
  }
}, [showAddSubtask, openTask?.taskId,currentUserId]);

React.useEffect(() => {

  if (showEditSubtask && openTask?.taskId) {
    fetch(`http://localhost:5702/get_task_users/${openTask.taskId}/${currentUserId}`)
      .then((res) => res.json())
      .then((data) => {
        console.log("Task members fetched:", data);
        setProjUsers(data.task_users || []);
      })
      .catch((err) => console.error("Error fetching task members:", err));
  }
}, [showEditSubtask, openTask?.taskId,currentUserId]);

  React.useEffect(() => {
    fetch(`http://localhost:5769/projects/by-user/${currentUserId}`)
      .then(res => res.json())
      .then(data => setProjects(data.projects || []))
      .catch(err => console.error(err));
  }, [currentUserId]);

  const PROJARR = Object.entries(PROJECTS).map(([id, name]) => ({ project_id: id, name }));
  const projectMap = React.useMemo(() => {
    const map: Record<string, string> = {};
    PROJARR.forEach(p => { map[p.project_id] = p.name as string; });
    return map;
  }, [PROJARR]);

  React.useEffect(() => {
    setNewAssignees(prev => prev.filter(a => a !== selectedOwnerId));
  }, [selectedOwnerId]);

  const { filtered, query, setQuery, onDragEnd, onDelete } = useTaskBoard(currentUserId);

  const allUserIds = [
    ...new Set(
      Object.values(filtered)
        .flat()
        .flatMap((t: Task) => [t.creatorId, t.ownerId, ...(t.assigned_users ?? [])])
        .filter(Boolean) as string[]
    )
  ];
  const userMap = useUserMap(allUserIds);

  async function createTask() {
    if (isCreateDisabled) return;

    const membersArray = Array.from(new Set([currentUserId, ...newAssignees]));
    const cleanAssignees = newAssignees.filter(a => a !== selectedOwnerId);

    const {
      data: { session },
    } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (!token) return;

    const payload = {
      creatorId: currentUserId,
      ownerId: selectedOwnerId,
      title: newTitle.trim(),
      description: newDesc.trim(),
      priority: newPriority,
      assigned_users: cleanAssignees,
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
        return fetch(`http://localhost:5769/add_members/${newProject}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user_ids: membersArray }),
        });
      })
      .catch((err) => console.error("Create failed:", err))
      .finally(() => {
        setShowCreate(false);
        setNewTitle("");
        setNewDesc("");
        setNewPriority("Low");
        setNewAssignees([]);
        setNewTags("");
        setNewProject(PROJECTS[0]);
        setNewColumn("to_do");
        setNewDueDate("");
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

  //update subtask status
  async function updateSubtaskStatus(subtaskId: string, status: ColumnKey) {
    setTaskSubtasks((s) =>
      s.map((st) =>
        st.subtaskId === subtaskId ? { ...st, status } : st
      )
    );
    setOpenSubtask((cur) =>
      cur && cur.subtaskId === subtaskId ? { ...cur, status } : cur
    );

    try {
      const res = await fetch("http://localhost:5799/update_subtask_status", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subtaskId, status }),
      });

      const data = await res.json();

      if (!res.ok) {
        console.error("Backend error updating subtask:", data);
        alert("Failed to update subtask status!");
      } else {
        console.log("Subtask status updated successfully:", data);
      }
    } catch (err) {
      console.error("Network or server error:", err);
      alert("Error updating subtask status.");
    }
  }

  function openSubtaskDetail(st: Subtask) {
    setOpenSubtask(st);
  }

  //add subtask
  async function addSubtask() {
    if (!openTask) return;
    if (isAddSubtaskDisabled) {
      console.warn("Cannot add subtask — all fields are required.");
      return;
    }

    const payload = {
      parentTaskId: openTask.taskId ?? "",
      title: newSubTitle.trim(),
      description: newSubDesc.trim(),
      priority: Number(newSubPriority),
      due_date: newSubDue,
      creatorId: currentUserId,
      ownerId: selectedOwnerId,
      assigned_users: newSubAssignees,
      status: "to_do",
    };

    try {
      const res = await fetch("http://localhost:5799/add_subtask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || data.message || "Failed to create subtask");

      const createdSub: Subtask = {
        ...payload,
        subtaskId: data.inserted_id || data.subtaskId || `SUB-${Math.random().toString(36).slice(2, 8)}`,
        datetime_created: new Date().toISOString(),
      };

      setTaskSubtasks((prev) => [createdSub, ...prev]);

      setNewSubTitle("");
      setNewSubDesc("");
      setNewSubPriority("");
      setNewSubDue("");
      setNewSubAssignees([]);
      setShowAddSubtask(false);

    } catch (err) {
      console.error("Error creating subtask:", err);
      alert("Failed to create subtask. Please try again.");
    }
  }

  function openEditSubtask(st: Subtask) {
    setEditSubDraft({ ...st });
    setShowEditSubtask(true);
    setOpenSubtask(null);
  }

  //edit subtask
  async function saveEditSubtask() {
    if (!editSubDraft) return;

    try {
      const payload = {
        subtaskId: editSubDraft.subtaskId,
        title: editSubDraft.title?.trim(),
        description: editSubDraft.description?.trim(),
        priority: editSubDraft.priority,
        due_date: editSubDraft.due_date,
        assigned_users: editSubDraft.assigned_users ?? [],
      };

      const res = await fetch("http://localhost:5799/update_subtask_details", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Failed to update subtask");

      setTaskSubtasks((prev) =>
        prev.map((s) => (s.subtaskId === editSubDraft.subtaskId ? editSubDraft : s))
      );

      setOpenSubtask((cur) =>
        cur && cur.subtaskId === editSubDraft.subtaskId ? editSubDraft : cur
      );

      setShowEditSubtask(false);
      setEditSubDraft(null);
    } catch (err) {
      console.error("Update subtask error:", err);
    }
  }

  function deleteSubtask(id: string) {
    setTaskSubtasks((s) => s.filter((x) => x.subtaskId !== id));
    setOpenSubtask(null);
    setShowEditSubtask(false);
    setEditSubDraft(null);
  }



  // delete subtask (confirm)
  async function confirmDeleteNow() {
    if (!confirmDeleteSubtask) return;
    const subtaskId = confirmDeleteSubtask.subtaskId;
    try {
      const res = await fetch(`http://localhost:5799/delete_subtask/${subtaskId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to delete subtask");
      }

      setTaskSubtasks((prev) => prev.filter((st) => st.subtaskId !== subtaskId));

      setOpenSubtask(null);
      setShowEditSubtask(false);
      setEditSubDraft(null);
    } catch (error) {
      console.error("Delete failed:", error);
      alert("Failed to delete subtask.");
    } finally {
      setConfirmDeleteSubtask(null);
    }
  }

  return (
    <div className="min-h-dvh">
      {/* Page container */}
      <main className="mx-auto w-full max-w-7xl p-4 sm:p-6">
        <Card className="shadow-soft min-h-[calc(100vh-150px)]">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center gap-3">
              <CardTitle className="shrink-0">Your Task Board</CardTitle>

              <form onSubmit={(e) => e.preventDefault()} className="order-3 w-full sm:order-none sm:flex-1 min-w-0 flex items-center gap-2">
                <Input
                  type="search"
                  placeholder="Search tasks..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="w-full min-w-0"
                />
                <Button type="submit" variant="outline" className="shrink-0">Search</Button>
              </form>
              <div className="hidden sm:block flex-1" />

              <div className="ml-auto flex items-center gap-2">
                <div className="hidden sm:block w-52 h-3 rounded-full bg-black/10" />
                <Button className="cursor-pointer" variant="secondary" size="icon" onClick={() => setShowCreate(true)}>＋</Button>
                <Button className="cursor-pointer" variant="secondary" size="icon">⋮</Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-4">
            <DragDropContext onDragEnd={onDragEnd}>
              <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
                {(["to_do","in_progress","done","blocked"] as ColumnKey[]).map((col) => (
                  <Droppable droppableId={col} key={col}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className={cn(
                          "bg-gray-50 border border-black/5 rounded-xl p-3 min-h-[320px] flex flex-col gap-3",
                          snapshot.isDraggingOver && "outline outline-2 outline-dashed outline-black/15 -outline-offset-4"
                        )}
                      >
                        <div className="font-bold mb-1">
                          {col === "to_do" ? "To-Do" : col === "in_progress" ? "In Progress" : col === "done" ? "Done" : "Blocked"}
                        </div>

                        {filtered[col].length ? (
                          filtered[col].map((t: Task, idx: number) => (
                            <Draggable draggableId={t.taskId ?? `${t.title}-${idx}`} index={idx} key={t.taskId ?? `${t.title}-${idx}`}>
                              {(dragProvided, dragSnapshot) => (
                                <div
                                  ref={dragProvided.innerRef}
                                  {...dragProvided.draggableProps}
                                  {...dragProvided.dragHandleProps}
                                  className={dragSnapshot.isDragging ? "rotate-[0.2deg]" : ""}
                                >
                                  <TaskCard
                                    task={t}
                                    onOpen={setOpenTask}
                                    onDeleteClick={() => onDelete(t.taskId)}
                                    canDelete={currentUserId === t.creatorId}
                                    projectMap={projectMap}
                                  />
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

      {/* Details */}
      <Dialog open={!!openTask} onOpenChange={(o) => !o && setOpenTask(null)}>
        <DialogContent className="w-[95vw] max-w-lg sm:max-w-xl p-0">
          <div className="max-h-[85vh] flex flex-col">
            <div className="sticky top-0 z-20 bg-white border-b">
              <div className="p-4">
                <DialogHeader className="p-0">
                  <DialogTitle className="mb-2">{openTask?.title}</DialogTitle>
                </DialogHeader>

                {openTask?.taskId && (
                  <div className="text-xs text-black/60 mb-2">ID: {openTask.taskId}</div>
                )}

                <div className="text-sm text-black/70 mb-3">{openTask?.description || "No description."}</div>

                <div className="text-sm text-black/80 space-y-1 mb-1">
                  {openTask?.creatorId && (
                    <div>
                      Created by: <span className="font-medium">{userMap[openTask.creatorId]?.username ?? openTask.creatorId}</span>
                    </div>
                  )}
                  {openTask?.ownerId && (
                    <div>
                      Main assignment to: <span className="font-medium">{userMap[openTask.ownerId]?.username ?? openTask.ownerId}</span>
                    </div>
                  )}
                </div>

                <div className="mt-2 space-y-1 text-sm">
                  {openTask?.priority && <div>Priority: {openTask.priority}</div>}
                  {openTask?.project && (
                    <div>Project: {PROJARR.find(p => p.project_id === openTask.project)?.name ?? openTask.project}</div>
                  )}
                  {!!openTask?.assigned_users?.length && (
                    <div>Assignees: {openTask.assigned_users.map((id) => userMap[id]?.username ?? id).join(", ")}</div>
                  )}
                  {openTask?.tags && <div>Tags: {openTask.tags}</div>}
                  {openTask?.due_date && <div>Due Date: {openTask.due_date}</div>}
                </div>
              </div>
            </div>

            <div className="overflow-y-auto p-4 flex-1 space-y-4">
              {/* Subtasks summary */}
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Subtasks</h3>
                  <Button size="sm" variant="ghost" onClick={() => {
                    setShowAddSubtask((s) => {
                      const next = !s;
                      if (next) {
                        setNewSubTitle("");
                        setNewSubDesc("");
                        setNewSubPriority("");
                        setNewSubDue("");
                        setNewSubAssignees([]);
                      }
                      return next;
                    });
                  }}>{showAddSubtask ? "Cancel" : "Add subtask"}</Button>
                </div>

                {showAddSubtask && (
                  <div className="mt-3 rounded-md border p-3 bg-white">
                    <div className="grid gap-2">
                      <Input placeholder="Title" value={newSubTitle} onChange={(e) => setNewSubTitle(e.target.value)} />
                      <Textarea placeholder="Description" rows={2} value={newSubDesc} onChange={(e) => setNewSubDesc(e.target.value)} />
                      <div className="flex gap-2">
                        <div className="w-36">
                          <Label>Priority (1-10)</Label>
                          <Select value={newSubPriority === "" ? "" : String(newSubPriority)} onValueChange={(v: string) => setNewSubPriority(v === "" ? "" : Number(v))}>
                            <SelectTrigger><SelectValue placeholder="Priority" /></SelectTrigger>
                            <SelectContent>
                              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                                <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="flex-1">
                          <Label>Due date</Label>
                          <Input type="date" onChange={(e) => {
                            const [yyyy, mm, dd] = e.target.value.split("-");
                            setNewSubDue(`${dd}-${mm}-${yyyy}`);
                          }} />
                        </div>
                      </div>

                                              <UserMultiSelect
                          value={newSubAssignees}
                          onChange={setNewSubAssignees}
                          options={ALLUSERS.filter(u => 
                            PROJUSERS.includes(u.user_id) && u.user_id !== selectedOwnerId
                          ).map(u => ({ value: u.user_id, label: `${u.username} – ${u.department}` }))}
                          placeholder="Search users…"
                        />

                      <div className="flex items-center justify-between">
                        <div className="text-xs text-black/60">{isAddSubtaskDisabled ? "All fields are required" : "Ready to add"}</div>
                        <div className="flex gap-2">
                          <Button variant="secondary" onClick={() => {
                            setShowAddSubtask(false);
                            setNewSubTitle("");
                            setNewSubDesc("");
                            setNewSubPriority("");
                            setNewSubDue("");
                            setNewSubAssignees([]);
                          }}>Cancel</Button>
                          <Button onClick={addSubtask} disabled={isAddSubtaskDisabled}>Add</Button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {taskSubtasks.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {taskSubtasks.map((st) => (
                      <li key={st.subtaskId} className="rounded-md border p-2 bg-gray-50">
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <div className="text-xs text-black/60">ID: {st.subtaskId}</div>
                            <div className="font-medium">{st.title}</div>
                            <div className="text-xs mt-1">
                              <span className="mr-2">Priority: {st.priority}</span>
                              <span className="mr-2">Due: {st.due_date}</span>
                              <span className="mr-2">Assignee: {userMap[st.ownerId]?.username ?? st.ownerId}</span>
                            </div>
                            <div className="text-xs text-black/70 mt-1">
                              Status: {STATUS_LABELS[st.status ?? "to_do"] ?? st.status}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            <div className="text-xs text-black/50">
                              <Select value={String(st.status ?? "to_do")} onValueChange={(v: any) => updateSubtaskStatus(st.subtaskId, v as ColumnKey)} disabled=
                              {!( currentUserId === st.creatorId || currentUserId === st.ownerId ||(Array.isArray(st.assigned_users) && st.assigned_users.includes(currentUserId)))
                                }>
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
                              <Button size="sm" variant="ghost" onClick={() => openSubtaskDetail(st)}>View</Button>
                              {st.creatorId === currentUserId && (
                                <>
                                  <Button size="sm" variant="outline" onClick={() => openEditSubtask(st)}>Edit</Button>
                                  <Button size="sm" variant="outline" onClick={() => setConfirmDeleteSubtask(st)}>Delete</Button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="mt-3 text-sm text-black/60">No subtasks</div>
                )}
              </div>
            </div>

            <div className="border-t bg-white">
              <div className="p-4">
                <DialogFooter className="gap-2">
                  <DialogClose asChild>
                    <Button variant="outline">Close</Button>
                  </DialogClose>
                  {openTask && currentUserId === openTask.creatorId && (
                    <Button onClick={() => openEdit(openTask)}>Edit</Button>
                  )}
                </DialogFooter>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Subtask detail modal */}
      <Dialog open={!!openSubtask} onOpenChange={(o) => !o && setOpenSubtask(null)}>
        <DialogContent className="w-[95vw] max-w-md sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{openSubtask?.title}</DialogTitle>
          </DialogHeader>

          <div className="text-xs text-black/60 mb-2">Parent Task: {openSubtask?.parentTaskId}</div>
          <div className="text-xs text-black/60 mb-2">ID: {openSubtask?.subtaskId}</div>
          <div className="text-sm text-black/70 mb-3">{openSubtask?.description ?? "No description."}</div>

          <div className="text-sm text-black/80 space-y-1 mb-3">
            <div>Priority: {openSubtask?.priority}</div>
            <div>Due Date: {openSubtask?.due_date}</div>
            {openSubtask?.tags && <div>Tags: {openSubtask?.tags}</div>}
            <div>Created By: {userMap[openSubtask?.creatorId ?? ""]?.username ?? openSubtask?.creatorId}</div>
            <div>Main Assignee: {userMap[openSubtask?.ownerId ?? ""]?.username ?? openSubtask?.ownerId}</div>
            {!!openSubtask?.assigned_users?.length && (
              <div>Assignees: {openSubtask.assigned_users.map((id: string) => userMap[id]?.username ?? id).join(", ")}</div>
            )}
            <div>Status: {STATUS_LABELS[openSubtask?.status ?? "to_do"] || openSubtask?.status}</div>
          </div>

          <DialogFooter className="gap-2">
            <DialogClose asChild><Button variant="outline">Close</Button></DialogClose>
            {openSubtask?.creatorId === currentUserId && (
              <>
                <Button onClick={() => { openEditSubtask(openSubtask); }} >Edit</Button>
                <Button variant="destructive" onClick={() => openSubtask && setConfirmDeleteSubtask(openSubtask)}>Delete</Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm delete subtask dialog */}
      <Dialog open={!!confirmDeleteSubtask} onOpenChange={(o) => !o && setConfirmDeleteSubtask(null)}>
        <DialogContent className="w-[90vw] max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirm delete</DialogTitle>
          </DialogHeader>

          <div className="py-2 text-sm text-black/80">
            Are you sure you want to delete this subtask?
            <div className="mt-2 font-medium">{confirmDeleteSubtask?.title}</div>
            <div className="text-xs text-black/60 mt-1">This action cannot be undone.</div>
          </div>

          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button variant="secondary" onClick={() => setConfirmDeleteSubtask(null)}>Cancel</Button>
            </DialogClose>
            <Button variant="destructive" onClick={confirmDeleteNow}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit subtask dialog */}
      <Dialog open={showEditSubtask} onOpenChange={setShowEditSubtask}>
        <DialogContent className="w-[95vw] max-w-md sm:max-w-lg">
          <DialogHeader><DialogTitle>Edit Subtask</DialogTitle></DialogHeader>

          <div className="space-y-3">
            <div>
              <Label>Title</Label>
              <Input value={editSubDraft?.title ?? ""} onChange={(e) => setEditSubDraft((d) => d ? { ...d, title: e.target.value } : d)} />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea rows={3} value={editSubDraft?.description ?? ""} onChange={(e) => setEditSubDraft((d) => d ? { ...d, description: e.target.value } : d)} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Priority (1-10)</Label>
                <Select
                  value={String(editSubDraft?.priority ?? 1)}
                  onValueChange={(v: string) => setEditSubDraft((d) => d ? { ...d, priority: Number(v) } : d)}
                >
                  <SelectTrigger><SelectValue placeholder="Priority" /></SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                      <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Due date</Label>
                <Input type="date" onChange={(e) => {
                  const [yyyy, mm, dd] = e.target.value.split("-");
                  setEditSubDraft((d) => d ? { ...d, due_date: `${dd}-${mm}-${yyyy}` } : d);
                }} />
                {editSubDraft?.due_date && <div className="text-xs text-black/60 mt-1">Current: {editSubDraft?.due_date}</div>}
              </div>
            </div>

            <div className="col-span-2">
              <Label>Status</Label>
              <Select value={String(editSubDraft?.status ?? "to_do")} onValueChange={(v: any) => setEditSubDraft((d) => d ? { ...d, status: v as ColumnKey } : d)}>
                <SelectTrigger><SelectValue placeholder="Select status" /></SelectTrigger>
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
                  onChange={setNewSubAssignees}
                  options={ALLUSERS.filter(u => 
                    PROJUSERS.includes(u.user_id) && u.user_id !== selectedOwnerId
                  ).map(u => ({ value: u.user_id, label: `${u.username} – ${u.department}` }))}
                  placeholder="Search users…"
                />
            </div>
          </div>

          <DialogFooter className="mt-2">
            <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
            <Button onClick={saveEditSubtask}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

            {/* Create task */}
            <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="w-[95vw] max-w-lg sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Create New Task</DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <div>
              <Label htmlFor="title">Title</Label>
              <Input id="title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g., Fix homepage bug" />
            </div>

            <div>
              <Label htmlFor="desc">Description</Label>
              <Textarea id="desc" rows={3} value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Details…" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                    {PROJARR.map((p) => (
                      <SelectItem key={p.project_id} value={p.project_id}>{p.name as any}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {currentUserRole === "Manager" && !/^OWN-/.test(newProject) && (
              <div>
                <Label>Main Assignee</Label>
                <Select value={selectedOwnerId} onValueChange={(v) => setSelectedOwnerId(v)}>
                  <SelectTrigger><SelectValue placeholder="Select owner" /></SelectTrigger>
                  <SelectContent>
                    {USERS.map((u) => (
                      <SelectItem key={u.user_id} value={u.user_id}>{u.username} – {u.department}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            { !/^OWN-/.test(newProject) && (
            <div>
              <Label>Assigned Users</Label>
              <UserMultiSelect
                value={newAssignees}
                onChange={setNewAssignees}
                options={USERS.filter(u => u.user_id !== selectedOwnerId).map(u => ({ value: u.user_id, label: `${u.username} – ${u.department}` }))}
                placeholder="Search users…"
              />
            </div>)}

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
            <Button onClick={createTask} disabled={isCreateDisabled}>Create Task</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit task */}
      <Dialog open={showEdit} onOpenChange={setShowEdit}>
        <DialogContent className="w-[95vw] max-w-lg sm:max-w-xl">
          <DialogHeader><DialogTitle>Edit Task</DialogTitle></DialogHeader>

          <div className="space-y-3">
            <div>
              <Label htmlFor="e_title">Title</Label>
              <Input id="e_title" value={editDraft?.title ?? ""} onChange={(e) => setEditDraft((d) => (d ? { ...d, title: e.target.value } : d))} />
            </div>

            <div>
              <Label htmlFor="e_desc">Description</Label>
              <Textarea id="e_desc" rows={3} value={editDraft?.description ?? ""} onChange={(e) => setEditDraft((d) => (d ? { ...d, description: e.target.value } : d))} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Priority</Label>
                <Select value={editDraft?.priority ?? "Low"} onValueChange={(v: "Low" | "Medium" | "High") => setEditDraft((d) => (d ? { ...d, priority: v } : d))}>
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
                  <SelectContent>
                    {PROJARR.map((p) => (
                      <SelectItem key={p.project_id} value={p.project_id}>{p.name as any}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {editDraft?.creatorId === currentUserId && (
              <div>
                <Label>Assigned Users</Label>
                <UserMultiSelect
                  value={editAssignees}
                  onChange={setEditAssignees}
                  options={USERS.filter(u => u.user_id !== selectedOwnerId).map(u => ({ value: u.user_id, label: `${u.username} – ${u.department}` }))}
                  placeholder="Search users…"
                />
              </div>
            )}

            <div>
              <Label htmlFor="e_tags">Tags (comma-separated)</Label>
              <Input id="e_tags" value={editDraft?.tags ?? ""} onChange={(e) => setEditDraft((d) => (d ? { ...d, tags: e.target.value } : d))} />
            </div>

            <div>
              <Label htmlFor="e_due">Due Date</Label>
              <Input id="e_due" type="date" onChange={(e) => { const [yyyy, mm, dd] = e.target.value.split("-"); setEditDueDate(`${dd}-${mm}-${yyyy}`); }} placeholder="DD-MM-YYYY" />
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
  value,
  onChange,
  options,
  placeholder
}: {
  value: string[];
  onChange: (v: string[]) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);

  function toggleUser(val: string) {
    onChange(value.includes(val) ? value.filter((x) => x !== val) : [...value, val]);
  }

  return (
    <div>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" role="combobox" className="w-full justify-between">
            {value.length ? `${value.length} selected` : (placeholder || "Select users")}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[320px] p-0">
          <Command>
            <CommandInput placeholder={placeholder ?? "Search…"} />
            <CommandEmpty>No users found.</CommandEmpty>
            <CommandList>
              <CommandGroup>
                {options.map((u) => (
                  <CommandItem key={u.value} onSelect={() => toggleUser(u.value)}>
                    <div className={cn("mr-2 h-3 w-3 rounded border", value.includes(u.value) ? "bg-black" : "bg-transparent")} />
                    {u.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {!!value.length && (
        <div className="mt-2 flex flex-wrap gap-1">
          {value.map((val) => {
            const opt = options.find((o) => o.value === val);
            return (
              <span key={val} className="inline-flex items-center gap-1 rounded-full bg-black/10 px-2 py-0.5 text-xs">
                {opt?.label ?? val}
                <button className="text-black/60 hover:text-black" onClick={() => onChange(value.filter((x) => x !== val))} aria-label={`remove ${val}`}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}