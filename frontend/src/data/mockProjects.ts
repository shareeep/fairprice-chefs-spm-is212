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
      { user_id: 3, user_name: "Bob Wilson", role: "staff", added_date: "2025-09-16T00:00:00Z" },
      { user_id: 4, user_name: "Sarah Johnson", role: "manager", added_date: "2025-09-17T00:00:00Z" }
    ],
    created_date: "2025-09-15T00:00:00Z",
    updated_date: "2025-09-22T00:00:00Z",
    task_count: 4,
    member_count: 3,
    tasks: [
      {
        task_id: "TSK-001",
        title: "Design homepage mockup",
        description: "Create wireframes and mockups for the new homepage design with responsive layout considerations",
        status: "in_progress",
        priority: "high",
        assignee: "Jane Smith",
        due_date: "2025-09-25T00:00:00Z",
        created_date: "2025-09-15T00:00:00Z"
      },
      {
        task_id: "TSK-002", 
        title: "Implement responsive navigation",
        description: "Build mobile-first navigation component with accessibility features and smooth animations",
        status: "todo",
        priority: "medium",
        assignee: "Bob Wilson",
        due_date: "2025-09-28T00:00:00Z",
        created_date: "2025-09-16T00:00:00Z"
      },
      {
        task_id: "TSK-003",
        title: "Content audit and migration",
        description: "Review existing content and migrate to new CMS structure",
        status: "todo",
        priority: "medium",
        assignee: "Sarah Johnson",
        due_date: "2025-09-30T00:00:00Z",
        created_date: "2025-09-17T00:00:00Z"
      },
      {
        task_id: "TSK-004",
        title: "Setup development environment",
        description: "Configure build pipeline and deployment workflow",
        status: "done",
        priority: "high",
        assignee: "John Doe",
        created_date: "2025-09-15T00:00:00Z"
      }
    ]
  },
  {
    project_id: "PRJ-D4E5F6",
    name: "Mobile App Development", 
    description: "Native mobile app for iOS and Android platforms with full feature parity to web application",
    status: "active",
    owner_id: 4,
    owner_name: "Alice Johnson",
    members: [
      { user_id: 5, user_name: "Charlie Brown", role: "staff", added_date: "2025-09-10T00:00:00Z" },
      { user_id: 6, user_name: "Diana Prince", role: "staff", added_date: "2025-09-11T00:00:00Z" }
    ],
    created_date: "2025-09-10T00:00:00Z",
    updated_date: "2025-09-21T00:00:00Z",
    task_count: 3,
    member_count: 2,
    tasks: [
      {
        task_id: "TSK-005",
        title: "Setup React Native project",
        description: "Initialize React Native project with required dependencies and folder structure",
        status: "done",
        priority: "high",
        assignee: "Charlie Brown",
        created_date: "2025-09-10T00:00:00Z"
      },
      {
        task_id: "TSK-006",
        title: "Design UI components library",
        description: "Create reusable UI components following design system guidelines",
        status: "in_progress",
        priority: "high",
        assignee: "Diana Prince",
        due_date: "2025-09-26T00:00:00Z",
        created_date: "2025-09-11T00:00:00Z"
      },
      {
        task_id: "TSK-007",
        title: "Implement authentication flow",
        description: "Build login, signup and password recovery screens with validation",
        status: "todo",
        priority: "urgent",
        assignee: "Charlie Brown",
        due_date: "2025-09-24T00:00:00Z",
        created_date: "2025-09-12T00:00:00Z"
      }
    ]
  },
  {
    project_id: "PRJ-G7H8I9",
    name: "API Integration Project",
    description: "Integrate third-party APIs and build internal microservices architecture",
    status: "on_hold",
    owner_id: 7,
    owner_name: "Michael Chen",
    members: [
      { user_id: 8, user_name: "Emma Wilson", role: "staff", added_date: "2025-09-05T00:00:00Z" }
    ],
    created_date: "2025-09-05T00:00:00Z",
    updated_date: "2025-09-20T00:00:00Z",
    task_count: 1,
    member_count: 1,
    tasks: [
      {
        task_id: "TSK-008",
        title: "Research third-party APIs",
        description: "Evaluate available APIs and create integration plan",
        status: "blocked",
        priority: "medium",
        assignee: "Emma Wilson",
        due_date: "2025-10-01T00:00:00Z",
        created_date: "2025-09-05T00:00:00Z"
      }
    ]
  },
  {
    project_id: "PRJ-LONG-TASKS",
    name: "E-commerce Platform Overhaul",
    description: "Complete redesign and rebuild of the e-commerce platform with modern architecture, improved performance, and enhanced user experience. This is a large-scale project with multiple phases and extensive task list.",
    status: "active",
    owner_id: 12,
    owner_name: "Jennifer Martinez",
    members: [
      { user_id: 13, user_name: "Alex Thompson", role: "staff", added_date: "2025-09-01T00:00:00Z" },
      { user_id: 14, user_name: "Maria Rodriguez", role: "staff", added_date: "2025-09-02T00:00:00Z" },
      { user_id: 15, user_name: "David Kim", role: "manager", added_date: "2025-09-01T00:00:00Z" },
      { user_id: 16, user_name: "Sarah Wilson", role: "staff", added_date: "2025-09-03T00:00:00Z" }
    ],
    created_date: "2025-09-01T00:00:00Z",
    updated_date: "2025-09-26T00:00:00Z",
    task_count: 8,
    member_count: 4,
    tasks: [
      {
        task_id: "TSK-LONG-001",
        title: "Requirements gathering and analysis",
        description: "Conduct comprehensive requirements analysis with stakeholders, document business rules, and create detailed functional specifications for the new platform.",
        status: "done",
        priority: "high",
        assignee: "Jennifer Martinez",
        due_date: "2025-09-10T00:00:00Z",
        created_date: "2025-09-01T00:00:00Z"
      },
      {
        task_id: "TSK-LONG-002",
        title: "Database schema design and migration planning",
        description: "Design optimized database schema for improved performance, plan data migration strategy from legacy system, and create backup procedures.",
        status: "done",
        priority: "urgent",
        assignee: "David Kim",
        due_date: "2025-09-15T00:00:00Z",
        created_date: "2025-09-02T00:00:00Z"
      },
      {
        task_id: "TSK-LONG-003",
        title: "UI/UX design system and wireframes",
        description: "Create comprehensive design system with components library, design responsive wireframes for all user journeys, and conduct usability testing sessions.",
        status: "in_progress",
        priority: "high",
        assignee: "Sarah Wilson",
        due_date: "2025-09-30T00:00:00Z",
        created_date: "2025-09-05T00:00:00Z"
      },
      {
        task_id: "TSK-LONG-004",
        title: "Backend API development and documentation",
        description: "Develop RESTful APIs for all business logic, implement authentication and authorization, create comprehensive API documentation with examples.",
        status: "in_progress",
        priority: "high",
        assignee: "Alex Thompson",
        due_date: "2025-10-15T00:00:00Z",
        created_date: "2025-09-08T00:00:00Z"
      },
      {
        task_id: "TSK-LONG-005",
        title: "Frontend React components and state management",
        description: "Build reusable React components following design system, implement state management with Redux Toolkit, and ensure responsive design across all devices.",
        status: "in_progress",
        priority: "medium",
        assignee: "Maria Rodriguez",
        due_date: "2025-10-20T00:00:00Z",
        created_date: "2025-09-12T00:00:00Z"
      },
      {
        task_id: "TSK-LONG-006",
        title: "Payment gateway integration and security audit",
        description: "Integrate multiple payment providers (Stripe, PayPal, Apple Pay), implement fraud detection, and conduct comprehensive security audit of payment flows.",
        status: "todo",
        priority: "urgent",
        assignee: "David Kim",
        due_date: "2025-10-25T00:00:00Z",
        created_date: "2025-09-15T00:00:00Z"
      },
      {
        task_id: "TSK-LONG-007",
        title: "Performance optimization and caching strategy",
        description: "Implement Redis caching, optimize database queries, set up CDN for static assets, and conduct load testing to ensure platform can handle peak traffic.",
        status: "todo",
        priority: "medium",
        assignee: "Alex Thompson",
        due_date: "2025-11-01T00:00:00Z",
        created_date: "2025-09-18T00:00:00Z"
      },
      {
        task_id: "TSK-LONG-008",
        title: "Testing, deployment, and monitoring setup",
        description: "Write comprehensive test suites (unit, integration, e2e), set up CI/CD pipelines, configure monitoring and alerting, and prepare production deployment strategy.",
        status: "todo",
        priority: "medium",
        assignee: "Sarah Wilson",
        due_date: "2025-11-10T00:00:00Z",
        created_date: "2025-09-20T00:00:00Z"
      }
    ]
  },
  {
    project_id: "PRJ-J1K2L3",
    name: "Database Migration",
    description: "Migrate from legacy database to modern cloud-based solution with improved performance",
    status: "completed",
    owner_id: 9,
    owner_name: "Robert Davis",
    members: [
      { user_id: 10, user_name: "Lisa Anderson", role: "staff", added_date: "2025-08-15T00:00:00Z" },
      { user_id: 11, user_name: "Tom Garcia", role: "manager", added_date: "2025-08-16T00:00:00Z" }
    ],
    created_date: "2025-08-15T00:00:00Z",
    updated_date: "2025-09-15T00:00:00Z",
    task_count: 2,
    member_count: 2,
    tasks: [
      {
        task_id: "TSK-009",
        title: "Data backup and validation",
        description: "Create complete backup of existing data with integrity checks",
        status: "done",
        priority: "urgent",
        assignee: "Lisa Anderson",
        created_date: "2025-08-15T00:00:00Z"
      },
      {
        task_id: "TSK-010",
        title: "Migration scripts development",
        description: "Write and test migration scripts for seamless data transfer",
        status: "done",
        priority: "high",
        assignee: "Tom Garcia",
        created_date: "2025-08-16T00:00:00Z"
      }
    ]
  },
  {
    project_id: "PERSONAL-1",
    name: "My Personal Tasks",
    description: "Personal project for individual task management and productivity tracking",
    status: "active",
    owner_id: 1,
    owner_name: "Current User",
    members: [],
    created_date: "2025-09-01T00:00:00Z",
    updated_date: "2025-09-23T00:00:00Z",
    task_count: 2,
    member_count: 0,
    tasks: [
      {
        task_id: "TSK-PERSONAL-001",
        title: "Review quarterly goals",
        description: "Assess progress on quarterly OKRs and plan adjustments",
        status: "todo",
        priority: "medium",
        due_date: "2025-09-30T00:00:00Z",
        created_date: "2025-09-20T00:00:00Z"
      },
      {
        task_id: "TSK-PERSONAL-002",
        title: "Complete training course",
        description: "Finish React advanced patterns course on learning platform",
        status: "in_progress",
        priority: "low",
        due_date: "2025-10-15T00:00:00Z",
        created_date: "2025-09-18T00:00:00Z"
      }
    ]
  }
];

// Helper function to get project by ID (useful for frontend development)
export const getProjectById = (projectId: string): Project | undefined => {
  return initialProjects.find(project => project.project_id === projectId);
};

// Helper function to get projects by status
export const getProjectsByStatus = (status: Project['status']): Project[] => {
  return initialProjects.filter(project => project.status === status);
};

// Helper function to get user's projects (mock)
export const getUserProjects = (userId: number): Project[] => {
  return initialProjects.filter(project => 
    project.owner_id === userId || 
    project.members.some(member => member.user_id === userId)
  );
};
