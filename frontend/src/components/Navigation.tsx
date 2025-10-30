import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import {
  FolderOpen,
  Kanban,
  Bell,
  Menu,
  User,
  Settings,
  ChevronDown,
  ChartGantt,
  LogOut,
  FileText,
  Clock,
  Users,
  BarChart3,
  PieChart
} from "lucide-react";

const Navigation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, loading } = useAuth();
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  // Close profile menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  const navigationItems = [
    {
      name: "Projects",
      path: "/projects",
      icon: FolderOpen,
      description: "Manage and view projects"
    },
    {
      name: "Task Board",
      path: "/board",
      icon: Kanban,
      description: "Kanban-style task management"
    },
    {
      name: "Timesheet",
      path: "/timesheet",
      icon: Clock,
      description: "Log project hours"
    },
    {
      name: "Reports",
      path: "/reports",
      icon: FileText,
      description: "Task performance reports",
      roles: ["Manager", "HR"]
    },
    {
      name: "Hours Reports",
      path: "/hours-reports",
      icon: PieChart,
      description: "Project and department hours",
      roles: ["Manager", "HR"]
    },
    {
      name: "Team Summaries",
      path: "/team-reports",
      icon: BarChart3,
      description: "Weekly and monthly team reports",
      roles: ["Manager", "HR"]
    },
    ...(user?.role === 'HR' ? [{
      name: "Employees",
      path: "/employees",
      icon: Users,
      description: "Manage employees"
    }] : [])
  ];

  const isActivePage = (path: string) => {
    return location.pathname === path || location.pathname.startsWith(path + "/");
  };

  const handleNavigation = (path: string) => {
    navigate(path);
  };

  const handleSignOut = async () => {
    try {
      setIsLoggingOut(true);
      setIsProfileMenuOpen(false);
      await logout();
      
      // Force navigation to login page
      navigate('/login', { replace: true });
      
      // Optional: Force page reload to clear any cached state
      window.location.reload();
      
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setIsLoggingOut(false);
    }
  };

  // Get display name for user
  const getUserDisplayName = () => {
    if (!user) return 'Guest';
    if (user.username) return user.username;
    if (user.email) return user.email.split('@')[0];
    return 'User';
  };

  return (
    <nav className="bg-white border-b border-slate-200 sticky top-0 z-50 shadow-sm">
      <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-6">
        <div className="flex justify-between items-center h-16">
          {/* Left side - Logo */}
          <div className="flex items-center flex-1 min-w-0">
            {/* Logo/Brand */}
            <div className="flex-shrink-0 flex items-center mr-2 lg:mr-4">
              <button 
                onClick={() => navigate('/projects')}
                className="flex items-center space-x-1.5 text-slate-900 hover:text-slate-700 transition-colors"
              >
                <div className="w-7 h-7 lg:w-8 lg:h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                  <ChartGantt className="w-4 h-4 lg:w-5 lg:h-5 text-white" />
                </div>
                <span className="font-semibold text-base lg:text-lg hidden sm:block whitespace-nowrap">FairPrice SPM</span>
              </button>
            </div>

            {/* Main Navigation Links */}
            <div className="hidden lg:ml-4 xl:ml-8 lg:flex lg:space-x-0.5 xl:space-x-1 flex-1 overflow-x-auto">
              {navigationItems
                .filter((item) => {
                  // Filter out Reports if user doesn't have required role
                  if (item.roles) {
                    const userRole = user?.role;
                    return item.roles.includes(userRole || "");
                  }
                  return true;
                })
                .map((item) => {
                  const Icon = item.icon;
                  const isActive = isActivePage(item.path);

                  return (
                    <button
                      key={item.name}
                      onClick={() => handleNavigation(item.path)}
                      className={`flex items-center px-2 xl:px-3 py-2 rounded-md text-xs xl:text-sm font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? "bg-blue-50 text-blue-700 border border-blue-200"
                          : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                      }`}
                      title={item.description}
                    >
                      <Icon className="w-4 h-4 mr-1.5 flex-shrink-0" />
                      <span className="hidden xl:inline">{item.name}</span>
                      {/* Show shorter text on medium screens */}
                      <span className="xl:hidden">{item.name.split(' ')[0]}</span>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Right side - Actions and profile */}
          <div className="flex items-center space-x-0.5 sm:space-x-1 lg:space-x-2 flex-shrink-0">
            {/* Notifications */}
            <Button
              variant="ghost"
              size="sm"
              className="relative p-1.5 sm:p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-50"
              onClick={() => navigate('/notifications')}
            >
              <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
              {/* Notification badge */}
              <span className="absolute top-1 right-1 w-2 h-2  rounded-full"></span>
            </Button>

            {/* Profile Menu */}
            <div className="relative" ref={profileMenuRef}>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                className="flex items-center space-x-1 lg:space-x-2 p-1.5 sm:p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                disabled={loading || isLoggingOut}
              >
                <div className="w-6 h-6 bg-slate-200 rounded-full flex items-center justify-center flex-shrink-0">
                  <User className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <span className="hidden lg:block text-xs xl:text-sm font-medium max-w-[100px] truncate">
                  {loading ? 'Loading...' : getUserDisplayName()}
                </span>
                <ChevronDown className="w-3 h-3 hidden lg:block" />
              </Button>

              {/* Profile Dropdown */}
              {isProfileMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg border border-slate-200 py-1 z-10">
                  {/* User Info Section */}
                  {user && (
                    <>
                      <div className="px-4 py-2 text-xs text-slate-500 border-b border-slate-200">
                        <div className="font-medium text-slate-700">{getUserDisplayName()}</div>
                        <div className="truncate">{user.email}</div>
                        {user.role && (
                          <div className="text-blue-600 capitalize">{user.role}</div>
                        )}
                      </div>
                    </>
                  )}
                  
                  <button className="flex items-center w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">
                    <User className="w-4 h-4 mr-2" />
                    Profile
                  </button>
                  {user.role === "Manager" && <button className="flex items-center w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50" onClick={() => navigate('/notificationsettings')}>
                    <Settings className="w-4 h-4 mr-2" />
                    Notification Settings
                  </button>}
                  <hr className="my-1 border-slate-200" />
                  <button 
                    onClick={handleSignOut}
                    disabled={isLoggingOut}
                    className="flex items-center w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    {isLoggingOut ? 'Signing out...' : 'Sign out'}
                  </button>
                </div>
              )}
            </div>

            {/* Mobile menu button */}
            <div className="lg:hidden">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="p-1.5 sm:p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-50"
              >
                <Menu className="w-5 h-5" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Navigation - Collapsible */}
      {isMobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white">
          <div className="px-3 sm:px-4 py-3 space-y-1">
            {navigationItems
              .filter((item) => {
                // Filter out Reports if user doesn't have required role
                if (item.roles) {
                  const userRole = user?.role;
                  return item.roles.includes(userRole || "");
                }
                return true;
              })
              .map((item) => {
                const Icon = item.icon;
                const isActive = isActivePage(item.path);

                return (
                  <button
                    key={item.name}
                    onClick={() => {
                      handleNavigation(item.path);
                      setIsMobileMenuOpen(false); // Close menu after navigation
                    }}
                    className={`flex items-center w-full px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-blue-50 text-blue-700 border border-blue-200"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="w-4 h-4 mr-3" />
                    {item.name}
                  </button>
                );
              })}
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navigation;
