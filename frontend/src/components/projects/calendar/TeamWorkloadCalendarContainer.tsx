import React, { useEffect, useState } from 'react';
import { TeamWorkloadCalendar, type WorkloadData } from './TeamWorkloadCalendar';
import { supabase } from '@/lib/supabase';
import { getServiceUrl } from '@/services/apiRoutes';
import { useUserService } from '@/hooks/useUserService';

interface TeamWorkloadCalendarContainerProps {
  projectId: string;
}

// Predefined color palette for team members
const COLOR_PALETTE = [
  '#EF4444', // Red
  '#10B981', // Green
  '#3B82F6', // Blue
  '#F59E0B', // Amber
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#14B8A6', // Teal
  '#F97316', // Orange
  '#6366F1', // Indigo
  '#06B6D4', // Cyan
];

export const TeamWorkloadCalendarContainer: React.FC<TeamWorkloadCalendarContainerProps> = ({
  projectId,
}) => {
  const [workloadData, setWorkloadData] = useState<WorkloadData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { getUsersByIds } = useUserService();

  useEffect(() => {
    const fetchWorkloadData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const token = session?.access_token;

        if (!token) {
          throw new Error('Authentication required. Please log in.');
        }

        const baseUrl = getServiceUrl('projects');
        const response = await fetch(
          `${baseUrl}/api/projects/${projectId}/calendar-workload`,
          {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!response.ok) {
          throw new Error(`Failed to fetch workload data: ${response.status}`);
        }

        const json = await response.json();
        
        if (json.success && json.data) {
          // Extract unique user IDs from team members and task counts
          const userIds = Array.from(new Set([
            ...json.data.team_members.map((m: { user_id: string }) => String(m.user_id)),
            ...json.data.task_counts.map((t: { user_id: string }) => String(t.user_id))
          ]));

          // Fetch actual usernames from user service
          const usersMap = await getUsersByIds(userIds);

          // Assign colors to team members and use fetched usernames
          const teamMembersWithColors = json.data.team_members.map(
            (member: { user_id: string; user_name?: string }, index: number) => {
              const userId = String(member.user_id);
              const userProfile = usersMap.get(userId);
              return {
                userId,
                userName: userProfile?.username || member.user_name || userId,
                color: COLOR_PALETTE[index % COLOR_PALETTE.length],
              };
            }
          );

          // Create a color map for quick lookup
          const colorMap = new Map(
            teamMembersWithColors.map((member: { userId: string; color: string }) => [
              member.userId,
              member.color,
            ])
          );

          // Add colors to task counts and use fetched usernames
          const taskCountsWithColors = json.data.task_counts.map(
            (taskCount: {
              user_id: string;
              user_name?: string;
              count: number;
              date: string;
            }) => {
              const userId = String(taskCount.user_id);
              const userProfile = usersMap.get(userId);
              return {
                userId,
                userName: userProfile?.username || taskCount.user_name || userId,
                count: taskCount.count,
                color: colorMap.get(userId) || COLOR_PALETTE[0],
                date: taskCount.date,
              };
            }
          );

          setWorkloadData({
            teamMembers: teamMembersWithColors,
            taskCounts: taskCountsWithColors,
          });
        } else {
          throw new Error(json.message || 'Failed to fetch workload data');
        }
      } catch (err) {
        console.error('Error fetching workload data:', err);
        setError(
          err instanceof Error ? err.message : 'Failed to load workload data'
        );
      } finally {
        setIsLoading(false);
      }
    };

    fetchWorkloadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]); // Only depend on projectId to prevent infinite loops

  if (isLoading) {
    return (
      <div className="w-full min-h-[800px] bg-white rounded-lg border border-slate-200 p-6">
        {/* Calendar skeleton matching the actual structure */}
        <div className="animate-pulse space-y-6">
          {/* Team Members section */}
          <div className="pb-4 border-b border-slate-200">
            <div className="h-6 w-32 bg-slate-200 rounded mb-3"></div>
            <div className="flex gap-4 flex-wrap">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-slate-300"></div>
                  <div className="h-4 w-24 bg-slate-200 rounded"></div>
                </div>
              ))}
            </div>
          </div>
          
          {/* Calendar header */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex gap-3">
              <div className="h-10 w-32 bg-slate-200 rounded"></div>
              <div className="h-10 w-24 bg-slate-200 rounded"></div>
            </div>
            <div className="flex gap-2">
              <div className="h-10 w-10 bg-slate-200 rounded"></div>
              <div className="h-10 w-10 bg-slate-200 rounded"></div>
            </div>
          </div>
          
          {/* Day headers */}
          <div className="grid grid-cols-7 gap-px bg-slate-200 border border-slate-200">
            {[...Array(7)].map((_, i) => (
              <div key={i} className="h-10 bg-slate-100"></div>
            ))}
          </div>
          
          {/* Calendar grid - 5 weeks */}
          <div className="grid grid-cols-7 gap-px bg-slate-200 border border-slate-200">
            {[...Array(35)].map((_, i) => (
              <div key={i} className="h-28 bg-white p-2">
                <div className="h-4 w-6 bg-slate-100 rounded mb-2"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-700 text-sm">{error}</p>
      </div>
    );
  }

  if (!workloadData) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-8 text-center">
        <p className="text-slate-600">No workload data available</p>
      </div>
    );
  }

  return <TeamWorkloadCalendar workloadData={workloadData} />;
};
