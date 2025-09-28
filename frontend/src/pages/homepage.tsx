import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";
import { getMemberCount } from '@/utils/projectUtils';
import { useEffect } from "react";
import { useAuth } from "../hooks/useAuth";

// Mock data based on your project schema
interface ProjectMember {
  user_id: number;
  user_name: string;
  role: "staff" | "manager" | "admin" | "hr";
  added_date: string;
}

interface Project {
  project_id: string;
  name: string;
  description: string;
  status: "active" | "completed" | "on_hold" | "cancelled";
  owner_id: number;
  owner_name: string;
  members: ProjectMember[];
  created_date: string;
  updated_date: string;
  tasks: string[]; // List of task IDs
}

// Mock data
const mockProjects: Project[] = [
  {
    project_id: "PRJ-A1B2C3",
    name: "Website Redesign",
    description: "Complete overhaul of company website",
    status: "active",
    owner_id: 1,
    owner_name: "John Doe",
    members: [
      {
        user_id: 2,
        user_name: "Jane Smith",
        role: "staff",
        added_date: "2025-09-15T00:00:00Z",
      },
      {
        user_id: 3,
        user_name: "Bob Wilson",
        role: "staff",
        added_date: "2025-09-16T00:00:00Z",
      },
    ],
    created_date: "2025-09-15T00:00:00Z",
    updated_date: "2025-09-22T00:00:00Z",
    tasks: ["TSK-001", "TSK-002", "TSK-003"],
  },
  {
    project_id: "PRJ-D4E5F6",
    name: "Mobile App Development",
    description: "Native mobile app for iOS and Android",
    status: "active",
    owner_id: 4,
    owner_name: "Alice Johnson",
    members: [
      {
        user_id: 5,
        user_name: "Charlie Brown",
        role: "staff",
        added_date: "2025-09-10T00:00:00Z",
      },
    ],
    created_date: "2025-09-10T00:00:00Z",
    updated_date: "2025-09-21T00:00:00Z",
    tasks: ["TSK-004", "TSK-005"],
  },
  {
    project_id: "PRJ-G7H8I9",
    name: "Data Migration",
    description: "Migrate legacy data to new system",
    status: "on_hold",
    owner_id: 1,
    owner_name: "John Doe",
    members: [
      {
        user_id: 1,
        user_name: "John Doe",
        role: "admin",
        added_date: "2025-09-10T00:00:00Z",
      },
    ],
    created_date: "2025-09-05T00:00:00Z",
    updated_date: "2025-09-20T00:00:00Z",
    tasks: [],
  },
];

const mockTasks = [
  {
    id: "TSK-001",
    title: "Design homepage mockup",
    project: "Website Redesign",
    due: "2025-09-25",
  },
  {
    id: "TSK-002",
    title: "Implement user authentication",
    project: "Mobile App Development",
    due: "2025-09-24",
  },
  {
    id: "TSK-003",
    title: "Review database schema",
    project: "Data Migration",
    due: "2025-09-26",
  },
];

const mockUpcomingDeadlines = [
  {
    task: "Submit project proposal",
    date: "2025-09-24",
    project: "Website Redesign",
  },
  {
    task: "Code review session",
    date: "2025-09-25",
    project: "Mobile App Development",
  },
  {
    task: "Client presentation",
    date: "2025-09-27",
    project: "Website Redesign",
  },
];

export default function Home() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const userRole = user?.role;        // 'HR' | 'Manager' | 'Staff'
  const userName = user?.username;    // 'john_doe'
  // Redirect to login if not authenticated
  useEffect(() => {
    if (!user && !loading) {
      navigate('/login')
    }
  }, [user, loading, navigate])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return null // Will redirect to login via useEffect
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "text-green-600 bg-green-50 border-green-200";
      case "completed":
        return "text-blue-600 bg-blue-50 border-blue-200";
      case "on_hold":
        return "text-yellow-600 bg-yellow-50 border-yellow-200";
      case "cancelled":
        return "text-red-600 bg-red-50 border-red-200";
      default:
        return "text-gray-600 bg-gray-50 border-gray-200";
    }
  };

  return (
    <div>
      {/* Main content */}
      <main className="py-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">
          Welcome Back, {userName} ({userRole})!
        </h2>

        {/* Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Tasks for Today */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <div>
                <CardTitle>Tasks for Today</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {mockTasks.map((task) => (
                  <div key={task.id} className="p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium text-sm">{task.title}</h4>
                    </div>
                    <p className="text-xs text-gray-600 mb-2">{task.project}</p>
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span>Due: {task.due}</span>
                    </div>
                  </div>
                ))}
                {mockTasks.length === 0 && (
                  <p className="text-gray-500 text-sm">No tasks for today</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Your Projects */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <div>
                <CardTitle>Your Projects</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {mockProjects.slice(0, 3).map((project) => (
                  <div
                    key={project.project_id}
                    className="p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors"
                    onClick={() =>
                      navigate(`/projects?selected=${project.project_id}`)
                    }
                  >
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium text-sm">{project.name}</h4>
                      <span
                        className={`px-2 py-1 rounded-full text-xs border ${getStatusColor(
                          project.status
                        )}`}
                      >
                        {project.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 mb-2">
                      {project.description}
                    </p>
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span>{`${getMemberCount(project.members, project.owner_id)} ${getMemberCount(project.members, project.owner_id) === 1 ? 'member' : 'members'}`}</span>
                      <span>{project.tasks.length} tasks</span>
                    </div>
                  </div>
                ))}
                {mockProjects.length === 0 && (
                  <p className="text-gray-500 text-sm">No projects found</p>
                )}
              </div>

              {/* View All button moved to bottom */}
              <div className="mt-4 pt-3 border-t border-gray-200">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => navigate("/projects")}
                >
                  View All Projects
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Upcoming Deadlines */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <div>
                <CardTitle>Upcoming Deadlines</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {mockUpcomingDeadlines.map((deadline, index) => (
                  <div key={index} className="p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium text-sm">{deadline.task}</h4>
                    </div>
                    <p className="text-xs text-gray-600 mb-2">
                      {deadline.project}
                    </p>
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span>Due: {deadline.date}</span>
                    </div>
                  </div>
                ))}
                {mockUpcomingDeadlines.length === 0 && (
                  <p className="text-gray-500 text-sm">No upcoming deadlines</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Your Task Board Section */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <div>
              <CardTitle>Your Task Board</CardTitle>
            </div>
            <Button variant="outline" onClick={() => navigate("/board")}>
              Open Task Board
            </Button>
          </CardHeader>
          <CardContent>
            <div className="h-32 bg-gray-100 rounded-lg flex items-center justify-center">
              <p className="text-gray-500">
                Task board preview - Click "Open Task Board" to view full board
              </p>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
