import React from 'react';
import { useUserNames } from '@/hooks/useUserService';

interface UserNameProps {
  userId: string;
  className?: string;
  fallback?: string;
}

/**
 * Component for displaying a single user's name by fetching it from the user service.
 * Uses the useUserNames hook to fetch and cache user data.
 * 
 * @param userId - The user ID to fetch the name for
 * @param className - Optional CSS classes to apply to the span
 * @param fallback - Optional fallback text if the username cannot be loaded (defaults to userId)
 */
export const UserName: React.FC<UserNameProps> = ({ 
  userId, 
  className = "", 
  fallback 
}) => {
  const { userNames, loading } = useUserNames([userId]);

  if (loading) {
    return (
      <span className={`text-slate-400 ${className}`}>Loading...</span>
    );
  }

  const userName = userNames.get(userId) || fallback || userId;

  return (
    <span className={className}>{userName}</span>
  );
};
