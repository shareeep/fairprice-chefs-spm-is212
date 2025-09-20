import React from "react";
import "./taskcard.css";

export type Task = {
  id: string;
  title: string;
  description?: string;
  assignee?: string;
};

type Props = {
  task: Task;
  onOpen?: (task: Task) => void;
};

export default function TaskCard({ task, onOpen }: Props) {
  return (
    <div className="task-card" onClick={() => onOpen?.(task)}>
      <div className="task-title">{task.title}</div>
      {task.description && <div className="task-desc">{task.description}</div>}
      {task.assignee && <div className="task-meta">👤 {task.assignee}</div>}
      <div className="task-actions">
        <button
          className="btn"
          onClick={(e) => {
            e.stopPropagation();
            onOpen?.(task);
          }}
        >
          Open
        </button>
      </div>
    </div>
  );
}
