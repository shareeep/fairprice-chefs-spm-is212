/**
 * Get CSS classes for status display based on project status
 */
export const getStatusColor = (status: string): string => {
  switch (status) {
    case "active": 
      return "text-emerald-700 bg-emerald-50 border-emerald-200 ring-emerald-600/20";
    case "completed": 
      return "text-blue-700 bg-blue-50 border-blue-200 ring-blue-600/20";
    case "on_hold": 
      return "text-amber-700 bg-amber-50 border-amber-200 ring-amber-600/20";
    case "cancelled": 
      return "text-red-700 bg-red-50 border-red-200 ring-red-600/20";
    default: 
      return "text-slate-700 bg-slate-50 border-slate-200 ring-slate-600/20";
  }
};

/**
 * Format status string for display
 */
export const formatStatus = (status: string): string => {
  switch (status) {
    case "on_hold": 
      return "On Hold";
    case "active": 
      return "Active";
    case "completed": 
      return "Completed";
    case "cancelled": 
      return "Cancelled";
    default: 
      return status.charAt(0).toUpperCase() + status.slice(1);
  }
};

/**
 * Get CSS classes for task status display
 */
export const getTaskStatusColor = (status: string): string => {
  switch (status) {
    case "to_do": 
      return "text-slate-600 bg-slate-100";
    case "in_progress": 
      return "text-blue-600 bg-blue-100";
    case "done": 
      return "text-green-600 bg-green-100";
    case "blocked":
      return "text-red-600 bg-red-100";
    // Legacy support
    case "todo": 
      return "text-slate-600 bg-slate-100";
    default: 
      return "text-red-600 bg-red-100";
  }
};

/**
 * Format task status for display
 */
export const formatTaskStatus = (status: string): string => {
  switch (status) {
    case "in_progress": 
      return "In Progress";
    case "to_do": 
      return "To Do";
    case "done":
      return "Done";
    case "blocked":
      return "Blocked";
    // Legacy support
    case "todo": 
      return "To Do";
    default: 
      return status.charAt(0).toUpperCase() + status.slice(1);
  }
};

/**
 * Get CSS classes for task priority display
 * Priority scale: 1-10 where higher number = higher priority
 * 8-10: Red (High/Urgent)
 * 4-7: Orange (Medium)
 * 1-3: Green (Low)
 */
export const getTaskPriorityColor = (priority: string | number | undefined): string => {
  // Numeric priorities: 8-10 red (high), 4-7 orange (medium), 1-3 green (low)
  if (priority !== undefined && priority !== null) {
    const n = typeof priority === "number" ? priority : Number(priority);
    if (!Number.isNaN(n)) {
      if (n >= 8 && n <= 10) {
        return "text-red-700 bg-red-50 border-red-200";
      }
      if (n >= 4 && n <= 7) {
        return "text-amber-700 bg-amber-50 border-amber-200";
      }
      if (n >= 1 && n <= 3) {
        return "text-emerald-700 bg-emerald-50 border-emerald-200";
      }
    }
  }

  // String priorities (backward compatibility)
  switch ((priority as string) || "") {
    case "Urgent":
    case "urgent":
      return "text-red-600 border-red-200 bg-red-50";
    case "High":
    case "high":
      return "text-orange-600 border-orange-200 bg-orange-50";
    case "Medium":
    case "medium":
      return "text-amber-600 border-amber-200 bg-amber-50";
    case "Low":
    case "low":
      return "text-green-600 border-green-200 bg-green-50";
    default:
      return "text-slate-600 border-slate-200 bg-slate-50";
  }
};

/**
 * Normalize members to an array of user_id strings.
 * Accepts Project.members which may be ProjectMember[] or string[]
 */
export const getMemberIds = (members: unknown[] | undefined): string[] => {
  if (!Array.isArray(members)) return [];
  return members.map(m => {
    if (typeof m === 'string') return m;
    if (m && typeof m === 'object') {
      const obj = m as Record<string, unknown>;
      if (typeof obj.user_id === 'string') return obj.user_id;
      if (typeof obj.userId === 'string') return obj.userId;
      if (typeof obj.id === 'string') return obj.id;
    }
    return '';
  }).filter(Boolean) as string[];
};

