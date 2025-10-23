import React from "react";
import { Button } from "@/components/ui/button";
import { SubtaskCard } from "./SubtaskCard";
import { AddSubtaskForm } from "./AddSubtaskForm";
import { Subtask } from "@/hooks/useSubtasks";

interface SubtasksSectionProps {
  taskSubtasks: Subtask[];
  loadingSubtasks: boolean;
  showAddSubtask: boolean;
  newSubTitle: string;
  newSubDesc: string;
  newSubPriority: number | "";
  newSubDue: string;
  newSubAssignees: string[];
  allUsers: any[];
  projUsers: any[];
  selectedOwnerId: string;
  isAddSubtaskDisabled: boolean;
  maxDate: string;
  userMap: Record<string, { username: string }>;
  currentUserId: string;
  onToggleAddSubtask: () => void;
  onTitleChange: (value: string) => void;
  onDescChange: (value: string) => void;
  onPriorityChange: (value: number | "") => void;
  onDueChange: (value: string) => void;
  onAssigneesChange: (value: string[]) => void;
  onAddSubtask: () => void;
  onCancelAdd: () => void;
  onStatusChange: (subtaskId: string, status: "to_do" | "in_progress" | "done" | "blocked") => void;
  onViewSubtask: (subtask: Subtask) => void;
  onEditSubtask: (subtask: Subtask) => void;
  onDeleteSubtask: (subtask: Subtask) => void;
}

export function SubtasksSection({
  taskSubtasks,
  loadingSubtasks,
  showAddSubtask,
  newSubTitle,
  newSubDesc,
  newSubPriority,
  newSubDue,
  newSubAssignees,
  allUsers,
  projUsers,
  selectedOwnerId,
  isAddSubtaskDisabled,
  maxDate,
  userMap,
  currentUserId,
  onToggleAddSubtask,
  onTitleChange,
  onDescChange,
  onPriorityChange,
  onDueChange,
  onAssigneesChange,
  onAddSubtask,
  onCancelAdd,
  onStatusChange,
  onViewSubtask,
  onEditSubtask,
  onDeleteSubtask,
}: SubtasksSectionProps) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Subtasks</h3>
        <Button size="sm" variant="ghost" onClick={onToggleAddSubtask}>
          {showAddSubtask ? "Cancel" : "Add subtask"}
        </Button>
      </div>

      {showAddSubtask && (
        <AddSubtaskForm
          newSubTitle={newSubTitle}
          newSubDesc={newSubDesc}
          newSubPriority={newSubPriority}
          newSubDue={newSubDue}
          newSubAssignees={newSubAssignees}
          allUsers={allUsers}
          projUsers={projUsers}
          selectedOwnerId={selectedOwnerId}
          isDisabled={isAddSubtaskDisabled}
          maxDate={maxDate}
          onTitleChange={onTitleChange}
          onDescChange={onDescChange}
          onPriorityChange={onPriorityChange}
          onDueChange={onDueChange}
          onAssigneesChange={onAssigneesChange}
          onAdd={onAddSubtask}
          onCancel={onCancelAdd}
        />
      )}

      {loadingSubtasks ? (
        <div className="mt-3 text-sm text-black/60">Loading subtasks...</div>
      ) : taskSubtasks.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {taskSubtasks.map((st) => (
            <SubtaskCard
              key={st.subtaskId}
              subtask={st}
              userMap={userMap}
              currentUserId={currentUserId}
              onStatusChange={onStatusChange}
              onView={onViewSubtask}
              onEdit={onEditSubtask}
              onDelete={onDeleteSubtask}
            />
          ))}
        </ul>
      ) : (
        <div className="mt-3 text-sm text-black/60">No subtasks</div>
      )}
    </div>
  );
}
