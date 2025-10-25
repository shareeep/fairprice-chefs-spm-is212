// src/main.tsx
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ToastContainer } from "react-toastify";
// @ts-expect-error - TS import issue with .tsx extension
import { AuthProvider } from './contexts/AuthContext.tsx'
// @ts-expect-error - TS import issue with .tsx extension
import { NotificationProvider } from './contexts/NotificationContext.tsx'
import ProtectedRoute from './components/ProtectedRoute'
import NotificationSettings from "./pages/NotificationSettings.js";
import Login from "./pages/login";
import Projects from "./pages/projects";
import TaskBoard from "./pages/taskboard";
import Reports from "./pages/reports";
import HoursReports from "./pages/hoursReports";
import TeamReports from "./pages/teamReports";
import Timesheet from "./pages/timesheet";
import Employees from "./pages/employees";
import Layout from "./components/Layout";
import NotFound from "./pages/NotFound"
import NotificationCenter from "./pages/NotificationCenter.js";
import "./index.css";
import "react-toastify/dist/ReactToastify.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <AuthProvider>
    <BrowserRouter>
      <NotificationProvider>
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
                    <Route path="/timesheet" element={<Timesheet />} />
                  <Route path="/reports" element={
                    <ProtectedRoute requiredRoles={['Manager', 'HR']}>
                      <Reports />
                    </ProtectedRoute>
                  } />
                  <Route path="/hours-reports" element={
                    <ProtectedRoute requiredRoles={['Manager', 'HR']}>
                      <HoursReports />
                    </ProtectedRoute>
                  } />
                  <Route path="/team-reports" element={
                    <ProtectedRoute requiredRoles={['Manager', 'HR']}>
                      <TeamReports />
                    </ProtectedRoute>
                  } />
                  <Route path="/employees" element={<Employees />} />
                    <Route path="/projects" element={<Projects />} />
                    <Route path="/board" element={<TaskBoard />} />
                    <Route path="/" element={<Navigate to="/home" replace />} />
                    <Route path="/notifications" element={<NotificationCenter/>}/>
            <Route path="/notificationsettings" 
            element={
              <ProtectedRoute requiredRoles={['Manager']}>
                <NotificationSettings />
              </ProtectedRoute>
            } 
          />
                    {/* Catch-all route for 404 */}
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Layout>
              </ProtectedRoute>
            }
          />
        </Routes>
        
        {/* Global Toast Container */}
        <ToastContainer
          position="top-right"
          autoClose={5000}
          hideProgressBar={false}
          newestOnTop={true}
          closeOnClick
          rtl={false}
          pauseOnFocusLoss
          draggable
          pauseOnHover
          theme="light"
        />
      </NotificationProvider>
    </BrowserRouter>
  </AuthProvider>
);