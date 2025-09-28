import type { Project } from '@/types/project';
import { getMemberCount as computeMemberCount, isUserMember } from '@/utils/projectUtils';

// Mock users aligned with real Supabase test accounts
export const mockUsers = {
  // Real Supabase user IDs from your test environment
  "66e2ede5-08e9-4014-8f1e-736b56b4c5e1": { user_id: "66e2ede5-08e9-4014-8f1e-736b56b4c5e1", user_name: "HR User", role: "HR" },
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
    owner_id: "66e2ede5-08e9-4014-8f1e-736b56b4c5e1", // Real HR User ID
    owner_name: "HR User",
    type: "personal", // Personal project type
    members: [], // No members, only owner
    created_date: "2025-09-01T00:00:00Z",
    updated_date: "2025-09-25T00:00:00Z",
    deleted: false, // Not deleted
    deletion_date: undefined, // No deletion date
    permanent_deletion_date: undefined, // No permanent deletion date
    created_by: "66e2ede5-08e9-4014-8f1e-736b56b4c5e1", // Created by HR User
    updated_by: "66e2ede5-08e9-4014-8f1e-736b56b4c5e1", // Last updated by HR User
    tasks: [
      {
        _id: "65a123456789abcdef012345", // Mock MongoDB ObjectId
        taskId: "TSK-HR-001",
        title: "Review company policies",
        description: "Annual review of company policies and procedures",
        status: "in_progress",
        priority: "Medium", // Capitalized to match their schema
        creatorId: "66e2ede5-08e9-4014-8f1e-736b56b4c5e1", // HR User created this
        ownerId: "66e2ede5-08e9-4014-8f1e-736b56b4c5e1", // HR User owns this
        assigned_users: ["66e2ede5-08e9-4014-8f1e-736b56b4c5e1"], // Array of user IDs
        tags: "policy,review,annual", // Tags as comma-separated string
        project: "OWN-HR-001", // Project ID this task belongs to
        due_date: "01-10-2025", // DD-MM-YYYY format
        created_date: "2025-09-01T00:00:00Z", // ISO format for display
        datetime_created: "2025-09-01T00:00:00.000Z" // Backend creation timestamp
      },
      {
        _id: "65a123456789abcdef012346", // Mock MongoDB ObjectId
        taskId: "TSK-HR-002",
        title: "Plan Q4 team building events",
        description: "Organize and plan team building activities for Q4",
        status: "to_do", // Updated to match their schema
        priority: "Low", // Capitalized
        creatorId: "66e2ede5-08e9-4014-8f1e-736b56b4c5e1", // HR User
        ownerId: "66e2ede5-08e9-4014-8f1e-736b56b4c5e1", // HR User  
        assigned_users: ["66e2ede5-08e9-4014-8f1e-736b56b4c5e1"], // Array of user IDs
        tags: "teambuilding,planning,Q4", // Tags as string
        project: "OWN-HR-001", // Project ID
        due_date: "15-10-2025", // DD-MM-YYYY format
        created_date: "2025-09-05T00:00:00Z",
        datetime_created: "2025-09-05T00:00:00.000Z"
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
        _id: "65a123456789abcdef012347",
        taskId: "TSK-MGR-001",
        title: "Complete leadership training",
        description: "Finish online leadership certification course",
        status: "in_progress",
        priority: "High",
        creatorId: "f161f154-ce66-455b-8fda-fee527af6b77",
        ownerId: "f161f154-ce66-455b-8fda-fee527af6b77",
        assigned_users: ["f161f154-ce66-455b-8fda-fee527af6b77"],
        tags: "training,leadership,certification",
        project: "OWN-MGR-001",
        due_date: "30-09-2025",
        created_date: "2025-09-01T00:00:00Z",
        datetime_created: "2025-09-01T00:00:00.000Z"
      },
      {
        _id: "65a123456789abcdef012348",
        taskId: "TSK-MGR-002",
        title: "Prepare quarterly review",
        description: "Prepare materials for quarterly team review meeting",
        status: "to_do",
        priority: "Medium",
        creatorId: "f161f154-ce66-455b-8fda-fee527af6b77",
        ownerId: "f161f154-ce66-455b-8fda-fee527af6b77", 
        assigned_users: ["f161f154-ce66-455b-8fda-fee527af6b77"],
        tags: "quarterly,review,meeting",
        project: "OWN-MGR-001",
        due_date: "05-10-2025",
        created_date: "2025-09-10T00:00:00Z",
        datetime_created: "2025-09-10T00:00:00.000Z"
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
        _id: "65a123456789abcdef012349",
        taskId: "TSK-STF-001", 
        title: "Learn React advanced patterns",
        description: "Study advanced React patterns and best practices",
        status: "in_progress",
        priority: "Medium",
        creatorId: "e2eab292-7623-4ec1-9ad1-5e318b30ddfb",
        ownerId: "e2eab292-7623-4ec1-9ad1-5e318b30ddfb",
        assigned_users: ["e2eab292-7623-4ec1-9ad1-5e318b30ddfb"],
        tags: "react,learning,patterns",
        project: "OWN-STF-001",
        due_date: "01-10-2025",
        created_date: "2025-09-01T00:00:00Z",
        datetime_created: "2025-09-01T00:00:00.000Z"
      },
      {
        _id: "65a123456789abcdef01234A",
        taskId: "TSK-STF-002",
        title: "Practice TypeScript",
        description: "Work through TypeScript exercises and projects",
        status: "in_progress",
        priority: "Medium",
        creatorId: "e2eab292-7623-4ec1-9ad1-5e318b30ddfb",
        ownerId: "e2eab292-7623-4ec1-9ad1-5e318b30ddfb",
        assigned_users: ["e2eab292-7623-4ec1-9ad1-5e318b30ddfb"],
        tags: "typescript,practice,exercises",
        project: "OWN-STF-001",
        due_date: "10-10-2025",
        created_date: "2025-09-05T00:00:00Z",
        datetime_created: "2025-09-05T00:00:00.000Z"
      },
      {
        _id: "65a123456789abcdef01234B",
        taskId: "TSK-STF-003",
        title: "Build personal portfolio",
        description: "Create and deploy personal portfolio website",
        status: "to_do",
        priority: "Low",
        creatorId: "e2eab292-7623-4ec1-9ad1-5e318b30ddfb",
        ownerId: "e2eab292-7623-4ec1-9ad1-5e318b30ddfb",
        assigned_users: ["e2eab292-7623-4ec1-9ad1-5e318b30ddfb"],
        tags: "portfolio,website,deployment",
        project: "OWN-STF-001",
        due_date: "20-10-2025",
        created_date: "2025-09-10T00:00:00Z",
        datetime_created: "2025-09-10T00:00:00.000Z"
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
        _id: "65a123456789abcdef01234F",
        taskId: "TSK-WEB-001",
        title: "Design homepage mockup",
        description: "Create wireframes and mockups for new homepage design",
        status: "in_progress",
        priority: "High",
        creatorId: "f161f154-ce66-455b-8fda-fee527af6b77",
        ownerId: "f161f154-ce66-455b-8fda-fee527af6b77",
        assigned_users: ["e2eab292-7623-4ec1-9ad1-5e318b30ddfb"],
        tags: "design,homepage,wireframes",
        project: "PRJ-WEB-001",
        due_date: "30-09-2025",
        created_date: "2025-09-15T00:00:00Z",
        datetime_created: "2025-09-15T00:00:00.000Z"
      },
      {
        _id: "65a123456789abcdef012350",
        taskId: "TSK-WEB-002",
        title: "Implement responsive navigation",
        description: "Build mobile-first navigation component",
        status: "to_do",
        priority: "Medium",
        creatorId: "f161f154-ce66-455b-8fda-fee527af6b77",
        ownerId: "f161f154-ce66-455b-8fda-fee527af6b77",
        assigned_users: ["mock-staff-2"],
        tags: "navigation,responsive,mobile",
        project: "PRJ-WEB-001",
        due_date: "05-10-2025",
        created_date: "2025-09-16T00:00:00Z",
        datetime_created: "2025-09-16T00:00:00.000Z"
      },
      {
        _id: "65a123456789abcdef012351",
        taskId: "TSK-WEB-003",
        title: "Setup development environment",
        description: "Configure build pipeline and deployment workflow",
        status: "done",
        priority: "High",
        creatorId: "f161f154-ce66-455b-8fda-fee527af6b77",
        ownerId: "f161f154-ce66-455b-8fda-fee527af6b77",
        assigned_users: ["f161f154-ce66-455b-8fda-fee527af6b77"],
        tags: "setup,pipeline,deployment",
        project: "PRJ-WEB-001",
        created_date: "2025-09-15T00:00:00Z",
        datetime_created: "2025-09-15T00:00:00.000Z"
      },
      {
        _id: "65a123456789abcdef012352",
        taskId: "TSK-WEB-004",
        title: "Content strategy planning",
        description: "Plan content structure and migration strategy",
        status: "to_do",
        priority: "Medium",
        creatorId: "f161f154-ce66-455b-8fda-fee527af6b77",
        ownerId: "f161f154-ce66-455b-8fda-fee527af6b77",
        assigned_users: ["f161f154-ce66-455b-8fda-fee527af6b77"],
        tags: "content,strategy,planning",
        project: "PRJ-WEB-001",
        due_date: "01-10-2025",
        created_date: "2025-09-20T00:00:00Z",
        datetime_created: "2025-09-20T00:00:00.000Z"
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
        _id: "65a123456789abcdef012353",
        taskId: "TSK-MGMT-001",
        title: "Quarterly budget review",
        description: "Review and analyze quarterly budget performance",
        status: "in_progress",
        priority: "High",
        creatorId: "mock-manager-2",
        ownerId: "mock-manager-2",
        assigned_users: ["mock-manager-2"],
        tags: "budget,review,quarterly",
        project: "PRJ-MGR-ONLY-001",
        due_date: "28-09-2025",
        created_date: "2025-09-10T00:00:00Z",
        datetime_created: "2025-09-10T00:00:00.000Z"
      },
      {
        _id: "65a123456789abcdef012354",
        taskId: "TSK-MGMT-002",
        title: "Team restructuring plan",
        description: "Plan team restructuring for Q4",
        status: "to_do",
        priority: "Urgent",
        creatorId: "mock-manager-2",
        ownerId: "mock-manager-2",
        assigned_users: ["f161f154-ce66-455b-8fda-fee527af6b77"],
        tags: "restructuring,planning,team",
        project: "PRJ-MGR-ONLY-001",
        due_date: "05-10-2025",
        created_date: "2025-09-15T00:00:00Z",
        datetime_created: "2025-09-15T00:00:00.000Z"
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
        _id: "65a123456789abcdef012355",
        taskId: "TSK-COMP-001",
        title: "Data migration completed",
        description: "Successfully migrated all data to new system",
        status: "done",
        priority: "High",
        creatorId: "mock-manager-2",
        ownerId: "mock-manager-2",
        assigned_users: ["mock-manager-2"],
        tags: "migration,data,completed",
        project: "PRJ-COMPLETED-001",
        created_date: "2025-08-15T00:00:00Z",
        datetime_created: "2025-08-15T00:00:00.000Z"
      },
      {
        _id: "65a123456789abcdef012356",
        taskId: "TSK-COMP-002",
        title: "System validation completed",
        description: "All systems validated and tested successfully",
        status: "done",
        priority: "High",
        creatorId: "mock-manager-2",
        ownerId: "mock-manager-2",
        assigned_users: ["f161f154-ce66-455b-8fda-fee527af6b77"],
        tags: "validation,testing,completed",
        project: "PRJ-COMPLETED-001",
        created_date: "2025-08-20T00:00:00Z",
        datetime_created: "2025-08-20T00:00:00.000Z"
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
        const isMember = isUserMember(project.members as unknown[] | undefined, project.owner_id, user.id);
        const canAccess = isOwner || isMember;

        console.log(`📋 Project ${project.project_id}:`, {
          projectOwnerId: project.owner_id,
          userIdMatch: project.owner_id === user.id,
          memberIds: (project.members || []).map((m: unknown) => {
            if (typeof m === 'string') return m;
            const obj = m as Record<string, unknown>;
            return typeof obj.user_id === 'string' ? obj.user_id : '';
          }).filter(Boolean),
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

// Helper function to get computed member count (uses centralized utility)
export const getMemberCount = (project: Project): number => {
  return computeMemberCount(project.members as unknown[] | undefined, project.owner_id as string | number);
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
  const hrId = "66e2ede5-08e9-4014-8f1e-736b56b4c5e1";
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
