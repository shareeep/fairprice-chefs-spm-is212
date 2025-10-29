import React, { useMemo } from 'react';
import {
  CalendarDate,
  CalendarDatePagination,
  CalendarDatePicker,
  CalendarHeader,
  CalendarMonthPicker,
  CalendarProvider,
  CalendarYearPicker,
  useCalendarMonth,
  useCalendarYear,
} from '@/components/ui/shadcn-io/calendar';
import { getDaysInMonth, getDay } from 'date-fns';

export interface TeamMember {
  userId: string;
  userName: string;
  color: string;
}

export interface TaskCount {
  userId: string;
  userName: string;
  count: number;
  color: string;
  date: string;
}

export interface WorkloadData {
  teamMembers: TeamMember[];
  taskCounts: TaskCount[];
}

interface TeamWorkloadCalendarProps {
  workloadData: WorkloadData;
}

// Custom calendar body component for displaying user task counts
const WorkloadCalendarBody: React.FC<{ workloadData: WorkloadData }> = ({
  workloadData,
}) => {
  const [month] = useCalendarMonth();
  const [year] = useCalendarYear();

  const currentMonthDate = useMemo(
    () => new Date(year, month, 1),
    [year, month]
  );
  const daysInMonth = useMemo(
    () => getDaysInMonth(currentMonthDate),
    [currentMonthDate]
  );
  const firstDay = useMemo(() => getDay(currentMonthDate), [currentMonthDate]);

  // Group task counts by date
  const taskCountsByDate = useMemo(() => {
    const result: { [date: string]: TaskCount[] } = {};
    workloadData.taskCounts.forEach((taskCount) => {
      if (!result[taskCount.date]) {
        result[taskCount.date] = [];
      }
      result[taskCount.date].push(taskCount);
    });
    return result;
  }, [workloadData.taskCounts]);

  // Calculate previous month data
  const prevMonthData = useMemo(() => {
    const prevMonth = month === 0 ? 11 : month - 1;
    const prevMonthYear = month === 0 ? year - 1 : year;
    const prevMonthDays = getDaysInMonth(
      new Date(prevMonthYear, prevMonth, 1)
    );
    const prevMonthDaysArray = Array.from(
      { length: prevMonthDays },
      (_, i) => i + 1
    );
    return { prevMonthDays, prevMonthDaysArray };
  }, [month, year]);

  // Calculate next month data
  const nextMonthData = useMemo(() => {
    const nextMonthDays = getDaysInMonth(
      new Date(month === 11 ? year + 1 : year, month === 11 ? 0 : month + 1, 1)
    );
    const nextMonthDaysArray = Array.from(
      { length: nextMonthDays },
      (_, i) => i + 1
    );
    return { nextMonthDaysArray };
  }, [month, year]);

  const days: React.ReactNode[] = [];

  // Previous month days
  for (let i = 0; i < firstDay; i++) {
    const day =
      prevMonthData.prevMonthDaysArray[
        prevMonthData.prevMonthDays - firstDay + i
      ];
    if (day) {
      days.push(
        <div
          key={`prev-${i}`}
          className="relative h-full w-full bg-secondary p-1 text-muted-foreground text-xs"
        >
          {day}
        </div>
      );
    }
  }

  // Current month days
  for (let day = 1; day <= daysInMonth; day++) {
    const dateString = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const tasksForDay = taskCountsByDate[dateString] || [];

    days.push(
      <div
        key={day}
        className="relative flex h-full w-full flex-col gap-1 p-2 text-muted-foreground text-xs"
      >
        <div className="font-medium mb-1">{day}</div>
        <div className="space-y-1">
          {tasksForDay.map((taskCount) => (
            <div
              key={taskCount.userId}
              className="flex items-center gap-1.5 text-[11px]"
            >
              <div
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: taskCount.color }}
              />
              <span className="truncate font-medium" style={{ color: taskCount.color }}>
                {taskCount.userName}
              </span>
              <span className="ml-auto font-semibold" style={{ color: taskCount.color }}>
                {taskCount.count}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Next month days
  const remainingDays = 7 - ((firstDay + daysInMonth) % 7);
  if (remainingDays < 7) {
    for (let i = 0; i < remainingDays; i++) {
      const day = nextMonthData.nextMonthDaysArray[i];
      if (day) {
        days.push(
          <div
            key={`next-${i}`}
            className="relative h-full w-full bg-secondary p-1 text-muted-foreground text-xs"
          >
            {day}
          </div>
        );
      }
    }
  }

  return (
    <div className="grid flex-grow grid-cols-7">
      {days.map((day, index) => (
        <div
          className={`relative min-h-[100px] overflow-hidden border-t border-r ${
            index % 7 === 6 ? 'border-r-0' : ''
          }`}
          key={index}
        >
          {day}
        </div>
      ))}
    </div>
  );
};

export const TeamWorkloadCalendar: React.FC<TeamWorkloadCalendarProps> = ({
  workloadData,
}) => {
  const currentYear = new Date().getFullYear();
  const earliestYear = currentYear - 1;
  const latestYear = currentYear + 1;

  return (
    <div className="w-full">
      {/* Team Members Legend */}
      <div className="mb-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
        <h3 className="text-sm font-semibold text-slate-700 mb-2">
          Team Members
        </h3>
        <div className="flex flex-wrap gap-3">
          {workloadData.teamMembers.map((member) => (
            <div key={member.userId} className="flex items-center gap-2">
              <div
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: member.color }}
              />
              <span className="text-sm text-slate-600">{member.userName}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Calendar */}
      <CalendarProvider className="border border-slate-200 rounded-lg bg-white">
        <CalendarDate>
          <CalendarDatePicker className="flex-wrap gap-2">
            <CalendarMonthPicker className="w-32 sm:w-40" />
            <CalendarYearPicker className="w-24 sm:w-40" end={latestYear} start={earliestYear} />
          </CalendarDatePicker>
          <CalendarDatePagination className="flex-shrink-0" />
        </CalendarDate>
        <CalendarHeader />
        <WorkloadCalendarBody workloadData={workloadData} />
      </CalendarProvider>

      {/* Helper text */}
      <div className="mt-3 px-1">
        <p className="text-sm text-slate-600">
          *This calendar displays the number of tasks each team member has due on a specific date. 
          Tasks are counted for users who are the creator, owner, or assigned to the task.
        </p>
      </div>
    </div>
  );
};
