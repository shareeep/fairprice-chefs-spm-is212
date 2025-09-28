import type { Project } from '@/types/project';

// Mock users aligned with real Supabase test accounts
export const mockUsers = {
  // Real Supabase user IDs from your test environment
  "0c797077-ce33-46c9-817a-6964fa2b67ea": { user_id: "0c797077-ce33-46c9-817a-6964fa2b67ea", user_name: "HR User", role: "HR" },
  "f161f154-ce66-455b-8fda-fee527af6b77": { user_id: "f161f154-ce66-455b-8fda-fee527af6b77", user_name: "Manager User", role: "Manager" }, 
  "e2eab292-7623-4ec1-9ad1-5e318b30ddfb": { user_id: "e2eab292-7623-4ec1-9ad1-5e318b30ddfb", user_name: "Staff User", role: "Staff" },
  // Additional mock users for complex scenarios
  "mock-manager-2": { user_id: "mock-manager-2", user_name: "Diana Manager", role: "Manager" },
  "mock-staff-2": { user_id: "mock-staff-2", user_name: "Eva Staff", role: "Staff" }
} as const;

export const initialProjects: Project[] = [
  // HR Personal Project - Only HR can see
  {
    project_id: "OWN-HR-001",
    name: "HR Strategic Planning",
    description: "Personal project for HR strategic planning and policy development",
    status: "active",
    owner_id: "0c797077-ce33-46c9-817a-6964fa2b67ea", // Real HR User ID
    owner_name: "HR User",
    type: "personal", // Personal project type
    members: [], // No members, only owner
    created_date: "2025-09-01T00:00:00Z",
    updated_date: "2025-09-25T00:00:00Z",
    deleted: false, // Not deleted
    deletion_date: undefined, // No deletion date
    permanent_deletion_date: undefined, // No permanent deletion date
    created_by: "0c797077-ce33-46c9-817a-6964fa2b67ea", // Created by HR User
    updated_by: "0c797077-ce33-46c9-817a-6964fa2b67ea", // Last updated by HR User
    tasks: [
      {
        task_id: "TSK-HR-001",
        title: "Review company policies",
        description: "Annual review of company policies and procedures",
        status: "in_progress",
        priority: "medium",
        assignee: "HR User",
        due_date: "2025-10-01T00:00:00Z",
        created_date: "2025-09-01T00:00:00Z"
      },
      {
        task_id: "TSK-HR-002",
        title: "Plan Q4 team building events",
        description: "Organize and plan team building activities for Q4",
        status: "todo",
        priority: "low",
        assignee: "HR User",
        due_date: "2025-10-15T00:00:00Z",
        created_date: "2025-09-05T00:00:00Z"
      }
    ]
  },

  // Manager Personal Project - Only Manager can see
  {
    project_id: "OWN-MGR-001",
    name: "Manager's Personal Development",
    description: "Personal project for skill development and career planning",
    status: "active",
    owner_id: "f161f154-ce66-455b-8fda-fee527af6b77", // Real Manager User ID
    owner_name: "Manager User",
    type: "personal", // Personal project type
    members: [], // No members, only owner
    created_date: "2025-09-01T00:00:00Z",
    updated_date: "2025-09-24T00:00:00Z",
    deleted: false,
    deletion_date: undefined,
    permanent_deletion_date: undefined,
    created_by: "f161f154-ce66-455b-8fda-fee527af6b77",
    updated_by: "f161f154-ce66-455b-8fda-fee527af6b77",
    tasks: [
      {
        task_id: "TSK-MGR-001",
        title: "Complete leadership training",
        description: "Finish online leadership certification course",
        status: "in_progress",
        priority: "high",
        assignee: "Manager User",
        due_date: "2025-09-30T00:00:00Z",
        created_date: "2025-09-01T00:00:00Z"
      },
      {
        task_id: "TSK-MGR-002",
        title: "Prepare quarterly review",
        description: "Prepare materials for quarterly team review meeting",
        status: "todo",
        priority: "medium",
        assignee: "Manager User",
        due_date: "2025-10-05T00:00:00Z",
        created_date: "2025-09-10T00:00:00Z"
      }
    ]
  },

  // Staff Personal Project - Only Staff can see
  {
    project_id: "OWN-STF-001",
    name: "Staff's Skill Building",
    description: "Personal project for technical skill development and learning",
    status: "active",
    owner_id: "e2eab292-7623-4ec1-9ad1-5e318b30ddfb", // Real Staff User ID
    owner_name: "Staff User",
    type: "personal", // Personal project type
    members: [], // No members, only owner
    created_date: "2025-09-01T00:00:00Z",
    updated_date: "2025-09-23T00:00:00Z",
    deleted: false,
    deletion_date: undefined,
    permanent_deletion_date: undefined,
    created_by: "e2eab292-7623-4ec1-9ad1-5e318b30ddfb",
    updated_by: "e2eab292-7623-4ec1-9ad1-5e318b30ddfb",
    tasks: [
      {
        task_id: "TSK-STF-001",
        title: "Learn React advanced patterns",
        description: "Study advanced React patterns and best practices",
        status: "in_progress",
        priority: "medium",
        assignee: "Staff User",
        due_date: "2025-10-01T00:00:00Z",
        created_date: "2025-09-01T00:00:00Z"
      },
      {
        task_id: "TSK-STF-002",
        title: "Practice TypeScript",
        description: "Work through TypeScript exercises and projects",
        status: "in_progress",
        priority: "medium",
        assignee: "Staff User",
        due_date: "2025-10-10T00:00:00Z",
        created_date: "2025-09-05T00:00:00Z"
      },
      {
        task_id: "TSK-STF-003",
        title: "Build personal portfolio",
        description: "Create and deploy personal portfolio website",
        status: "todo",
        priority: "low",
        assignee: "Staff User",
        due_date: "2025-10-20T00:00:00Z",
        created_date: "2025-09-10T00:00:00Z"
      }
    ]
  },

  // Manager Collaborative Project - Manager + Staff members can see
  {
    project_id: "PRJ-COLLAB-001",
    name: "Website Redesign Project",
    description: "Collaborative project to redesign company website with modern UI/UX",
    status: "active",
    owner_id: "f161f154-ce66-455b-8fda-fee527af6b77", // Manager User (owner)
    owner_name: "Manager User",
    type: "regular", // Regular project type
    members: [
      { user_id: "e2eab292-7623-4ec1-9ad1-5e318b30ddfb", user_name: "Staff User", role: "staff", added_date: "2025-09-15T00:00:00Z" },
      { user_id: "mock-staff-2", user_name: "Eva Staff", role: "staff", added_date: "2025-09-16T00:00:00Z" }
    ],
    created_date: "2025-09-15T00:00:00Z",
    updated_date: "2025-09-26T00:00:00Z",
    deleted: false,
    deletion_date: undefined,
    permanent_deletion_date: undefined,
    created_by: "f161f154-ce66-455b-8fda-fee527af6b77", // Created by Manager User
    updated_by: "f161f154-ce66-455b-8fda-fee527af6b77", // Last updated by Manager User
    tasks: [
      {
        task_id: "TSK-WEB-001",
        title: "Design homepage mockup",
        description: "Create wireframes and mockups for new homepage design",
        status: "in_progress",
        priority: "high",
        assignee: "Staff User", // Real Staff can see this project
        due_date: "2025-09-30T00:00:00Z",
        created_date: "2025-09-15T00:00:00Z"
      },
      {
        task_id: "TSK-WEB-002",
        title: "Implement responsive navigation",
        description: "Build mobile-first navigation component",
        status: "todo",
        priority: "medium",
        assignee: "Eva Staff", // Mock staff member
        due_date: "2025-10-05T00:00:00Z",
        created_date: "2025-09-16T00:00:00Z"
      },
      {
        task_id: "TSK-WEB-003",
        title: "Setup development environment",
        description: "Configure build pipeline and deployment workflow",
        status: "done",
        priority: "high",
        assignee: "Manager User", // Manager task
        created_date: "2025-09-15T00:00:00Z"
      },
      {
        task_id: "TSK-WEB-004",
        title: "Content strategy planning",
        description: "Plan content structure and migration strategy",
        status: "todo",
        priority: "medium",
        assignee: "Manager User",
        due_date: "2025-10-01T00:00:00Z",
        created_date: "2025-09-20T00:00:00Z"
      }
    ]
  },

  // Manager-Only Project - Only Manager Diana can see, Staff User CANNOT see this
  {
    project_id: "PRJ-MGR-ONLY-001",
    name: "Management Strategy Project",
    description: "Strategic planning project for management team - staff level cannot access",
    status: "active",
    owner_id: "mock-manager-2", // Diana Manager (different manager)
    owner_name: "Diana Manager",
    type: "regular", // Regular project type
    members: [
      { user_id: "f161f154-ce66-455b-8fda-fee527af6b77", user_name: "Manager User", role: "manager", added_date: "2025-09-10T00:00:00Z" } // Only other managers
    ],
    created_date: "2025-09-10T00:00:00Z",
    updated_date: "2025-09-25T00:00:00Z",
    deleted: false,
    deletion_date: undefined,
    permanent_deletion_date: undefined,
    created_by: "mock-manager-2", // Created by Diana Manager
    updated_by: "mock-manager-2", // Last updated by Diana Manager
    tasks: [
      {
        task_id: "TSK-MGMT-001",
        title: "Quarterly budget review",
        description: "Review and analyze quarterly budget performance",
        status: "in_progress",
        priority: "high",
        assignee: "Diana Manager",
        due_date: "2025-09-28T00:00:00Z",
        created_date: "2025-09-10T00:00:00Z"
      },
      {
        task_id: "TSK-MGMT-002",
        title: "Team restructuring plan",
        description: "Plan team restructuring for Q4",
        status: "todo",
        priority: "urgent",
        assignee: "Manager User",
        due_date: "2025-10-05T00:00:00Z",
        created_date: "2025-09-15T00:00:00Z"
      }
    ]
  },
  // HR-accessible completed project (for testing historical data access)
  {
    project_id: "PRJ-COMPLETED-001",
    name: "Database Migration (Completed)",
    description: "Successfully completed database migration project - accessible to HR for historical records",
    status: "completed",
    owner_id: "mock-manager-2", // Diana Manager 
    owner_name: "Diana Manager",
    type: "regular", // Regular project type
    members: [
      { user_id: "f161f154-ce66-455b-8fda-fee527af6b77", user_name: "Manager User", role: "manager", added_date: "2025-08-15T00:00:00Z" }
    ],
    created_date: "2025-08-15T00:00:00Z",
    updated_date: "2025-09-15T00:00:00Z",
    deleted: false,
    deletion_date: undefined,
    permanent_deletion_date: undefined,
    created_by: "mock-manager-2", // Created by Diana Manager
    updated_by: "mock-manager-2", // Last updated by Diana Manager
    tasks: [
      {
        task_id: "TSK-COMP-001",
        title: "Data migration completed",
        description: "Successfully migrated all data to new system",
        status: "done",
        priority: "high",
        assignee: "Diana Manager",
        created_date: "2025-08-15T00:00:00Z"
      },
      {
        task_id: "TSK-COMP-002",
        title: "System validation completed",
        description: "All systems validated and tested successfully",
        status: "done",
        priority: "high",
        assignee: "Manager User",
        created_date: "2025-08-20T00:00:00Z"
      }
    ]
  }
];

