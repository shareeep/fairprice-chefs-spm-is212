import React from "react";
import "../styles/taskboard.css";

export default function TaskBoard() {
  return (
    <div className="px-4 sm:px-6 lg:px-8">
      {/* Content */}
      <main className="py-6">
        <h1 className="text-2xl font-bold text-slate-900 mb-6">Task Board</h1>

        <section className="bg-white rounded-lg border border-slate-200 shadow-sm">
          <div className="p-6 border-b border-slate-200">
            <h2 className="text-lg font-semibold text-slate-900">Your Task Board</h2>
            <div className="flex items-center gap-2 mt-2">
              <button className="text-slate-500 hover:text-slate-700" aria-label="History">⟳</button>
              <button className="text-slate-500 hover:text-slate-700" aria-label="Add">＋</button>
              <button className="text-slate-500 hover:text-slate-700" aria-label="More">⋮</button>
            </div>
          </div>

          {/* Columns */}
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {/* To-Do */}
              <div className="space-y-3">
                <h3 className="font-medium text-slate-900 text-sm">To-Do</h3>
                <div className="h-32 bg-slate-100 rounded-lg border-2 border-dashed border-slate-300 flex items-center justify-center">
                  <span className="text-slate-500 text-sm">No tasks</span>
                </div>
              </div>

              {/* In Progress */}
              <div className="space-y-3">
                <h3 className="font-medium text-slate-900 text-sm">In Progress</h3>
                <div className="space-y-2">
                  <div className="h-20 bg-blue-50 border border-blue-200 rounded p-3">
                    <div className="text-sm font-medium text-blue-900">Sample Task 1</div>
                  </div>
                  <div className="h-20 bg-blue-50 border border-blue-200 rounded p-3">
                    <div className="text-sm font-medium text-blue-900">Sample Task 2</div>
                  </div>
                  <div className="h-20 bg-blue-50 border border-blue-200 rounded p-3">
                    <div className="text-sm font-medium text-blue-900">Sample Task 3</div>
                  </div>
                </div>
              </div>

              {/* Done */}
              <div className="space-y-3">
                <h3 className="font-medium text-slate-900 text-sm">Done</h3>
                <div className="h-20 bg-green-50 border border-green-200 rounded p-3">
                  <div className="text-sm font-medium text-green-900">Completed Task</div>
                </div>
              </div>

              {/* Blocked */}
              <div className="space-y-3">
                <h3 className="font-medium text-slate-900 text-sm">Blocked</h3>
                <div className="h-32 bg-slate-100 rounded-lg border-2 border-dashed border-slate-300 flex items-center justify-center">
                  <span className="text-slate-500 text-sm">No blocked tasks</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
