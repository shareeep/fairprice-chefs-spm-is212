import React, { useMemo, useState, useEffect } from "react";
import "../styles/taskboard.css";
import TaskCard from "../components/taskcard";
import { DragDropContext, Droppable, Draggable, type DropResult } from "@hello-pangea/dnd";

type ColumnKey = "todo" | "inprogress" | "done" | "blocked";

type Task = {
  id: string; 
  taskId: string;
  title: string;
  description: string;
  assigned_users: Array<string>;
  status: string;
};

type BoardState = Record<ColumnKey, Task[]>;


export default function TaskBoard() {
  const [board, setBoard] = useState<BoardState>({
    todo: [],
    inprogress: [],
    done: [],
    blocked: [],
  });

  const [query, setQuery] = useState("");
  const [openTask, setOpenTask] = useState<Task | null>(null);
  const [showCreate, setShowCreate] = useState(false);


  useEffect(() => {
    fetch("http://localhost:5702/get_tasks/user002")
      .then((res) => res.json())
      .then((data: Task[]) => {
        const newBoard: BoardState = {
          todo: [],
          inprogress: [],
          done: [],
          blocked: [],
        };

        data.forEach((task) => {
          const formattedTask: Task = {
            ...task,
            id: task.taskId, 
          };

          switch (task.status) {
            case "to_do":
              newBoard.todo.push(formattedTask);
              break;
            case "in_progress":
              newBoard.inprogress.push(formattedTask);
              break;
            case "done":
              newBoard.done.push(formattedTask);
              break;
            case "blocked":
              newBoard.blocked.push(formattedTask);
              break;
            default:
              break;
          }
        });

        setBoard(newBoard);
      })
      .catch((err) => console.error("Failed to fetch tasks:", err));
  }, []);

  const filtered = useMemo<BoardState>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return board;
    const filt = (arr: Task[]) =>
      arr.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.description ?? "").toLowerCase().includes(q) ||
          t.assigned_users.some(user => user.toLowerCase().includes(q))
      );
    return {
      todo: filt(board.todo),
      inprogress: filt(board.inprogress),
      done: filt(board.done),
      blocked: filt(board.blocked),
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
      next[to].splice(destination.index, 0, moved);
      return next;
    });
  }

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const title = String(form.get("title") || "").trim();
    const description = String(form.get("description") || "").trim();
    const assignee = String(form.get("assignee") || "").trim();
    const column = (form.get("column") || "todo") as ColumnKey;

    if (!title || !assignee) return;

    const newTask: Task = {
      id: "t" + Math.random().toString(36).slice(2, 8),
      title,
      description,
      assignee,
    };
    setBoard((prev) => ({ ...prev, [column]: [newTask, ...prev[column]] }));
    setShowCreate(false);
  }




  return (
    <div className="board-root">
      <main className="board-shell">
        <h1 className="greeting">Welcome Back, User 001!</h1>

        <section className="board-card board-fill">
          <div className="board-header">
            <h2>Your Task Board</h2>

            <div className="search-wrap centered">
              <input
                className="search-input"
                type="search"
                placeholder="Search tasks..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button className="btn">Search</button>
            </div>

            <div className="header-controls">
              <div className="progress-ghost" />
              <button className="small-icon" aria-label="Refresh">⟳</button>
              <button className="small-icon" aria-label="New Task" onClick={() => setShowCreate(true)}>＋</button>
              <button className="small-icon" aria-label="More">⋮</button>
            </div>
          </div>

          <DragDropContext onDragEnd={onDragEnd}>
            <div className="columns">
              {(["todo", "inprogress", "done", "blocked"] as ColumnKey[]).map((colKey) => (
                <Droppable droppableId={colKey} key={colKey}>
                  {(provided, snapshot) => (
                    <div
                      className={`column ${snapshot.isDraggingOver ? "dropping" : ""}`}
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                    >
                      <div className="column-title">
                        {colKey === "todo" && "To-Do"}
                        {colKey === "inprogress" && "In Progress"}
                        {colKey === "done" && "Done"}
                        {colKey === "blocked" && "Blocked"}
                      </div>

                      {filtered[colKey].length ? (
                        filtered[colKey].map((t, idx) => (
                          <Draggable draggableId={t.id} index={idx} key={t.id}>
                            {(dragProvided, dragSnapshot) => (
                              <div
                                ref={dragProvided.innerRef}
                                {...dragProvided.draggableProps}
                                {...dragProvided.dragHandleProps}
                                className={`drag-wrapper ${dragSnapshot.isDragging ? "dragging" : ""}`}
                              >
                                <TaskCard task={t} onOpen={setOpenTask} />
                              </div>
                            )}
                          </Draggable>
                        ))
                      ) : (
                        <div className="placeholder">No tasks</div>
                      )}

                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              ))}
            </div>
          </DragDropContext>
        </section>
      </main>

      {/* Task details modal */}
      {openTask && (
        <div className="modal-backdrop" onClick={() => setOpenTask(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">{openTask.title}</h3>
            <div className="modal-sub">Assignee: {openTask.assignee}</div>
            <p className="modal-body">{openTask.description || "No description."}</p>
            <div className="modal-actions">
              <button className="btn" onClick={() => setOpenTask(null)}>Close</button>
              <button className="btn btn-secondary">Edit</button>
            </div>
          </div>
        </div>
      )}

      {/* Create task modal */}
      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={handleCreate}>
            <h3 className="modal-title">Create New Task</h3>

            <div className="form-group">
              <label className="form-label" htmlFor="title">Title</label>
              <input id="title" name="title" className="form-input" placeholder="e.g., Implement search" required />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="description">Description</label>
              <textarea id="description" name="description" className="form-textarea" rows={3} placeholder="Optional details" />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="assignee">Assignee</label>
              <input
                id="assignee"
                name="assignee"
                className="form-input"
                placeholder="Who owns this task?"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="column">Column</label>
              <select id="column" name="column" className="form-input">
                <option value="todo">To-Do</option>
                <option value="inprogress">In Progress</option>
                <option value="done">Done</option>
                <option value="blocked">Blocked</option>
              </select>
            </div>

            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>
                Cancel
              </button>
              <button type="submit" className="btn">Create Task</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
