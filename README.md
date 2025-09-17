# fairprice-chefs-spm-is212

A comprehensive Project Management system built with React + Vite frontend and FastAPI + MongoDB backend.

## Tech Stack

- **Frontend**: React + Vite + TypeScript + Bun runtime
- **Backend**: FastAPI (ASGI) + MongoDB Atlas + Motor (async driver)
- **State Management**: TanStack Query (@tanstack/react-query)
- **Real-time**: MongoDB Change Streams + Server-Sent Events (SSE)
- **Authentication**: Supabase Auth with JWT + RBAC

For detailed tech stack information, see [docs/Overall_Tech_Stack_v1_17-9-25.md](docs/Overall_Tech_Stack_v1_17-9-25.md)

## Project Structure

```text
project-root/
├─ frontend/                      # React + Vite + TypeScript
├─ backend/                       # FastAPI + Motor + MongoDB
├─ docs/                          # Documentation
└─ README.md
```

### Frontend Structure (React + Vite + TS)

```text
frontend/
├─ public/
├─ src/
│  ├─ app/                         # App-level wiring
│  │  ├─ providers/
│  │  │  ├─ QueryClientProvider.tsx
│  │  │  └─ RouterProvider.tsx
│  │  ├─ routes/
│  │  │  ├─ index.tsx              # createBrowserRouter()
│  │  │  └─ guards.tsx             # (optional) auth guards
│  │  ├─ config.ts                 # BASE_URL, SSE_URL from env
│  │  └─ main.tsx                  # entry: mounts <App />
│  │
│  ├─ services/                    # cross-feature services
│  │  ├─ http.ts                   # fetch wrapper (baseURL, auth headers)
│  │  ├─ sse.ts                    # EventSource client & helpers
│  │  └─ time.ts                   # date helpers (if needed)
│  │
│  ├─ shared/                      # generic, reusable building blocks
│  │  ├─ components/
│  │  │  ├─ Loading.tsx
│  │  │  ├─ ErrorState.tsx
│  │  │  └─ Button.tsx
│  │  ├─ hooks/
│  │  │  └─ useDebounce.ts
│  │  ├─ lib/
│  │  │  ├─ queryKeys.ts           # centralize tanstack keys
│  │  │  └─ types.ts               # cross-feature types (User, ID, etc.)
│  │  └─ styles/
│  │     └─ index.css
│  │
│  ├─ features/                    # DOMAIN-FIRST (recommended)
│  │  ├─ projects/
│  │  │  ├─ api/                   # REST calls (thin); all use http.ts
│  │  │  │  ├─ getProjects.ts
│  │  │  │  └─ getProject.ts
│  │  │  ├─ hooks/
│  │  │  │  ├─ useProjects.ts      # useQuery wrappers
│  │  │  │  └─ useProject.ts
│  │  │  ├─ components/
│  │  │  │  ├─ ProjectList.tsx
│  │  │  │  └─ ProjectCard.tsx
│  │  │  ├─ pages/
│  │  │  │  ├─ ProjectsPage.tsx
│  │  │  │  └─ ProjectPage.tsx
│  │  │  └─ types.ts
│  │  │
│  │  ├─ tasks/
│  │  │  ├─ api/
│  │  │  │  ├─ listTasks.ts
│  │  │  │  ├─ createTask.ts
│  │  │  │  ├─ updateTask.ts
│  │  │  │  └─ deleteTask.ts
│  │  │  ├─ hooks/
│  │  │  │  ├─ useTasks.ts         # useQuery(["tasks",{projectId,...}], ...)
│  │  │  │  ├─ useTaskEvents.ts    # SSE -> setQueryData merge
│  │  │  │  └─ useTaskMutations.ts # create/update/delete (no optimistic)
│  │  │  ├─ components/
│  │  │  │  ├─ TaskList.tsx
│  │  │  │  ├─ TaskItem.tsx
│  │  │  │  └─ TaskEditor.tsx
│  │  │  ├─ pages/
│  │  │  │  └─ TasksPage.tsx
│  │  │  └─ types.ts
│  │  │
│  │  └─ comments/                 # same pattern
│  │
│  ├─ assets/
│  ├─ env.d.ts
│  └─ index.html
│
├─ vite.config.ts
├─ tsconfig.json
└─ .env.local                      # VITE_API_URL, VITE_SSE_URL
```

