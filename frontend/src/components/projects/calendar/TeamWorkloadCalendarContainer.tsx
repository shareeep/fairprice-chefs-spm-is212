import React, { useEffect, useState } from 'react';
import { TeamWorkloadCalendar, type WorkloadData } from './TeamWorkloadCalendar';
import { supabase } from '@/lib/supabase';
import { getServiceUrl } from '@/services/apiRoutes';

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
          // Assign colors to team members
          const teamMembersWithColors = json.data.team_members.map(
            (member: { user_id: number; user_name: string }, index: number) => ({
              userId: member.user_id,
              userName: member.user_name,
              color: COLOR_PALETTE[index % COLOR_PALETTE.length],
            })
          );

          // Create a color map for quick lookup
          const colorMap = new Map(
            teamMembersWithColors.map((member: { userId: number; color: string }) => [
              member.userId,
              member.color,
            ])
          );

          // Add colors to task counts
          const taskCountsWithColors = json.data.task_counts.map(
            (taskCount: {
              user_id: number;
              user_name: string;
              count: number;
              date: string;
            }) => ({
              userId: taskCount.user_id,
              userName: taskCount.user_name,
              count: taskCount.count,
              color: colorMap.get(taskCount.user_id) || COLOR_PALETTE[0],
              date: taskCount.date,
            })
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
  }, [projectId]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-slate-600">Loading workload data...</div>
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
