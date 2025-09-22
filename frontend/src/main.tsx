// src/main.tsx
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/login";
import Home from "./pages/home";
import Projects from "./pages/projects";
import TaskBoard from "./pages/taskboard";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/home" element={<Home />} />
      <Route path="/projects" element={<Projects />} />
      <Route path="/board" element={<TaskBoard />} />
      <Route path="/" element={<Navigate to="/home" replace />} />
    </Routes>
  </BrowserRouter>
);
