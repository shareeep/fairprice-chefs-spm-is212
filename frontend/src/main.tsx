import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Topbar from "./components/topbar";
import Login from "./pages/login";
import TaskBoard from "./pages/taskboard";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Topbar />
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/board" element={<TaskBoard />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);

