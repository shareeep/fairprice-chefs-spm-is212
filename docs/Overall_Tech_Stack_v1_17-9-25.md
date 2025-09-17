# Overall Tech Stack v1

## Tech Stack Summary

- **Frontend Framework**: React + Vite + Bun runtime
- **Frontend Components/CSS**: TBD (MUI, Tailwind+Radix, Mantine, etc.)
- **State Management**: TanStack Query (@tanstack/react-query)

- **Backend Framework**: FastAPI (ASGI)
- **Backend Database**: MongoDB Atlas (Cloud)
- **Database Driver**: Motor (async MongoDB driver)
- **Real-time Features**: MongoDB Change Streams + SSE Broadcasting (EventSource)

- **Authentication Service**: Supabase Auth
- **Authorization**: JWT with custom ROLE claims (RBAC)

- **CI/CD**: TBD
- **Deployment**: TBD

## Development Goal - Architecture Overview

```bash
                     ┌───────────────────────────────────┐
                     │             Browser                │
                     │                                   │
                     │   ┌───────────────┐ ┌───────────┐ │
                     │   │ React UI      │ │ Supabase  │ │
                     │   │  (pages, UI)  │ │ Auth      │ │
                     │   └───────┬───────┘ │(JWT+ROLE) │ │
                     │           │         └───────────┘ │
                     │   ┌───────▼────────┐              │
                     │   │ TanStack Query │              │
                     │   │  (server data  │              │
                     │   │   cache)       │              │
                     │   └───────┬────────┘              │
                     │           │                       │
                     │    fetch/mutate REST              │
                     │    (with JWT headers)             │
                     │           │                       │
                     │   ┌───────▼─────────┐             │
                     │   │ EventSource(SSE)│◀────────────┼─────┐
                     │   └─────────────────┘             │     │
                     └───────────────────────────────────┘     │
                                                                │ SSE events
                                                                │
                         ┌─────────────────────────────┐        │
                         │          FastAPI             │        │
                         │ ┌─────────────────────────┐ │        │
                         │ │ JWT Middleware (RBAC)   │ │        │
                         │ └───────────┬────────────┘ │        │
                         │ ┌───────────▼────────────┐ │        │
                         │ │ REST API (CRUD)         │ │        │
                         │ │  /tasks, /projects/...  │ │        │
                         │ └───────────┬────────────┘ │        │
                         │             │              │        │
                         │   ┌─────────▼─────────┐    │        │
                         │   │ MongoDB (Atlas/RS)│    │        │
                         │   │ tasks, projects   │    │        │
                         │   │ version, updatedAt│    │        │
                         │   └─────────┬─────────┘    │        │
                         │             │ ChangeStream │        │
                         │   ┌─────────▼─────────┐    │        │
                         │   │ ChangeStream Watch│    │        │
                         │   └─────────┬─────────┘    │        │
                         │             │              │        │
                         │   ┌─────────▼─────────┐    │        │
                         │   │ SSE Broadcaster   │────┼────────┘
                         │   │   (/events)       │
                         │   └───────────────────┘
                         └─────────────────────────────┘
```

## 🖥️ Frontend

**React (Vite + Bun runtime)** – fast dev/build setup.

**TanStack Query (@tanstack/react-query)** –

- Fetches server data (GET /tasks, etc).
- Mutations (POST/PATCH/DELETE) with cache updates.
- Single source of truth for tasks, projects, comments.

**EventSource (SSE, native browser API)** –

- Listens to task.created / task.updated / task.deleted.
- Hook merges events into TanStack Query cache (only if version/updatedAt is newer).

**UI framework (your choice)** – e.g. MUI, Tailwind+Radix, Mantine, etc.

**React Router** – navigation between Board / Calendar / Project views.

## ⚙️ Backend

**FastAPI (ASGI)** – REST API + SSE endpoint.

- Endpoints: GET /tasks, POST /tasks, PATCH /tasks/:id, DELETE /tasks/:id.
- SSE endpoint: GET /events?projectId=... streams realtime events.

**Motor (async MongoDB driver)** – efficient async access.

**MongoDB (Atlas or replica set)** –

- Collections: users, projects, tasks, comments, activity.
- Each doc has version (int) and updatedAt (timestamp) for optimistic concurrency.

**Mongo Change Streams** – capture inserts/updates/deletes on tasks.

**SSE Broadcaster** – FastAPI task that listens to change streams, fans out JSON events to connected clients.

**Supabase Auth** – User authentication and management.

- User registration and sign-in through Supabase Auth.
- JWT tokens with custom claims including a 'ROLE' field for Role-Based Access Control (RBAC).
- Secure API and SSE connections with role-based authorization.
- Integration with FastAPI middleware for token validation and role enforcement.

## 🔄 Data Flow

1. **Client**: fetches tasks via TanStack Query (GET /projects/:id/tasks) → stored in cache.

2. **User**: creates/updates/deletes a task (POST/PATCH/DELETE) → backend writes Mongo with OCC (expectedVersion).

3. **Backend**: Mongo emits a change event → FastAPI SSE broadcaster pushes {type, doc, version} to clients subscribed to that project.

4. **Frontend**: EventSource receives event → hook merges into TanStack Query cache (if newer).

5. **UI**: React components re-render automatically from cache updates.
