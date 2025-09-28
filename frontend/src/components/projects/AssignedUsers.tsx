import React from 'react';
import { useUserNames } from '@/hooks/useUserService';

interface AssignedUsersProps {
  userIds: string[];
  className?: string;
}

export const AssignedUsers: React.FC<AssignedUsersProps> = ({ userIds, className = "" }) => {
  const { userNames, loading } = useUserNames(userIds);

  if (!userIds || userIds.length === 0) {
    return null;
  }

  if (loading) {
    return (
      <span className={`truncate ${className}`}>
        Assigned to: <span className="font-medium text-slate-400">Loading...</span>
      </span>
    );
  }

  const getDisplayText = () => {
    if (userIds.length === 1) {
      const userId = userIds[0];
      const userName = userNames.get(userId) || userId;
      return userName;
    } else if (userIds.length <= 3) {
      // Show all names if 3 or fewer users
      const names = userIds.map(id => userNames.get(id) || id).join(', ');
      return names;
    } else {
      // Show first few names and count for many users
      const firstTwoNames = userIds.slice(0, 2).map(id => userNames.get(id) || id).join(', ');
      return `${firstTwoNames} + ${userIds.length - 2} more`;
    }
  };

  return (
    <span className={`truncate ${className}`}>
      Assigned to: <span className="font-medium">{getDisplayText()}</span>
    </span>
  );
};