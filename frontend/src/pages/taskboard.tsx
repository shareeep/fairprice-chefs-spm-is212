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
import { cn, formatDateDMY } from "@/lib/utils";
import { useTaskBoard, ColumnKey } from "@/hooks/useTaskBoard";
import { useAuth } from "@/hooks/useAuth";
import { useUserMap } from "@/hooks/useUsers";
import { supabase } from "@/lib/supabase";

// taskboard
export default function TaskBoard() {
  const { user } = useAuth();
  const currentUserId = user.id;
  const currentUserRole = user.role;

  // Data for selects (left as-is from your implementation)
  const [USERS, setUsers] = React.useState<any[]>([]);
  const [PROJECTS, setProjects] = React.useState<any[]>([]);
  const [selectedOwnerId, setSelectedOwnerId] = React.useState<string>(currentUserId);

  React.useEffect(() => {
    fetch(`http://localhost:5710/get_users?currentUserRole=${encodeURIComponent(currentUserRole)}&currentUserId=${encodeURIComponent(currentUserId)}`)
      .then(res => res.json())
      .then(data => setUsers(data))
      .catch(err => console.error(err));
  }, [currentUserRole, currentUserId]);

  React.useEffect(() => {
    fetch(`http://localhost:5769//projects/by-user/${currentUserId}`)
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
  console.log(PROJARR)

  React.useEffect(() => {
    // remove ownerId from assignees when owner changes
    setNewAssignees(prev => prev.filter(a => a !== selectedOwnerId));
  }, [selectedOwnerId]);

  const { filtered, query, setQuery, onDragEnd, onDelete } = useTaskBoard(currentUserId);
  const [openTask, setOpenTask] = useState<Task | null>(null);
  const allUserIds = [
    ...new Set(
      Object.values(filtered)
        .flat()
        .flatMap((t: Task) => [t.creatorId, t.ownerId, ...(t.assigned_users ?? [])])
        .filter(Boolean) as string[]
    )
  ];
  const userMap = useUserMap(allUserIds);

  // Create
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState<"Low" | "Medium" | "High">("Low");
  const [newAssignees, setNewAssignees] = useState<string[]>([]);
  const [newTags, setNewTags] = useState("");
  const [newProject, setNewProject] = useState<any>(PROJECTS[0]);
  const [newDueDate, setNewDueDate] = useState("");
  const [newDueDateISO, setNewDueDateISO] = useState("");
  const [newColumn, setNewColumn] = useState<ColumnKey>("to_do");
// Recurring task fields
const [isRecurring, setIsRecurring] = useState(false);
const [recurrenceInterval, setRecurrenceInterval] = useState<string>('1');
  const parsedInterval = parseInt(recurrenceInterval || '0', 10);
  const isCreateDisabled = !newTitle.trim() || !newDesc.trim() || !newDueDate.trim() || (isRecurring && (!parsedInterval || parsedInterval < 1));

  // Edit
  const [showEdit, setShowEdit] = useState(false);
  const [editDraft, setEditDraft] = useState<Task | null>(null);
  const [editDueDate, setEditDueDate] = useState("");
  const [editAssignees, setEditAssignees] = useState<string[]>([]);
  const isEditDisabled = !editDraft?.title?.trim() || !editDraft?.description?.trim() || !editDueDate.trim();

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
      // Recurring fields
      is_recurring: isRecurring,
      recurrence_interval_days: isRecurring ? parseInt(recurrenceInterval, 10) : undefined,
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
        setNewDueDateISO("");
        // Reset recurring fields
        setIsRecurring(false);
        setRecurrenceInterval('1');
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
  
  function handleStatusChange(t: Task, status: ColumnKey) {
    fetch("http://localhost:5702/update_task_status", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId: t.taskId, status }),
    }).catch((err) => console.error("Error updating task:", err));
  }
  
  return (
    <div className="min-h-dvh">
      {/* Page container */}
      <main className="mx-auto w-full max-w-7xl p-4 sm:p-6">

        <Card className="shadow-soft min-h-[calc(100vh-150px)]">
          <CardHeader className="pb-3">
            {/* Responsive header / toolbar */}
            <div className="flex flex-wrap items-center gap-3">
              <CardTitle className="shrink-0">Your Task Board</CardTitle>

              {/* Search */}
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

              {/* Right side */}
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
                                    onStatusChange={handleStatusChange}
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
        <DialogContent className="w-[95vw] max-w-lg sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{openTask?.title}</DialogTitle>
          </DialogHeader>

          {openTask?.taskId && (
            <div className="text-xs text-black/60 mb-2">ID: {openTask.taskId}</div>
          )}

          <div className="text-sm text-black/70 mb-3">{openTask?.description || "No description."}</div>

          <div className="text-sm text-black/80 space-y-1 mb-3">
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
              <div>
                Project: {PROJARR.find(p => p.project_id === openTask.project)?.name ?? openTask.project}
              </div>
            )}
            {!!openTask?.assigned_users?.length && (
              <div>
                Assignees: {openTask.assigned_users.map((id) => userMap[id]?.username ?? id).join(", ")}
              </div>
            )}
            {openTask?.tags && <div>Tags: {openTask.tags}</div>}
            {openTask?.due_date && <div>Due Date: {formatDateDMY(openTask.due_date)}</div>}
          </div>

          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button variant="outline">Close</Button>
            </DialogClose>
            {openTask && currentUserId === openTask.creatorId && (
  <Button onClick={() => openEdit(openTask)}>Edit</Button>
)}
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
                value={newDueDateISO}
                onChange={(e) => {
                  const iso = e.target.value;
                  setNewDueDateISO(iso);
                  const [yyyy, mm, dd] = iso.split("-");
                  setNewDueDate(`${dd}-${mm}-${yyyy}`);
                  if (isRecurring) {
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const sel = new Date(iso + "T00:00:00");
                    sel.setHours(0, 0, 0, 0);
                    const diffDays = Math.max(1, Math.round((sel.getTime() - today.getTime()) / 86400000));
                    setRecurrenceInterval(String(diffDays));
                  }
                }}
                placeholder="DD-MM-YYYY"
              />
            </div>
            {/* Recurring Task options */}
            <div className="flex items-center gap-2">
              <input
                id="is_recurring"
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIsRecurring(checked);
                  // If a due date was already selected, auto-fill interval when enabling recurring
                  if (checked && newDueDateISO) {
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const sel = new Date(newDueDateISO + "T00:00:00");
                    sel.setHours(0, 0, 0, 0);
                    const diffDays = Math.max(1, Math.round((sel.getTime() - today.getTime()) / 86400000));
                    setRecurrenceInterval(String(diffDays));
                  }
                }}
              />
              <Label htmlFor="is_recurring">Recurring Task</Label>
            </div>

            {isRecurring && (
              <div>
                <Label htmlFor="recurrence_interval">Recurrence Interval (days)</Label>
                <Input
                  id="recurrence_interval"
                  type="text"
                  inputMode="numeric"
                  pattern="\\d*"
                  value={recurrenceInterval}
                  onKeyDown={(e) => {
                    const allowed = ['Backspace','Delete','ArrowLeft','ArrowRight','Tab','Home','End'];
                    if (e.ctrlKey || e.metaKey) return;
                    if (allowed.includes(e.key)) return;
                    if (!/^[0-9]$/.test(e.key)) { e.preventDefault(); }
                  }}
                  onPaste={(e) => {
                    const text = (e.clipboardData || (window as any).clipboardData).getData('text');
                    if (!/^\\d+$/.test(text)) { e.preventDefault(); }
                  }}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\\D/g, '');
                    setRecurrenceInterval(v);
                    // When user manually sets interval, auto-update due date (DD-MM-YYYY) and ISO field
                    if (isRecurring) {
                      if (v === '') {
                        setNewDueDate('');
                        setNewDueDateISO('');
                      } else {
                        const days = parseInt(v, 10);
                        if (!isNaN(days) && days >= 1) {
                          const today = new Date();
                          today.setHours(0, 0, 0, 0);
                          const target = new Date(today.getTime() + days * 86400000);
                          const yyyy = target.getFullYear();
                          const mm = String(target.getMonth() + 1).padStart(2, '0');
                          const dd = String(target.getDate()).padStart(2, '0');
                          setNewDueDateISO(`${yyyy}-${mm}-${dd}`);
                          setNewDueDate(`${dd}-${mm}-${yyyy}`);
                        }
                      }
                    }
                  }}
                />
              </div>
            )}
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
              {editDraft?.due_date && <div className="text-xs text-black/60 mt-1">Current: {formatDateDMY(editDraft.due_date)}</div>}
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