### Backend Structure (FastAPI + Motor + MongoDB)

```text
backend/
├─ app/
│  ├─ main.py                     # FastAPI app factory, include_routers, startup tasks
│  ├─ core/
│  │  ├─ config.py                # settings (env, urls, CORS)
│  │  ├─ logging.py               # structlog/loguru setup (optional)
│  │  └─ security.py              # JWT utils, auth deps (optional)
│  │
│  ├─ db/
│  │  ├─ mongo.py                 # Motor client, get_db()
│  │  ├─ init_indexes.py          # ensureIndexes() at startup
│  │  └─ repositories/            # data access layer (thin)
│  │     ├─ tasks_repo.py
│  │     └─ projects_repo.py
│  │
│  ├─ api/
│  │  ├─ deps.py                  # common Depends (db, auth)
│  │  └─ routes/
│  │     ├─ projects.py           # GET /projects, GET /projects/{id}
│  │     ├─ tasks.py              # CRUD: /projects/{id}/tasks, /tasks/{id}
│  │     └─ health.py             # HEALTH: ping for status of service (alive)
│  │
│  ├─ schemas/                    # Pydantic models
│  │  ├─ task.py                  # TaskIn, TaskOut, TaskUpdate
│  │  ├─ project.py
│  │  └─ common.py                # ObjectIdStr, Timestamp, etc.
│  │
│  ├─ services/
│  │  ├─ tasks_service.py         # business logic (OCC, transactions)
│  │  └─ events/
│  │     ├─ change_stream.py      # async watcher (Mongo change streams)
│  │     └─ sse.py                # connection registry, broadcast(), /events handler
│  │
│  └─ tests/
│     ├─ unit/
│     │  └─ test_tasks_service.py
│     └─ integration/
│        └─ test_tasks_api.py
│
├─ requirements.txt
├─ .env
├─ Dockerfile                     # Docker container for backend
└─ docker-compose.yml             # Docker setup for backend service
```

## Architecture Notes

### Frontend

- **Feature-first structure**: Keeps API calls, hooks, components, and types for a domain together
- **TanStack Query keys**: Centralized in `shared/lib/queryKeys.ts` to prevent mismatches
- **SSE Integration**: Single `useTaskEvents(projectId)` per page/view; calls `queryClient.setQueryData` to merge events
- **URL-based filters**: Keep filters in URL params (no global store): `?tags=frontend,infra&view=board`

### Backend

- **Docker Deployment**: Backend runs in Docker containers for consistent environments
- **MongoDB Atlas**: Uses cloud MongoDB Atlas (no local database setup required)

- **Optimistic Concurrency Control (OCC)**: Due to concerns with two people adjusting the same task/project at the same time, we can use OCC to counter these issues. In `tasks_service.py` do `update_one({ _id, version: expectedVersion }, { $set:..., $inc: {version:1}})`. Return 409 if `matched_count==0`

- **SSE Architecture**:
  - `sse.py` keeps `projectId -> set[StreamingResponse writers]`
  - `change_stream.py` watches tasks and broadcasts `{ type, doc, version, updatedAt }` to projectId channel
- **Database Indexes**: Created at startup in `init_indexes.py` for tasks(projectId, status, order), tasks(assigneeId), etc.

## Getting Started

1. **Frontend Setup**:

   ```bash
   cd frontend
   bun install
   bun dev
   ```

2. **Backend Setup (Docker)**:

   ```bash
   cd backend
   # Build and run with Docker Compose
   docker-compose up --build
   ```

   **Alternative (Local Development)**:

   ```bash
   cd backend
   pip install -r requirements.txt
   uvicorn app.main:app --reload
   ```

3. **Environment Configuration**:
   - Copy `.env.local.example` to `.env.local` in frontend
   - Copy `.env.example` to `.env` in backend
   - Configure MongoDB Atlas connection string and Supabase credentials