/**
 * Compute member count for display: always include owner once.
 * members may be an array of strings or objects.
 */
export const getMemberCount = (members: unknown[] | undefined, ownerId?: string | number): number => {
  const ids = getMemberIds(members);
  if (ownerId === undefined || ownerId === null) return ids.length;
  const ownerIdStr = String(ownerId);
  const hasOwner = ids.includes(ownerIdStr);
  return hasOwner ? ids.length : ids.length + 1;
};

/**
 * Check if a given userId is a member (or owner) of the project
 */
export const isUserMember = (members: unknown[] | undefined, ownerId: string | number | undefined, userId: string | number | undefined): boolean => {
  if (userId === undefined || userId === null) return false;
  if (ownerId !== undefined && ownerId !== null && String(ownerId) === String(userId)) return true;
  const ids = getMemberIds(members);
  return ids.includes(String(userId));
};

/**
 * Get member count based on the project's members array.
 * This is the source of truth for "who is formally a member of the project".
 */
export const getTaskBasedMemberCount = (tasks: unknown[] | undefined): number => {
  // DEPRECATED: Use getMemberCountFromMembers instead.
  // This function is kept for backward compatibility but should not be used.
  if (!Array.isArray(tasks) || tasks.length === 0) return 0;
  
  const userIds = new Set<string>();
  
  tasks.forEach(task => {
    if (task && typeof task === 'object') {
      const t = task as Record<string, unknown>;
      
      // Add creator
      if (t.creatorId && typeof t.creatorId === 'string') {
        userIds.add(t.creatorId);
      }
      
      // Add owner
      if (t.ownerId && typeof t.ownerId === 'string') {
        userIds.add(t.ownerId);
      }
      
      // Add assigned users
      if (Array.isArray(t.assigned_users)) {
        t.assigned_users.forEach(userId => {
          if (typeof userId === 'string') {
            userIds.add(userId);
          }
        });
      }
    }
  });
  
  return userIds.size;
};

/**
 * Get member count based on the project's members array.
 * This is the authoritative member count for a project.
 */
export const getMemberCountFromMembers = (members: unknown[] | undefined): number => {
  const ids = getMemberIds(members);
  return ids.length;
};

/**
 * Check if a member has any tasks in the project.
 * Returns true if the member is a creator, owner, or assigned to any task.
 */
export const memberHasTasks = (memberId: string, tasks: unknown[] | undefined): boolean => {
  if (!Array.isArray(tasks) || tasks.length === 0) return false;

  return tasks.some(task => {
    if (!task || typeof task !== 'object') return false;
    const t = task as Record<string, unknown>;

    // Check if member is creator
    if (t.creatorId === memberId) return true;

    // Check if member is owner
    if (t.ownerId === memberId) return true;

    // Check if member is assigned
    if (Array.isArray(t.assigned_users) && t.assigned_users.includes(memberId)) {
      return true;
    }

    return false;
  });
};

/**
 * Check if current user can delete a member from the project.
 * Only creator/HR can delete members.
 */
export const canDeleteMember = (
  currentUserId: string | undefined,
  currentUserRole: string | undefined,
  projectOwnerId: string | undefined,
  targetMemberId: string | undefined
): boolean => {
  if (!currentUserId || !currentUserRole || !projectOwnerId || !targetMemberId) {
    return false;
  }

  // HR can always delete members
  if (currentUserRole.toLowerCase() === 'hr' || currentUserRole.toLowerCase() === 'admin') {
    return true;
  }

  // Only project owner/creator can delete members
  if (currentUserId === projectOwnerId) {
    return true;
  }

  return false;
};

/**
 * Get reason why a member cannot be deleted (for UI display).
 * Returns empty string if member can be deleted.
 */
export const getDeleteBlockReason = (
  canDelete: boolean,
  hasTasks: boolean,
  memberId: string | undefined,
  currentUserId: string | undefined
): string => {
  if (canDelete && !hasTasks) {
    return '';
  }

  if (hasTasks) {
    return 'Cannot delete member with active tasks in this project';
  }

  if (!canDelete) {
    if (memberId === currentUserId) {
      return 'Cannot remove yourself from the project';
    }
    return 'Only project creator or HR can remove members';
  }

  return '';
};
