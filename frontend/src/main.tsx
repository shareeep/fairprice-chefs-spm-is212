// src/main.tsx
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
// @ts-expect-error - TS import issue with .tsx extension
import { AuthProvider } from './contexts/AuthContext.tsx'
import ProtectedRoute from './components/ProtectedRoute'
import Login from "./pages/login";
import Projects from "./pages/projects";
import TaskBoard from "./pages/taskboard";
import Reports from "./pages/reports";
import Timesheet from "./pages/timesheet";
import Employees from "./pages/employees";
import Layout from "./components/Layout";
import NotFound from "./pages/NotFound"
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <AuthProvider>
    <BrowserRouter>
      <Routes>
        {/* Login route without Layout */}
        <Route path="/login" element={<Login />} />

        {/* All other routes with Layout and Protection */}
        <Route
          path="*"
          element={
            <ProtectedRoute>
              <Layout>
                <Routes>
                  <Route path="/projects" element={<Projects />} />
                  <Route path="/board" element={<TaskBoard />} />
                  <Route path="/timesheet" element={<Timesheet />} />
                  <Route path="/reports" element={
                    <ProtectedRoute requiredRoles={['Manager', 'HR']}>
                      <Reports />
                    </ProtectedRoute>
                  } />
                  <Route path="/employees" element={<Employees />} />
                  <Route path="/" element={<Navigate to="/projects" replace />} />
                  {/* Catch-all route for 404 */}
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Layout>
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  </AuthProvider>
);
