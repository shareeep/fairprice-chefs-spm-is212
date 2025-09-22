// src/main.tsx
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/login";
import Home from "./pages/home";
import Projects from "./pages/projects";
import TaskBoard from "./pages/taskboard";
import Layout from "./components/Layout";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Layout>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/home" element={<Home />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/taskboard" element={<TaskBoard />} />
        <Route path="/" element={<Navigate to="/home" replace />} />
      </Routes>
    </Layout>
  </BrowserRouter>
);
