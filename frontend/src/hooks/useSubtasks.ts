import { useState, useEffect, useCallback } from "react";

export interface Subtask {
  subtaskId: string;
  parentTaskId: string;
  title: string;
  description: string;
  priority: number;
  due_date: string;
  creatorId: string;
  ownerId: string;
  assigned_users: string[];
  status: "to_do" | "in_progress" | "done" | "blocked";
  datetime_created?: string;
  tags?: string;
}

export interface UseSubtasksProps {
  openTaskId: string | null;
  currentUserId: string;
  selectedOwnerId: string;
}

export function useSubtasks({
  openTaskId,
  currentUserId,
  selectedOwnerId
}: UseSubtasksProps) {
  // Subtask data state
  const [taskSubtasks, setTaskSubtasks] = useState<Subtask[]>([]);
  const [loadingSubtasks, setLoadingSubtasks] = useState(false);

  // UI state
  const [openSubtask, setOpenSubtask] = useState<Subtask | null>(null);
  const [showAddSubtask, setShowAddSubtask] = useState(false);
  const [showEditSubtask, setShowEditSubtask] = useState(false);
  const [confirmDeleteSubtask, setConfirmDeleteSubtask] = useState<Subtask | null>(null);

  // Form state for adding subtasks
  const [newSubTitle, setNewSubTitle] = useState("");
  const [newSubDesc, setNewSubDesc] = useState("");
  const [newSubPriority, setNewSubPriority] = useState<number | "">("");
  const [newSubDue, setNewSubDue] = useState("");
  const [newSubAssignees, setNewSubAssignees] = useState<string[]>([]);

  // Form state for editing subtasks
  const [editSubDraft, setEditSubDraft] = useState<Subtask | null>(null);

  // Max date state for subtask due date
  const [maxDate, setMaxDate] = useState<string>("");

  // Validation
  const isAddSubtaskDisabled = !(
    newSubTitle.trim() &&
    newSubDesc.trim() &&
    typeof newSubPriority === "number" &&
    newSubPriority >= 1 &&
    newSubPriority <= 10 &&
    newSubDue.trim() &&
    !!selectedOwnerId &&
    newSubAssignees.length > 0 &&
    openTaskId
  );

  // Fetch subtasks when openTaskId changes
  useEffect(() => {
    if (!openTaskId) {
      setTaskSubtasks([]);
      return;
    }
    
    setLoadingSubtasks(true);
    fetch(`http://localhost:5799/get_subtasks/${openTaskId}`)
      .then((res) => res.json())
      .then((data) => {
        setTaskSubtasks((Array.isArray(data) ? data : (data?.subtasks ?? [])) as Subtask[]);
      })
      .catch((err) => {
        console.error("Error fetching subtasks:", err);
        setTaskSubtasks([]);
      })
      .finally(() => setLoadingSubtasks(false));
  }, [openTaskId]);

  // Fetch task users when showing add/edit subtask forms
  useEffect(() => {
    if ((showAddSubtask || showEditSubtask) && openTaskId) {
      fetch(`http://localhost:5702/get_task_users/${openTaskId}/${currentUserId}`)
        .then((res) => res.json())
        .then((data) => {
          console.log("Task members fetched:", data);
          // Note: This would need to be handled by parent component
          // as projUsers is passed as prop
        })
        .catch((err) => console.error("Error fetching task members:", err));
    }
  }, [showAddSubtask, showEditSubtask, openTaskId, currentUserId]);

  // Fetch task due date when showing add subtask form
  useEffect(() => {
    if (showAddSubtask && openTaskId) {
      fetch(`http://localhost:5702/get_due_date/${openTaskId}`)
        .then((res) => res.json())
        .then((data) => {
          console.log("Task due date fetched:", data);
          if (data.due_date) {
            // Convert DD-MM-YYYY to YYYY-MM-DD
            const [day, month, year] = data.due_date.split("-");
            const formattedDate = `${year}-${month}-${day}`;
            setMaxDate(formattedDate);
          }
        })
        .catch((err) => console.error("Error fetching task due date:", err));
    }
  }, [showAddSubtask, openTaskId]);

  // API Functions
  const fetchSubtasks = useCallback(async (taskId: string) => {
    setLoadingSubtasks(true);
    try {
      const res = await fetch(`http://localhost:5799/get_subtasks/${taskId}`);
      const data = await res.json();
      setTaskSubtasks((Array.isArray(data) ? data : (data?.subtasks ?? [])) as Subtask[]);
    } catch (err) {
      console.error("Error fetching subtasks:", err);
      setTaskSubtasks([]);
    } finally {
      setLoadingSubtasks(false);
    }
  }, []);

  const addSubtask = useCallback(async () => {
    if (!openTaskId || isAddSubtaskDisabled) {
      console.warn("Cannot add subtask — all fields are required.");
      return;
    }

    const payload = {
      parentTaskId: openTaskId,
      title: newSubTitle.trim(),
      description: newSubDesc.trim(),
      priority: Number(newSubPriority),
      due_date: newSubDue,
      creatorId: currentUserId,
      ownerId: selectedOwnerId,
      assigned_users: newSubAssignees,
      status: "to_do" as const,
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

      // Reset form
      setNewSubTitle("");
      setNewSubDesc("");
      setNewSubPriority("");
      setNewSubDue("");
      setNewSubAssignees([]);
      setShowAddSubtask(false);

      return { success: true, subtask: createdSub };
    } catch (err) {
      console.error("Error creating subtask:", err);
      return { success: false, error: "Failed to create subtask. Please try again." };
    }
  }, [openTaskId, isAddSubtaskDisabled, newSubTitle, newSubDesc, newSubPriority, newSubDue, currentUserId, selectedOwnerId, newSubAssignees]);

  const updateSubtaskStatus = useCallback(async (subtaskId: string, status: "to_do" | "in_progress" | "done" | "blocked") => {
    // Optimistic update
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
        // Revert optimistic update
        setTaskSubtasks((s) =>
          s.map((st) =>
            st.subtaskId === subtaskId ? { ...st, status: st.status } : st
          )
        );
        return { success: false, error: "Failed to update subtask status!" };
      } else {
        console.log("Subtask status updated successfully:", data);
        return { success: true };
      }
    } catch (err) {
      console.error("Network or server error:", err);
      // Revert optimistic update
      setTaskSubtasks((s) =>
        s.map((st) =>
          st.subtaskId === subtaskId ? { ...st, status: st.status } : st
        )
      );
      return { success: false, error: "Error updating subtask status." };
    }
  }, []);

  const saveEditSubtask = useCallback(async () => {
    if (!editSubDraft) return { success: false, error: "No subtask to edit" };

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

      return { success: true };
    } catch (err) {
      console.error("Update subtask error:", err);
      return { success: false, error: "Failed to update subtask" };
    }
  }, [editSubDraft]);

  const deleteSubtask = useCallback(async (subtaskId: string) => {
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

      return { success: true };
    } catch (error) {
      console.error("Delete failed:", error);
      return { success: false, error: "Failed to delete subtask." };
    }
  }, []);

  // UI Helper functions
  const openSubtaskDetail = useCallback((st: Subtask) => {
    setOpenSubtask(st);
  }, []);

  const openEditSubtask = useCallback((st: Subtask) => {
    setEditSubDraft({ ...st });
    setShowEditSubtask(true);
    setOpenSubtask(null);
  }, []);

  const resetAddForm = useCallback(() => {
    setNewSubTitle("");
    setNewSubDesc("");
    setNewSubPriority("");
    setNewSubDue("");
    setNewSubAssignees([]);
  }, []);

  const resetEditForm = useCallback(() => {
    setEditSubDraft(null);
    setShowEditSubtask(false);
  }, []);

  return {
    // State
    taskSubtasks,
    loadingSubtasks,
    openSubtask,
    showAddSubtask,
    showEditSubtask,
    confirmDeleteSubtask,
    newSubTitle,
    newSubDesc,
    newSubPriority,
    newSubDue,
    newSubAssignees,
    editSubDraft,
    isAddSubtaskDisabled,
    maxDate,

    // Setters
    setOpenSubtask,
    setShowAddSubtask,
    setShowEditSubtask,
    setConfirmDeleteSubtask,
    setNewSubTitle,
    setNewSubDesc,
    setNewSubPriority,
    setNewSubDue,
    setNewSubAssignees,
    setEditSubDraft,

    // API functions
    fetchSubtasks,
    addSubtask,
    updateSubtaskStatus,
    saveEditSubtask,
    deleteSubtask,

    // UI helpers
    openSubtaskDetail,
    openEditSubtask,
    resetAddForm,
    resetEditForm,
  };
}