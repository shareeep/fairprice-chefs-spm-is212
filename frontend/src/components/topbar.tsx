import React from "react";
import "./topbar.css";

export default function Topbar() {
  return (
    <header className="topbar">
      <div className="brand">🙂</div>
      <div className="spacer" />
      <button className="icon-btn" aria-label="Notifications">🔔</button>
      <button className="icon-btn" aria-label="Menu">
        <span className="bar" />
        <span className="bar" />
        <span className="bar" />
      </button>
    </header>
  );
}