// RBAC Helper Functions for Mock Data Testing

// Get current mock user (for testing - normally from auth context)
export const getCurrentMockUser = (userId: string) => {
  return mockUsers[userId as keyof typeof mockUsers] || null;
};

// Frontend RBAC filtering - role-based + membership-based (ready for backend integration)
export const filterProjectsByRole = (projects: Project[], user: { id: string; role: string }): Project[] => {
  console.log('🔍 RBAC Filter Debug:', {
    userRole: user.role,
    userRoleType: typeof user.role,
    userId: user.id,
    totalProjects: projects.length,
    projectIds: projects.map(p => p.project_id)
  });

  // Handle undefined or null role
  if (!user.role) {
    console.log('❌ No user role provided - no access');
    return [];
  }

  switch (user.role) {
    case 'HR':
      // HR can see ALL projects (admin-level access)
      console.log('👑 HR user - showing all projects:', projects.length);
      return projects;
    
    case 'Manager':
    case 'Staff': {
      // For Manager/Staff: backend will return projects they're members of
      // Frontend adds additional filtering based on membership
      const filteredProjects = projects.filter(project => {
        const isOwner = project.owner_id === user.id;
        const isMember = project.members.some(member => member.user_id === user.id);
        const canAccess = isOwner || isMember;
        
        console.log(`📋 Project ${project.project_id}:`, {
          projectOwnerId: project.owner_id,
          userIdMatch: project.owner_id === user.id,
          memberIds: project.members.map(m => m.user_id),
          isMember: isMember,
          canAccess: canAccess
        });
        
        return canAccess;
      });
      
      console.log(`✅ ${user.role} can access ${filteredProjects.length}/${projects.length} projects`);
      return filteredProjects;
    }
    
    default:
      // No role or unknown role = no access
      console.log('❌ Unknown role:', user.role, '- no access');
      return [];
  }
};

