import type { Project } from '@/types/project';

export const initialProjects: Project[] = [
  {
    project_id: "PRJ-A1B2C3",
    name: "Website Redesign",
    description: "Complete overhaul of company website with modern design and improved user experience",
    status: "active",
    owner_id: 1,
    owner_name: "John Doe",
    members: [
      { user_id: 2, user_name: "Jane Smith", role: "staff", added_date: "2025-09-15T00:00:00Z" },
      { user_id: 3, user_name: "Bob Wilson", role: "staff", added_date: "2025-09-16T00:00:00Z" }
    ],
    created_date: "2025-09-15T00:00:00Z",
    updated_date: "2025-09-22T00:00:00Z",
    tasks: [
      {
        task_id: "TSK-001",
        title: "Design homepage mockup",
        description: "Create wireframes and mockups for the new homepage design",
        status: "in_progress",
        priority: "high",
        assignee: "Jane Smith",
        due_date: "2025-09-25T00:00:00Z",
        created_date: "2025-09-15T00:00:00Z"
      },
      {
        task_id: "TSK-002", 
        title: "Implement responsive navigation",
        description: "Build mobile-first navigation component with accessibility features",
        status: "todo",
        priority: "medium",
        assignee: "Bob Wilson",
        due_date: "2025-09-28T00:00:00Z",
        created_date: "2025-09-16T00:00:00Z"
      }
    ]
  },
  {
    project_id: "PRJ-D4E5F6",
    name: "Mobile App Development", 
    description: "Native mobile app for iOS and Android platforms with full feature parity",
    status: "active",
    owner_id: 4,
    owner_name: "Alice Johnson",
    members: [
      { user_id: 5, user_name: "Charlie Brown", role: "staff", added_date: "2025-09-10T00:00:00Z" }
    ],
    created_date: "2025-09-10T00:00:00Z",
    updated_date: "2025-09-21T00:00:00Z",
    tasks: [
      {
        task_id: "TSK-004",
        title: "Setup React Native project",
        description: "Initialize React Native project with required dependencies",
        status: "done",
        priority: "high",
        assignee: "Charlie Brown",
        created_date: "2025-09-10T00:00:00Z"
      }
    ]
  }
];
