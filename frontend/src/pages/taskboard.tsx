import React from "react";
import "../styles/taskboard.css";

export default function TaskBoard() {
  return (
    <div className="board-root">
      {/* Top bar */}
      <header className="board-topbar">
        <div className="brand">🙂</div>
        <div className="spacer" />
        <button className="icon-btn" aria-label="Notifications">🔔</button>
        <button className="icon-btn" aria-label="Menu">
          <span className="bar" />
          <span className="bar" />
          <span className="bar" />
        </button>
      </header>

      {/* Content */}
      <main className="board-shell">
        <h1 className="greeting">Welcome Back, User 001!</h1>

        <section className="board-card">
          <div className="board-header">
            <h2>Your Task Board</h2>
            <div className="header-controls">
              <div className="progress-ghost" />
              <button className="small-icon" aria-label="History">⟳</button>
              <button className="small-icon" aria-label="Add">＋</button>
              <button className="small-icon" aria-label="More">⋮</button>
            </div>
          </div>

          {/* Columns */}
          <div className="columns">
            {/* To-Do */}
            <div className="column">
              <div className="column-title">To-Do</div>
              <div className="card placeholder" />
            </div>

            {/* In Progress */}
            <div className="column">
              <div className="column-title">In Progress</div>
              <div className="card placeholder" />
              <div className="card placeholder" />
              <div className="card placeholder" />
            </div>

            {/* Done */}
            <div className="column">
              <div className="column-title">Done</div>
              <div className="card placeholder" />
            </div>

            {/* Blocked */}
            <div className="column">
              <div className="column-title">Blocked</div>
              {/* empty state */}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