// Frontend RBAC permission checks (pure role-based)
export const canCreateProject = (userRole: string): boolean => {
  // Only HR and Manager roles can create projects
  return ['HR', 'Manager'].includes(userRole);
};

export const canEditProject = (project: Project, userRole: string): boolean => {
  switch (userRole) {
    case 'HR':
      // HR can edit any project
      return true;
    case 'Manager':
      // Managers can edit most projects except staff personal projects
      return !project.project_id.startsWith('OWN-STF-');
    case 'Staff':
      // Staff can only edit their own personal projects
      return project.project_id.startsWith('OWN-STF-');
    default:
      return false;
  }
};

export const canDeleteProject = (project: Project, userRole: string, userId?: string): boolean => {
  // Personal projects (OWN-*) cannot be deleted by anyone
  if (project.project_id.startsWith('OWN-')) {
    return false;
  }
  
  // For non-personal projects, only the project owner can delete
  if (userId && project.owner_id === userId) {
    return true;
  }
  
  return false;
};

// Helper function to get computed member count
export const getMemberCount = (project: Project): number => {
  return project.members.length;
};

// Helper function to get computed task count
export const getTaskCount = (project: Project): number => {
  return project.tasks?.length || 0;
};

// Helper function to check if a project is a personal project (with validation)
export const isPersonalProject = (project: Project): boolean => {
  // Use both type field and ID prefix for validation (like backend)
  const typeIsPersonal = project.type === "personal";
  const idIsPersonal = project.project_id.startsWith('OWN-');
  
  // Both should align for data integrity
  if (typeIsPersonal !== idIsPersonal) {
    console.warn(`Project ${project.project_id}: type and ID prefix mismatch`, {
      type: project.type,
      id: project.project_id,
      typeIsPersonal,
      idIsPersonal
    });
  }
  
  return typeIsPersonal && idIsPersonal;
};

