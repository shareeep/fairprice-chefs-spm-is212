// src/main.tsx
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from './contexts/AuthContext.tsx'
import Login from "./pages/Login";
import Home from "./pages/Home";
import Auth from "./pages/Auth";
import Projects from "./pages/projects";
import TaskBoard from "./pages/taskboard";
import Layout from "./components/Layout";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <AuthProvider>
    <BrowserRouter>
      <Routes>
        {/* Login route without Layout */}
        <Route path="/login" element={<Login />} />
        
        {/* All other routes with Layout */}
        <Route path="*" element={
          <Layout>
            <Routes>
              <Route path="/home" element={<Home />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/board" element={<TaskBoard />} />
              <Route path="/" element={<Navigate to="/home" replace />} />
            </Routes>
          </Layout>
        } />
      </Routes>
    </BrowserRouter>
  </AuthProvider>
);
