import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"
import { resolve } from "path"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": resolve("src"),
    },
  },
  server: {
    cors: true,
    proxy: {
      // Auth-specific endpoints to auth service (port 5001)
      '/api/profile': {
        target: 'http://localhost:5001',
        changeOrigin: true,
        secure: false,
      },
      '/api/auth': {
        target: 'http://localhost:5001',
        changeOrigin: true,
        secure: false,
      },
      // Project-specific endpoints to projects service (port 5000)
      '/api/projects': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
      },
      // Tasks endpoints to tasks service (port 5702)
      '/get_tasks': {
        target: 'http://localhost:5702',
        changeOrigin: true,
        secure: false,
      },
      '/add_task': {
        target: 'http://localhost:5702',
        changeOrigin: true,
        secure: false,
      },
      '/update_task_status': {
        target: 'http://localhost:5702',
        changeOrigin: true,
        secure: false,
      },
      '/update_task_details': {
        target: 'http://localhost:5702',
        changeOrigin: true,
        secure: false,
      },
      '/delete_task': {
        target: 'http://localhost:5702',
        changeOrigin: true,
        secure: false,
      },
      // Health checks for all services
      '/health': {
        target: 'http://localhost:5000', // Default to projects service
        changeOrigin: true,
        secure: false,
      },
      // WebSocket for tasks (if needed)
      '/socket.io': {
        target: 'http://localhost:5702',
        ws: true,
        changeOrigin: true,
      },
      // Fallback for any other /api routes to projects service
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
      }
    }
  }
})