// Helper function to check if user is the project owner
export const isProjectOwner = (project: Project, userId?: string): boolean => {
  return userId ? project.owner_id === userId : false;
};

// Helper function to get project by ID (useful for frontend development)
export const getProjectById = (projectId: string): Project | undefined => {
  return initialProjects.find(project => project.project_id === projectId);
};

// Helper function to get projects by status
export const getProjectsByStatus = (status: Project['status']): Project[] => {
  return initialProjects.filter(project => project.status === status);
};

// Helper function to get user's projects with RBAC filtering (for testing)
export const getUserProjects = (userId: string, userRole: string): Project[] => {
  return filterProjectsByRole(initialProjects, { id: userId, role: userRole });
};

// Test scenarios for different user roles
export const getTestScenarios = () => {
  const hrId = "0c797077-ce33-46c9-817a-6964fa2b67ea";
  const managerId = "f161f154-ce66-455b-8fda-fee527af6b77";
  const staffId = "e2eab292-7623-4ec1-9ad1-5e318b30ddfb";
  
  const hrProjects = getUserProjects(hrId, 'HR');
  const managerProjects = getUserProjects(managerId, 'Manager');
  const staffProjects = getUserProjects(staffId, 'Staff');
  
  return {
    hrUser: {
      role: 'HR',
      id: hrId,
      expectedProjects: hrProjects.length, // Should see ALL projects (6)
      description: 'HR user should see all projects including personal projects of others',
      projects: hrProjects
    },
    managerUser: {
      role: 'Manager',
      id: managerId,
      expectedProjects: managerProjects.length, // Should see projects they own or are members of
      description: 'Manager should see own projects + collaborative projects they are members of',
      projects: managerProjects
    },
    staffUser: {
      role: 'Staff',
      id: staffId,
      expectedProjects: staffProjects.length, // Should see projects they are members of
      description: 'Staff should see own personal project + collaborative projects they are members of',
      projects: staffProjects
    }
  };
};
