import React, { useState } from "react";
import TaskCard, { Task } from "@/components/taskboard/taskcard";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ChevronDown, ChevronRight, X } from "lucide-react";
import { cn, formatDateDMY } from "@/lib/utils";
import { useTaskBoard, ColumnKey } from "@/hooks/useTaskBoard";
import { useAuth } from "@/hooks/useAuth";
import { useUserMap } from "@/hooks/useUsers";
import { useSubtasks } from "@/hooks/useSubtasks";
import { SubtasksSection } from "@/components/taskboard/SubtasksSection";
import { SubtaskDetailDialog } from "@/components/taskboard/SubtaskDetailDialog";
import { EditSubtaskDialog } from "@/components/taskboard/EditSubtaskDialog";
import { DeleteSubtaskDialog } from "@/components/taskboard/DeleteSubtaskDialog";
import { UserMultiSelect } from "@/components/taskboard/UserMultiSelect";
import { supabase } from "@/lib/supabase";
import { CommentSection } from "@/components/comments/CommentSection";
import { MentionableUser } from "@/types/comment";

export default function TaskBoard() {
  const { user } = useAuth();
  const currentUserId = user.id;
  const currentUserRole = user.role;

  const [USERS, setUsers] = React.useState<any[]>([]);
  const [ALLUSERS, setAllUsers] = React.useState<any[]>([]);
  const [PROJUSERS, setProjUsers] = React.useState<any[]>([]);
  const [PROJECTS, setProjects] = React.useState<Record<string, string>>({});
  const [selectedOwnerId, setSelectedOwnerId] =
    React.useState<string>(currentUserId);

  // Create task
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState<number>(1);
  const [newAssignees, setNewAssignees] = useState<string[]>([]);
  const [newTags, setNewTags] = useState("");
  const [newProject, setNewProject] = useState<any>(Object.keys(PROJECTS)[0]);
  const [newDueDate, setNewDueDate] = useState("");
  const [newDueDateISO, setNewDueDateISO] = useState("");
  const [newColumn, setNewColumn] = useState<ColumnKey>("to_do");
  // Recurring task fields
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceInterval, setRecurrenceInterval] = useState<string>("1");
  const parsedInterval = parseInt(recurrenceInterval || "0", 10);
  const isCreateDisabled =
    !newTitle.trim() ||
    !newDesc.trim() ||
    !newDueDate.trim() ||
    (isRecurring && (!parsedInterval || parsedInterval < 1));

  // Edit task
  const [showEdit, setShowEdit] = useState(false);
  const [editDraft, setEditDraft] = useState<Task | null>(null);
  const [editDueDate, setEditDueDate] = useState("");
  const [editAssignees, setEditAssignees] = useState<string[]>([]);
  const isEditDisabled =
    !editDraft?.title?.trim() ||
    !editDraft?.description?.trim() ||
    !editDueDate.trim();

  const [openTask, setOpenTask] = useState<Task | null>(null);
  
  // Filter UI state
  const [priorityFilterOpen, setPriorityFilterOpen] = useState(false);
  const [projectFilterOpen, setProjectFilterOpen] = useState(false);
  const [tagFilterOpen, setTagFilterOpen] = useState(false);
  const [teamFilterOpen, setTeamFilterOpen] = useState(false);
  const [departmentFilterOpen, setDepartmentFilterOpen] = useState(false);

  // Use subtasks hook
  const subtasks = useSubtasks({
    openTaskId: openTask?.taskId || null,
    currentUserId,
    selectedOwnerId,
  });

  React.useEffect(() => {
    fetch(
      `http://localhost:5710/get_users?currentUserRole=${encodeURIComponent(
        currentUserRole
      )}&currentUserId=${encodeURIComponent(currentUserId)}`
    )
      .then((res) => res.json())
      .then((data) => setUsers(data))
      .catch((err) => console.error(err));
  }, [currentUserRole, currentUserId]);

  React.useEffect(() => {
    fetch(`http://localhost:5710/get_all_users`)
      .then((res) => res.json())
      .then((data) => setAllUsers(data))
      .catch((err) => console.error(err));
  }, []); // Empty dependency array - only run once on mount

  // Fetch task users when showing add/edit subtask forms
  React.useEffect(() => {
    if (
      (subtasks.showAddSubtask || subtasks.showEditSubtask) &&
      openTask?.taskId
    ) {
      fetch(
        `http://localhost:5702/get_task_users/${openTask.taskId}/${currentUserId}`
      )
        .then((res) => res.json())
        .then((data) => {
          // Extract task_users array from response
          const users = data.task_users || data;
          setProjUsers(Array.isArray(users) ? users : []);
        })
        .catch((err) => {
          console.error("Error fetching task users:", err);
          setProjUsers([]); // Set empty array on error
        });
    }
  }, [
    subtasks.showAddSubtask,
    subtasks.showEditSubtask,
    openTask?.taskId,
    currentUserId,
  ]);

  React.useEffect(() => {
    fetch(`http://localhost:5769/projects/by-user/${currentUserId}`)
      .then((res) => res.json())
      .then((data) => setProjects(data.projects || {}))
      .catch((err) => console.error(err));
  }, [currentUserId]);

  const PROJARR = Object.entries(PROJECTS).map(([id, name]) => ({
    project_id: id,
    name,
  }));
  const projectMap = React.useMemo(() => {
    const map: Record<string, string> = {};
    PROJARR.forEach((p) => {
      map[p.project_id] = p.name as string;
    });
    return map;
  }, [PROJARR]);

  React.useEffect(() => {
    setNewAssignees((prev) => prev.filter((a) => a !== selectedOwnerId));
  }, [selectedOwnerId]);

  const { board, filtered, query, setQuery, priorityFilter, setPriorityFilter, projectFilter, setProjectFilter, tagFilter, setTagFilter, onDragEnd, onDelete } =
    useTaskBoard(currentUserId);

  // Collect all user IDs from the original board (not the filtered view)
  const boardUserIds = [
    ...new Set(
      Object.values(board)
        .flat()
        .flatMap((t: Task) => [t.creatorId, t.ownerId, ...(t.assigned_users ?? [])])
        .filter(Boolean) as string[]
    ),
  ];
  const userMap = useUserMap(boardUserIds);

  // Team & Department filter state (single-select, 'all' option)
  const [teamFilter, setTeamFilter] = React.useState<string>("all");
  const [departmentFilter, setDepartmentFilter] = React.useState<string>("all");

  // Compute available teams & departments from users on the current board
  const teams = React.useMemo(() => {
    const set = new Set<string>();
    boardUserIds.forEach((id) => {
      const t = (userMap[id] as any)?.team;
      if (t && typeof t === "string") set.add(t.trim());
    });
    return Array.from(set).filter(Boolean).sort((a, b) => a.localeCompare(b));
  }, [boardUserIds.join(","), userMap]);

  const departments = React.useMemo(() => {
    const set = new Set<string>();
    boardUserIds.forEach((id) => {
      const d = userMap[id]?.department;
      if (d && typeof d === "string") set.add(d.trim());
    });
    return Array.from(set).filter(Boolean).sort((a, b) => a.localeCompare(b));
  }, [boardUserIds.join(","), userMap]);

  async function createTask() {
    if (isCreateDisabled) return;

    const membersArray = Array.from(new Set([currentUserId, ...newAssignees]));
    const cleanAssignees = newAssignees.filter(a => a !== selectedOwnerId);
    const membersArray2 = Array.from(new Set([currentUserId, selectedOwnerId, ...cleanAssignees]));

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
      recurrence_interval_days: isRecurring
        ? parseInt(recurrenceInterval, 10)
        : undefined,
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
          body: JSON.stringify({ user_ids: membersArray2 }),
        });
      })
      .catch((err) => console.error("Create failed:", err))
      .finally(() => {
        setShowCreate(false);
        setNewTitle("");
        setNewDesc("");
        setNewPriority(1);
        setNewAssignees([]);
        setNewTags("");
        setNewProject(Object.keys(PROJECTS)[0]);
        setNewColumn("to_do");
        setNewDueDate("");
        setNewDueDateISO("");
        // Reset recurring fields
        setIsRecurring(false);
        setRecurrenceInterval("1");
      });
  }

  function openEdit(t: Task) {
    setEditDraft(t);
    setEditDueDate(t.due_date || "");
    setEditAssignees(t.assigned_users || []);
    setShowEdit(true);
  }

  function saveEdit() {
    if (!editDraft || isEditDisabled) return;

        const basePayload: any = {
          taskId: editDraft.taskId,
          title: editDraft.title?.trim(),
          description: editDraft.description?.trim(),
          tags: editDraft.tags?.trim(),
          project: editDraft.project,
          // Preserve existing due_date if user didn't edit it
          due_date: editDueDate || editDraft.due_date || "",
          // Always include priority, coerced to number when possible
          priority: Number.isNaN(Number(editDraft.priority)) ? editDraft.priority : Number(editDraft.priority),
        };
    // Allow Managers to change main assignee if not an OWN project
    if (
      currentUserRole === "Manager" &&
      editDraft.project &&
      !/^OWN-/.test(editDraft.project) &&
      editDraft.ownerId
    ) {
      basePayload.ownerId = editDraft.ownerId;
    }
    if (editDraft.creatorId === currentUserId) {
      const ownerToExclude = (editDraft.ownerId ?? selectedOwnerId);
      basePayload.assigned_users = editAssignees.filter((u) => u !== ownerToExclude);
    }

    fetch("http://localhost:5702/update_task_details", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(basePayload),
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(JSON.stringify(json));
      })
      .catch((err) => console.error("Update failed:", err))
      .finally(() => {
        setShowEdit(false);
        setEditDraft(null);
        setEditDueDate("");
        setEditAssignees([]);
        // Close the task modal as well
        setOpenTask(null);
      });
  }

  function handleStatusChange(t: Task, status: ColumnKey) {
    fetch("http://localhost:5702/update_task_status", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId: t.taskId, status }),
    }).catch((err) => console.error("Error updating task:", err));
  }

  // Subtask handlers
  const handleAddSubtask = async () => {
    const result = await subtasks.addSubtask();
    if (!result.success && result.error) {
      alert(result.error);
    }
  };

  const handleUpdateSubtaskStatus = async (
    subtaskId: string,
    status: ColumnKey
  ) => {
    const result = await subtasks.updateSubtaskStatus(subtaskId, status);
    if (!result.success && result.error) {
      alert(result.error);
    }
  };

  const handleSaveEditSubtask = async () => {
    const result = await subtasks.saveEditSubtask();
    if (!result.success && result.error) {
      alert(result.error);
    }
  };

  const handleDeleteSubtask = async () => {
    if (!subtasks.confirmDeleteSubtask) return;
    const result = await subtasks.deleteSubtask(
      subtasks.confirmDeleteSubtask.subtaskId
    );
    if (!result.success && result.error) {
      alert(result.error);
    }
    subtasks.setConfirmDeleteSubtask(null);
  };

  // Get all available tags from ALL tasks (not filtered ones)
  const allTags = React.useMemo(() => {
    const tagSet = new Set<string>();
    // Use the original board data, not filtered data
    Object.values(board).flat().forEach(task => {
      if (task.tags) {
        task.tags.split(',').forEach(tag => {
          const trimmedTag = tag.trim();
          if (trimmedTag) tagSet.add(trimmedTag);
        });
      }
    });
    return Array.from(tagSet).sort();
  }, [board]);

  // Clear all filters
  const clearAllFilters = () => {
    setPriorityFilter("all");
    setProjectFilter("all");
    setTagFilter([]);
    setTeamFilter("all");
    setDepartmentFilter("all");
  };

  // Apply team & department filters on top of the existing `filtered` board
  const finalFiltered = React.useMemo(() => {
    if (teamFilter === "all" && departmentFilter === "all") return filtered;

    const matchTask = (t: Task) => {
      const related = [t.creatorId, t.ownerId, ...(t.assigned_users ?? [])].filter(Boolean) as string[];

      if (teamFilter !== "all") {
        const teamMatch = related.some((id) => {
          const userTeam = (userMap[id] as any)?.team;
          return (
            typeof userTeam === "string" &&
            userTeam.trim().toLowerCase() === teamFilter.trim().toLowerCase()
          );
        });
        if (!teamMatch) return false;
      }

      if (departmentFilter !== "all") {
        const deptMatch = related.some((id) => {
          const userDept = userMap[id]?.department;
          return (
            typeof userDept === "string" &&
            userDept.trim().toLowerCase() === departmentFilter.trim().toLowerCase()
          );
        });
        if (!deptMatch) return false;
      }

      return true;
    };

    return {
      to_do: filtered.to_do.filter(matchTask),
      in_progress: filtered.in_progress.filter(matchTask),
      done: filtered.done.filter(matchTask),
      blocked: filtered.blocked.filter(matchTask),
    };
  }, [filtered, teamFilter, departmentFilter, userMap]);

  return (
    <div className="min-h-dvh">
      {/* Page container */}
      <main className="mx-auto w-full max-w-7xl p-4 sm:p-6">
        <Card className="shadow-soft min-h-[calc(100vh-150px)]">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center gap-3">
              <CardTitle className="shrink-0">Your Task Board</CardTitle>

              <form
                onSubmit={(e) => e.preventDefault()}
                className="order-3 w-full sm:order-none sm:flex-1 min-w-0 flex items-center gap-2"
              >
                <Input
                  type="search"
                  placeholder="Search tasks..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="w-full min-w-0"
                />
                <Button type="submit" variant="outline" className="shrink-0">
                  Search
                </Button>
              </form>
              <div className="hidden sm:block flex-1" />

              <div className="ml-auto flex items-center gap-2">
                <div className="hidden sm:block w-52 h-3 rounded-full bg-black/10" />
                <Button
                  className="cursor-pointer"
                  variant="secondary"
                  size="icon"
                  onClick={() => setShowCreate(true)}
                >
                  ＋
                </Button>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      className="cursor-pointer"
                      variant="secondary"
                      size="icon"
                    >
                      ⋮
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-72" align="end">
                    <div className="space-y-2">
                      {/* Header with Clear All */}
                      <div className="flex items-center justify-between pb-2 border-b">
                        <h4 className="font-medium text-sm">Filter Tasks</h4>
                        <button
                          onClick={clearAllFilters}
                          className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                        >
                          <X className="h-3 w-3" />
                          Clear All
                        </button>
                      </div>
                      
                      {/* Priority Filter - Collapsible */}
                      <div className="space-y-1">
                        <button
                          onClick={() => setPriorityFilterOpen(!priorityFilterOpen)}
                          className="w-full flex items-center justify-between text-xs font-medium text-muted-foreground hover:text-foreground py-1"
                        >
                          <span>Priority Filter</span>
                          {priorityFilterOpen ? (
                            <ChevronDown className="h-3 w-3" />
                          ) : (
                            <ChevronRight className="h-3 w-3" />
                          )}
                        </button>
                        
                        {priorityFilterOpen && (
                          <div className="ml-2 space-y-0.5">
                            <button
                              onClick={() => setPriorityFilter("all")}
                              className={`w-full text-left px-2 py-1 text-xs rounded hover:bg-accent flex items-center gap-2 ${
                                priorityFilter === "all" ? "bg-accent font-medium" : ""
                              }`}
                            >
                              <div className={`w-2 h-2 rounded-full ${
                                priorityFilter === "all" ? "bg-blue-500" : "bg-gray-300"
                              }`} />
                              All Priorities
                            </button>
                            <button
                              onClick={() => setPriorityFilter("high")}
                              className={`w-full text-left px-2 py-1 text-xs rounded hover:bg-accent flex items-center gap-2 ${
                                priorityFilter === "high" ? "bg-accent font-medium" : ""
                              }`}
                            >
                              <div className={`w-2 h-2 rounded-full ${
                                priorityFilter === "high" ? "bg-red-500" : "bg-gray-300"
                              }`} />
                              High (8-10)
                            </button>
                            <button
                              onClick={() => setPriorityFilter("medium")}
                              className={`w-full text-left px-2 py-1 text-xs rounded hover:bg-accent flex items-center gap-2 ${
                                priorityFilter === "medium" ? "bg-accent font-medium" : ""
                              }`}
                            >
                              <div className={`w-2 h-2 rounded-full ${
                                priorityFilter === "medium" ? "bg-yellow-500" : "bg-gray-300"
                              }`} />
                              Medium (4-7)
                            </button>
                            <button
                              onClick={() => setPriorityFilter("low")}
                              className={`w-full text-left px-2 py-1 text-xs rounded hover:bg-accent flex items-center gap-2 ${
                                priorityFilter === "low" ? "bg-accent font-medium" : ""
                              }`}
                            >
                              <div className={`w-2 h-2 rounded-full ${
                                priorityFilter === "low" ? "bg-green-500" : "bg-gray-300"
                              }`} />
                              Low (1-3)
                            </button>
                          </div>
                        )}
                      </div>
                      
                      {/* Project Filter - Collapsible */}
                      <div className="space-y-1">
                        <button
                          onClick={() => setProjectFilterOpen(!projectFilterOpen)}
                          className="w-full flex items-center justify-between text-xs font-medium text-muted-foreground hover:text-foreground py-1"
                        >
                          <span>Project Filter</span>
                          {projectFilterOpen ? (
                            <ChevronDown className="h-3 w-3" />
                          ) : (
                            <ChevronRight className="h-3 w-3" />
                          )}
                        </button>
                        
                        {projectFilterOpen && (
                          <div className="ml-2 space-y-0.5 max-h-32 overflow-y-auto">
                            <button
                              onClick={() => setProjectFilter("all")}
                              className={`w-full text-left px-2 py-1 text-xs rounded hover:bg-accent flex items-center gap-2 ${
                                projectFilter === "all" ? "bg-accent font-medium" : ""
                              }`}
                            >
                              <div className={`w-2 h-2 rounded-full ${
                                projectFilter === "all" ? "bg-blue-500" : "bg-gray-300"
                              }`} />
                              All Projects
                            </button>
                            {PROJARR.map((project) => (
                              <button
                                key={project.project_id}
                                onClick={() => setProjectFilter(project.project_id)}
                                className={`w-full text-left px-2 py-1 text-xs rounded hover:bg-accent flex items-center gap-2 ${
                                  projectFilter === project.project_id ? "bg-accent font-medium" : ""
                                }`}
                              >
                                <div className={`w-2 h-2 rounded-full ${
                                  projectFilter === project.project_id ? "bg-purple-500" : "bg-gray-300"
                                }`} />
                                <span className="truncate">{project.name}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      
                      {/* Team Filter - Collapsible */}
                      <div className="space-y-1">
                        <button
                          onClick={() => setTeamFilterOpen(!teamFilterOpen)}
                          className="w-full flex items-center justify-between text-xs font-medium text-muted-foreground hover:text-foreground py-1"
                        >
                          <span>Team Filter</span>
                          {teamFilterOpen ? (
                            <ChevronDown className="h-3 w-3" />
                          ) : (
                            <ChevronRight className="h-3 w-3" />
                          )}
                        </button>

                        {teamFilterOpen && (
                          <div className="ml-2 space-y-0.5 max-h-32 overflow-y-auto">
                            <button
                              onClick={() => setTeamFilter("all")}
                              className={`w-full text-left px-2 py-1 text-xs rounded hover:bg-accent flex items-center gap-2 ${
                                teamFilter === "all" ? "bg-accent font-medium" : ""
                              }`}
                            >
                              <div className={`w-2 h-2 rounded-full ${
                                teamFilter === "all" ? "bg-blue-500" : "bg-gray-300"
                              }`} />
                              All Teams
                            </button>
                            {teams.map((t) => (
                              <button
                                key={t}
                                onClick={() => setTeamFilter(t)}
                                className={`w-full text-left px-2 py-1 text-xs rounded hover:bg-accent flex items-center gap-2 ${
                                  teamFilter === t ? "bg-accent font-medium" : ""
                                }`}
                              >
                                <div className={`w-2 h-2 rounded-full ${
                                  teamFilter === t ? "bg-purple-500" : "bg-gray-300"
                                }`} />
                                <span className="truncate">{t}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Department Filter - Collapsible */}
                      <div className="space-y-1">
                        <button
                          onClick={() => setDepartmentFilterOpen(!departmentFilterOpen)}
                          className="w-full flex items-center justify-between text-xs font-medium text-muted-foreground hover:text-foreground py-1"
                        >
                          <span>Department Filter</span>
                          {departmentFilterOpen ? (
                            <ChevronDown className="h-3 w-3" />
                          ) : (
                            <ChevronRight className="h-3 w-3" />
                          )}
                        </button>

                        {departmentFilterOpen && (
                          <div className="ml-2 space-y-0.5 max-h-32 overflow-y-auto">
                            <button
                              onClick={() => setDepartmentFilter("all")}
                              className={`w-full text-left px-2 py-1 text-xs rounded hover:bg-accent flex items-center gap-2 ${
                                departmentFilter === "all" ? "bg-accent font-medium" : ""
                              }`}
                            >
                              <div className={`w-2 h-2 rounded-full ${
                                departmentFilter === "all" ? "bg-blue-500" : "bg-gray-300"
                              }`} />
                              All Departments
                            </button>
                            {departments.map((d) => (
                              <button
                                key={d}
                                onClick={() => setDepartmentFilter(d)}
                                className={`w-full text-left px-2 py-1 text-xs rounded hover:bg-accent flex items-center gap-2 ${
                                  departmentFilter === d ? "bg-accent font-medium" : ""
                                }`}
                              >
                                <div className={`w-2 h-2 rounded-full ${
                                  departmentFilter === d ? "bg-purple-500" : "bg-gray-300"
                                }`} />
                                <span className="truncate">{d}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      {/* Tag Filter - Collapsible */}
                      <div className="space-y-1">
                        <button
                          onClick={() => setTagFilterOpen(!tagFilterOpen)}
                          className="w-full flex items-center justify-between text-xs font-medium text-muted-foreground hover:text-foreground py-1"
                        >
                          <span>Tag Filter</span>
                          {tagFilterOpen ? (
                            <ChevronDown className="h-3 w-3" />
                          ) : (
                            <ChevronRight className="h-3 w-3" />
                          )}
                        </button>
                        
                        {tagFilterOpen && (
                          <div className="ml-2 space-y-0.5 max-h-32 overflow-y-auto">
                            {allTags.length === 0 ? (
                              <div className="text-xs text-muted-foreground px-2 py-1">
                                No tags available
                              </div>
                            ) : (
                              <>
                                {/* Show selected tags count */}
                                {tagFilter.length > 0 && (
                                  <div className="text-xs text-muted-foreground px-2 py-1 border-b">
                                    {tagFilter.length} tag{tagFilter.length !== 1 ? 's' : ''} selected
                                  </div>
                                )}
                                
                                {allTags.map((tag) => (
                                  <button
                                    key={tag}
                                    onClick={() => {
                                      if (tagFilter.includes(tag)) {
                                        setTagFilter(tagFilter.filter(t => t !== tag));
                                      } else {
                                        setTagFilter([...tagFilter, tag]);
                                      }
                                    }}
                                    className={`w-full text-left px-2 py-1 text-xs rounded hover:bg-accent flex items-center gap-2 ${
                                      tagFilter.includes(tag) ? "bg-accent font-medium" : ""
                                    }`}
                                  >
                                    <div className={`w-2 h-2 rounded-full ${
                                      tagFilter.includes(tag) ? "bg-orange-500" : "bg-gray-300"
                                    }`} />
                                    <span className="truncate">{tag}</span>
                                    {tagFilter.includes(tag) && (
                                      <span className="ml-auto text-xs text-orange-600">✓</span>
                                    )}
                                  </button>
                                ))}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-4">
            <DragDropContext onDragEnd={onDragEnd}>
              <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
                {(
                  ["to_do", "in_progress", "done", "blocked"] as ColumnKey[]
                ).map((col) => (
                  <Droppable droppableId={col} key={col}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className={cn(
                          "bg-gray-50 border border-black/5 rounded-xl p-3 min-h-[320px] flex flex-col gap-3",
                          snapshot.isDraggingOver &&
                            "outline-2 outline-dashed outline-black/15 -outline-offset-4"
                        )}
                      >
                        <div className="font-bold mb-1">
                          {col === "to_do"
                            ? "To-Do"
                            : col === "in_progress"
                            ? "In Progress"
                            : col === "done"
                            ? "Done"
                            : "Blocked"}
                        </div>

                        {finalFiltered[col].length ? (
                          finalFiltered[col].map((t: Task, idx: number) => (
                            <Draggable
                              draggableId={t.taskId ?? `${t.title}-${idx}`}
                              index={idx}
                              key={t.taskId ?? `${t.title}-${idx}`}
                            >
                              {(dragProvided, dragSnapshot) => (
                                <div
                                  ref={dragProvided.innerRef}
                                  {...dragProvided.draggableProps}
                                  {...dragProvided.dragHandleProps}
                                  className={
                                    dragSnapshot.isDragging
                                      ? "rotate-[0.2deg]"
                                      : ""
                                  }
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
                  <div className="text-xs text-black/60 mb-2">
                    ID: {openTask.taskId}
                  </div>
                )}

                <div className="text-sm text-black/70 mb-3">
                  {openTask?.description || "No description."}
                </div>

                <div className="text-sm text-black/80 space-y-1 mb-1">
                  {openTask?.creatorId && (
                    <div>
                      Created by:{" "}
                      <span className="font-medium">
                        {userMap[openTask.creatorId]?.username ??
                          openTask.creatorId}
                      </span>
                    </div>
                  )}
                  {openTask?.ownerId && (
                    <div>
                      Main assignment to:{" "}
                      <span className="font-medium">
                        {userMap[openTask.ownerId]?.username ??
                          openTask.ownerId}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-2 space-y-1 text-sm">
                  {openTask?.priority && (
                    <div>Priority: {openTask.priority}</div>
                  )}
                  {openTask?.project && (
                    <div>
                      Project:{" "}
                      {PROJARR.find((p) => p.project_id === openTask.project)
                        ?.name ?? openTask.project}
                    </div>
                  )}
                  {!!openTask?.assigned_users?.length && (
                    <div>
                      Assignees:{" "}
                      {openTask.assigned_users
                        .map((id) => userMap[id]?.username ?? id)
                        .join(", ")}
                    </div>
                  )}
                  {openTask?.tags && <div>Tags: {openTask.tags}</div>}
                  {openTask?.due_date && (
                    <div>Due Date: {openTask.due_date}</div>
                  )}
                </div>
              </div>
            </div>

            <div className="overflow-y-auto p-4 flex-1 space-y-4">
              {/* Subtasks summary */}
              <SubtasksSection
                taskSubtasks={subtasks.taskSubtasks}
                loadingSubtasks={subtasks.loadingSubtasks}
                showAddSubtask={subtasks.showAddSubtask}
                newSubTitle={subtasks.newSubTitle}
                newSubDesc={subtasks.newSubDesc}
                newSubPriority={subtasks.newSubPriority}
                newSubDue={subtasks.newSubDue}
                newSubAssignees={subtasks.newSubAssignees}
                allUsers={ALLUSERS}
                projUsers={PROJUSERS}
                selectedOwnerId={selectedOwnerId}
                isAddSubtaskDisabled={subtasks.isAddSubtaskDisabled}
                maxDate={subtasks.maxDate}
                userMap={userMap}
                currentUserId={currentUserId}
                onToggleAddSubtask={() => {
                  subtasks.setShowAddSubtask(!subtasks.showAddSubtask);
                  if (!subtasks.showAddSubtask) {
                    subtasks.resetAddForm();
                  }
                }}
                onTitleChange={subtasks.setNewSubTitle}
                onDescChange={subtasks.setNewSubDesc}
                onPriorityChange={subtasks.setNewSubPriority}
                onDueChange={subtasks.setNewSubDue}
                onAssigneesChange={subtasks.setNewSubAssignees}
                onAddSubtask={handleAddSubtask}
                onCancelAdd={() => {
                  subtasks.setShowAddSubtask(false);
                  subtasks.resetAddForm();
                }}
                onStatusChange={handleUpdateSubtaskStatus}
                onViewSubtask={subtasks.openSubtaskDetail}
                onEditSubtask={subtasks.openEditSubtask}
                onDeleteSubtask={(subtask) =>
                  subtasks.setConfirmDeleteSubtask(subtask)
                }
              />

              {/* Comments Section */}
              {openTask && openTask.taskId && (
                <div className="mt-6 pt-6 border-t">
                  <CommentSection
                    taskId={openTask.taskId}
                    currentUserId={currentUserId}
                    currentUsername={
                      userMap[currentUserId]?.username || "Unknown User"
                    }
                    mentionableUsers={
                      // Create mentionable users list from creator, owner, and assigned users
                      // Remove duplicates using a Map
                      Array.from(
                        new Map(
                          [
                            openTask.creatorId && userMap[openTask.creatorId]
                              ? {
                                  user_id: openTask.creatorId,
                                  username:
                                    userMap[openTask.creatorId].username,
                                }
                              : null,
                            openTask.ownerId && userMap[openTask.ownerId]
                              ? {
                                  user_id: openTask.ownerId,
                                  username: userMap[openTask.ownerId].username,
                                }
                              : null,
                            ...(openTask.assigned_users || []).map((userId) => {
                              const user = userMap[userId];
                              return user
                                ? {
                                    user_id: userId,
                                    username: user.username,
                                  }
                                : null;
                            }),
                          ]
                            .filter(
                              (user): user is MentionableUser => user !== null
                            )
                            .map((user) => [user.user_id, user])
                        ).values()
                      )
                    }
                  />
                </div>
              )}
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

      {/* Subtask dialogs */}
      <SubtaskDetailDialog
        openSubtask={subtasks.openSubtask}
        userMap={userMap}
        currentUserId={currentUserId}
        onClose={() => subtasks.setOpenSubtask(null)}
        onEdit={subtasks.openEditSubtask}
        onDelete={(subtask) => subtasks.setConfirmDeleteSubtask(subtask)}
      />

      <DeleteSubtaskDialog
        confirmDeleteSubtask={subtasks.confirmDeleteSubtask}
        onClose={() => subtasks.setConfirmDeleteSubtask(null)}
        onConfirm={handleDeleteSubtask}
      />

      <EditSubtaskDialog
        showEditSubtask={subtasks.showEditSubtask}
        editSubDraft={subtasks.editSubDraft}
        newSubAssignees={subtasks.newSubAssignees}
        allUsers={ALLUSERS}
        projUsers={PROJUSERS}
        selectedOwnerId={selectedOwnerId}
        onClose={() => {
          subtasks.setShowEditSubtask(false);
          subtasks.setEditSubDraft(null);
        }}
        onSave={handleSaveEditSubtask}
        onDraftChange={subtasks.setEditSubDraft}
        onAssigneesChange={subtasks.setNewSubAssignees}
      />

      {/* Create task */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="w-[95vw] max-w-lg sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Create New Task</DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <div>
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Fix homepage bug"
              />
            </div>

            <div>
              <Label htmlFor="desc">Description</Label>
              <Textarea
                id="desc"
                rows={3}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Details…"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Priority</Label>
                <Select
                  value={newPriority ? String(newPriority) : ""}
                  onValueChange={(v) => setNewPriority(Number(v))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Project</Label>
                <Select
                  value={newProject}
                  onValueChange={(v) => setNewProject(v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select project" />
                  </SelectTrigger>
                  <SelectContent>
                    {PROJARR.map((p) => (
                      <SelectItem key={p.project_id} value={p.project_id}>
                        {p.name as any}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {currentUserRole === "Manager" && !/^OWN-/.test(newProject) && (
              <div>
                <Label>Main Assignee</Label>
                <Select
                  value={selectedOwnerId}
                  onValueChange={(v) => setSelectedOwnerId(v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select owner" />
                  </SelectTrigger>
                  <SelectContent>
                    {ALLUSERS.map((u) => (
                      <SelectItem key={u.user_id} value={u.user_id}>
                        {u.username} – {u.department}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {!/^OWN-/.test(newProject) && (
              <div>
                <Label>Assigned Users</Label>
                <UserMultiSelect
                  value={newAssignees}
                  onChange={setNewAssignees}
                  options={USERS.filter(
                    (u) => u.user_id !== selectedOwnerId
                  ).map((u) => ({
                    value: u.user_id,
                    label: `${u.username} – ${u.department}`,
                  }))}
                  placeholder="Search users…"
                />
              </div>
            )}

            <div>
              <Label htmlFor="tags">Tags (comma-separated)</Label>
              <Input
                id="tags"
                value={newTags}
                onChange={(e) => setNewTags(e.target.value)}
                placeholder="frontend,urgent"
              />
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
                    const diffDays = Math.max(
                      1,
                      Math.round((sel.getTime() - today.getTime()) / 86400000)
                    );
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
                    const diffDays = Math.max(
                      1,
                      Math.round((sel.getTime() - today.getTime()) / 86400000)
                    );
                    setRecurrenceInterval(String(diffDays));
                  }
                }}
              />
              <Label htmlFor="is_recurring">Recurring Task</Label>
            </div>

            {isRecurring && (
              <div>
                <Label htmlFor="recurrence_interval">
                  Recurrence Interval (days)
                </Label>
                <Input
                  id="recurrence_interval"
                  type="text"
                  inputMode="numeric"
                  pattern="\\d*"
                  value={recurrenceInterval}
                  onKeyDown={(e) => {
                    const allowed = [
                      "Backspace",
                      "Delete",
                      "ArrowLeft",
                      "ArrowRight",
                      "Tab",
                      "Home",
                      "End",
                    ];
                    if (e.ctrlKey || e.metaKey) return;
                    if (allowed.includes(e.key)) return;
                    if (!/^[0-9]$/.test(e.key)) {
                      e.preventDefault();
                    }
                  }}
                  onPaste={(e) => {
                    const text = (
                      e.clipboardData || (window as any).clipboardData
                    ).getData("text");
                    if (!/^\\d+$/.test(text)) {
                      e.preventDefault();
                    }
                  }}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\\D/g, "");
                    setRecurrenceInterval(v);
                    // When user manually sets interval, auto-update due date (DD-MM-YYYY) and ISO field
                    if (isRecurring) {
                      if (v === "") {
                        setNewDueDate("");
                        setNewDueDateISO("");
                      } else {
                        const days = parseInt(v, 10);
                        if (!isNaN(days) && days >= 1) {
                          const today = new Date();
                          today.setHours(0, 0, 0, 0);
                          const target = new Date(
                            today.getTime() + days * 86400000
                          );
                          const yyyy = target.getFullYear();
                          const mm = String(target.getMonth() + 1).padStart(
                            2,
                            "0"
                          );
                          const dd = String(target.getDate()).padStart(2, "0");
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
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button onClick={createTask} disabled={isCreateDisabled}>
              Create Task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit task */}
      <Dialog open={showEdit} onOpenChange={setShowEdit}>
        <DialogContent className="w-[95vw] max-w-lg sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit Task</DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <div>
              <Label htmlFor="e_title">Title</Label>
              <Input
                id="e_title"
                value={editDraft?.title ?? ""}
                onChange={(e) =>
                  setEditDraft((d) => (d ? { ...d, title: e.target.value } : d))
                }
              />
            </div>

            <div>
              <Label htmlFor="e_desc">Description</Label>
              <Textarea
                id="e_desc"
                rows={3}
                value={editDraft?.description ?? ""}
                onChange={(e) =>
                  setEditDraft((d) =>
                    d ? { ...d, description: e.target.value } : d
                  )
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Priority</Label>
                <Select
                  value={
                    typeof editDraft?.priority !== "undefined"
                      ? String(editDraft.priority)
                      : ""
                  }
                  onValueChange={(v) =>
                    setEditDraft((d) => (d ? { ...d, priority: Number(v) } : d))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Project</Label>
                <Select
                  value={editDraft?.project ?? Object.keys(PROJECTS)[0]}
                  onValueChange={(v) =>
                    setEditDraft((d) => (d ? { ...d, project: v } : d))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select project" />
                  </SelectTrigger>
                  <SelectContent>
                    {PROJARR.map((p) => (
                      <SelectItem key={p.project_id} value={p.project_id}>
                        {p.name as any}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {currentUserRole === "Manager" && editDraft?.project && !/^OWN-/.test(editDraft.project) && (
              <div>
                <Label>Main Assignee</Label>
                <Select
                  value={editDraft?.ownerId ?? ""}
                  onValueChange={(v) => setEditDraft((d) => (d ? { ...d, ownerId: v } : d))}
                >
                  <SelectTrigger><SelectValue placeholder="Select owner" /></SelectTrigger>
                  <SelectContent>
                    {USERS.map((u) => (
                      <SelectItem key={u.user_id} value={u.user_id}>{u.username} – {u.department}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {editDraft?.creatorId === currentUserId && editDraft?.project && !/^OWN-/.test(editDraft.project) && (
              <div>
                <Label>Assigned Users</Label>
                <UserMultiSelect
                  value={editAssignees}
                  onChange={setEditAssignees}
                  options={USERS.filter(u => u.user_id !== (editDraft?.ownerId ?? selectedOwnerId)).map(u => ({ value: u.user_id, label: `${u.username} – ${u.department}` }))}
                  placeholder="Search users…"
                />
              </div>
            )}

            <div>
              <Label htmlFor="e_tags">Tags (comma-separated)</Label>
              <Input
                id="e_tags"
                value={editDraft?.tags ?? ""}
                onChange={(e) =>
                  setEditDraft((d) => (d ? { ...d, tags: e.target.value } : d))
                }
              />
            </div>

            <div>
              <Label htmlFor="e_due">Due Date</Label>
              <Input
                id="e_due"
                type="date"
                onChange={(e) => {
                  const [yyyy, mm, dd] = e.target.value.split("-");
                  setEditDueDate(`${dd}-${mm}-${yyyy}`);
                }}
                placeholder="DD-MM-YYYY"
              />
              {editDraft?.due_date && (
                <div className="text-xs text-black/60 mt-1">
                  Current: {formatDateDMY(editDraft.due_date)}
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="mt-2">
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button onClick={saveEdit} disabled={isEditDisabled}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}