import React from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';

interface ProjectDetailSkeletonProps {
  className?: string;
}

export const ProjectDetailSkeleton: React.FC<ProjectDetailSkeletonProps> = ({ className = '' }) => {
  return (
    <ScrollArea className={`w-full h-full bg-slate-50 ${className}`}>
      {/* Project Header Skeleton - Scrolls with content */}
      <div className="bg-white p-4 md:p-6 border-b border-slate-200 animate-pulse">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between mb-4 gap-4">
          <div className="flex-1">
            {/* Title skeleton */}
            <div className="h-6 md:h-8 bg-slate-200 rounded-md w-3/4 mb-3"></div>
            
            {/* Description skeleton */}
            <div className="space-y-2 mb-4">
              <div className="h-3 md:h-4 bg-slate-200 rounded w-full"></div>
              <div className="h-3 md:h-4 bg-slate-200 rounded w-5/6"></div>
            </div>
            
            {/* Status and metadata skeleton */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
              <div className="h-6 bg-slate-200 rounded-full w-20"></div>
              <div className="flex flex-col sm:flex-row gap-1 sm:gap-4">
                <div className="h-3 md:h-4 bg-slate-200 rounded w-24"></div>
                <div className="h-3 md:h-4 bg-slate-200 rounded w-20"></div>
              </div>
            </div>
          </div>
          
          {/* Edit button skeleton */}
          <div className="h-10 bg-slate-200 rounded w-20 md:w-28"></div>
        </div>

        {/* Project Stats Skeleton */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-slate-100 p-3 md:p-4 rounded-lg border min-w-0">
              <div className="h-5 md:h-6 bg-slate-200 rounded w-8 mb-2"></div>
              <div className="h-3 md:h-4 bg-slate-200 rounded w-12 truncate"></div>
            </div>
          ))}
        </div>
      </div>

      {/* Tasks content skeleton - scrolls naturally with project details */}
      <div className="p-4 md:p-6 animate-pulse">
        {/* Tasks Section Skeleton */}
        <div className="mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            {/* View toggles skeleton (Card View / Timeline View) */}
            <div className="h-10 bg-slate-200 rounded-md w-64"></div>
            {/* Add Task button skeleton */}
            <div className="h-10 bg-slate-200 rounded-md w-24"></div>
          </div>

          {/* Task cards skeleton */}
          <div className="space-y-3 pb-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="bg-white p-4 rounded-lg border">
                <div className="flex flex-col">
                  <div className="flex-1">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 mb-3">
                      <div className="h-5 bg-slate-200 rounded w-48 flex-1"></div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="h-5 bg-slate-200 rounded-full w-16"></div>
                        <div className="h-5 bg-slate-200 rounded w-14"></div>
                      </div>
                    </div>
                    <div className="h-4 bg-slate-200 rounded w-5/6 mb-3"></div>
                    <div className="flex flex-col sm:flex-row gap-1 sm:gap-4">
                      <div className="h-3 bg-slate-200 rounded w-24 truncate"></div>
                      <div className="h-3 bg-slate-200 rounded w-20"></div>
                      <div className="h-3 bg-slate-200 rounded w-28"></div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ScrollArea>
  );
};

// Sidebar skeleton for loading state
interface ProjectSidebarSkeletonProps {
  count?: number;
}

export const ProjectSidebarSkeleton: React.FC<ProjectSidebarSkeletonProps> = ({ count = 5 }) => {
  // Generate array based on count
  const items = Array.from({ length: count }, (_, i) => i + 1);
  
  return (
    <div className="w-full md:w-80 bg-white border-r border-slate-200 flex flex-col animate-pulse h-[70vh] md:h-full">
      <div className="p-4 border-b border-slate-200">
        <div className="flex items-center justify-between mb-2">
          <div className="h-5 md:h-6 bg-slate-200 rounded w-24"></div>
          <div className="h-7 md:h-8 bg-slate-200 rounded w-14 md:w-16"></div>
        </div>
        <div className="h-3 md:h-4 bg-slate-200 rounded w-32 md:w-40"></div>
      </div>
      
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-3 space-y-2">
          {items.map((i) => (
            <div key={i} className="p-3 md:p-4 rounded-lg border bg-slate-50 hover:bg-slate-100 transition-colors">
              <div className="h-4 md:h-5 bg-slate-200 rounded w-3/4 mb-3 truncate"></div>
              <div className="h-3 md:h-4 bg-slate-200 rounded-full w-16 mb-3"></div>
              <div className="space-y-2 mb-3">
                <div className="h-3 bg-slate-200 rounded w-full"></div>
                <div className="h-3 bg-slate-200 rounded w-4/5"></div>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <div className="h-3 bg-slate-200 rounded w-10 md:w-12 truncate"></div>
                <div className="h-3 bg-slate-200 rounded w-14 md:w-16"></div>
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
};

// Blur overlay version for when switching projects (optional)
export const ProjectDetailBlur: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="relative">
      <div className="filter blur-sm opacity-60 pointer-events-none">
        {children}
      </div>
      <div className="absolute inset-0 flex items-center justify-center bg-white/20">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent mx-auto mb-2"></div>
          <p className="text-sm text-slate-600">Loading project...</p>
        </div>
      </div>
    </div>
  );
};