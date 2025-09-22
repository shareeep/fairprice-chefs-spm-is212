import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";

// Mock data based on your project schema
interface ProjectMember {
  user_id: number;
  user_name: string;
  role: "staff" | "manager";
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
      { user_id: 2, user_name: "Jane Smith", role: "staff", added_date: "2025-09-15T00:00:00Z" },
      { user_id: 3, user_name: "Bob Wilson", role: "staff", added_date: "2025-09-16T00:00:00Z" }
    ],
    created_date: "2025-09-15T00:00:00Z",
    updated_date: "2025-09-22T00:00:00Z",
    tasks: ["TSK-001", "TSK-002", "TSK-003"]
  },
  {
    project_id: "PRJ-D4E5F6",
    name: "Mobile App Development",
    description: "Native mobile app for iOS and Android",
    status: "active",
    owner_id: 4,
    owner_name: "Alice Johnson",
    members: [
      { user_id: 5, user_name: "Charlie Brown", role: "staff", added_date: "2025-09-10T00:00:00Z" }
    ],
    created_date: "2025-09-10T00:00:00Z",
    updated_date: "2025-09-21T00:00:00Z",
    tasks: ["TSK-004", "TSK-005"]
  },
  {
    project_id: "PRJ-G7H8I9",
    name: "Data Migration",
    description: "Migrate legacy data to new system",
    status: "on_hold",
    owner_id: 1,
    owner_name: "John Doe",
    members: [],
    created_date: "2025-09-05T00:00:00Z",
    updated_date: "2025-09-20T00:00:00Z",
    tasks: ["TSK-006"]
  }
];

const mockTasks = [
  { id: "TSK-001", title: "Design homepage mockup", project: "Website Redesign", due: "2025-09-25" },
  { id: "TSK-002", title: "Implement user authentication", project: "Mobile App Development", due: "2025-09-24" },
  { id: "TSK-003", title: "Review database schema", project: "Data Migration", due: "2025-09-26" },
];

const mockUpcomingDeadlines = [
  { task: "Submit project proposal", date: "2025-09-24", project: "Website Redesign" },
  { task: "Code review session", date: "2025-09-25", project: "Mobile App Development" },
  { task: "Client presentation", date: "2025-09-27", project: "Website Redesign" },
];

export default function Home() {
  const navigate = useNavigate();

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active": return "text-green-600 bg-green-50 border-green-200";
      case "completed": return "text-blue-600 bg-blue-50 border-blue-200";
      case "on_hold": return "text-yellow-600 bg-yellow-50 border-yellow-200";
      case "cancelled": return "text-red-600 bg-red-50 border-red-200";
      default: return "text-gray-600 bg-gray-50 border-gray-200";
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top bar */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="text-2xl">🙂</div>
            <h1 className="text-xl font-semibold text-gray-900">main dash v1</h1>
          </div>
          <div className="flex items-center space-x-2">
            <Button variant="ghost" size="sm" className="p-2">
              🔔
            </Button>
            <Button variant="ghost" size="sm" className="p-2">
              ☰
            </Button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="p-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Welcome Back, User 001!</h2>
        
        {/* Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Tasks for Today */}
          <Card>
            <CardHeader>
              <CardTitle>Tasks for Today</CardTitle>
              <CardDescription>Your scheduled tasks</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {mockTasks.map((task) => (
                  <div key={task.id} className="p-3 bg-gray-50 rounded-lg">
                    <h4 className="font-medium text-sm">{task.title}</h4>
                    <p className="text-xs text-gray-600 mt-1">{task.project}</p>
                    <p className="text-xs text-blue-600 mt-1">Due: {task.due}</p>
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
                <CardDescription>Recent project activity</CardDescription>
              </div>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => navigate('/projects')}
              >
                View All
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {mockProjects.slice(0, 3).map((project) => (
                  <div key={project.project_id} className="p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium text-sm">{project.name}</h4>
                      <span className={`px-2 py-1 rounded-full text-xs border ${getStatusColor(project.status)}`}>
                        {project.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 mb-2">{project.description}</p>
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span>{project.members.length} members</span>
                      <span>{project.tasks.length} tasks</span>
                    </div>
                  </div>
                ))}
                {mockProjects.length === 0 && (
                  <p className="text-gray-500 text-sm">No projects found</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Upcoming Deadlines */}
          <Card>
            <CardHeader>
              <CardTitle>Upcoming Deadlines</CardTitle>
              <CardDescription>Don't miss these!</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {mockUpcomingDeadlines.map((deadline, index) => (
                  <div key={index} className="p-3 bg-gray-50 rounded-lg">
                    <h4 className="font-medium text-sm">{deadline.task}</h4>
                    <p className="text-xs text-gray-600 mt-1">{deadline.project}</p>
                    <p className="text-xs text-red-600 mt-1">Due: {deadline.date}</p>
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
              <CardDescription>Manage your tasks and workflow</CardDescription>
            </div>
            <Button 
              variant="outline"
              onClick={() => navigate('/board')}
            >
              Open Task Board
            </Button>
          </CardHeader>
          <CardContent>
            <div className="h-32 bg-gray-100 rounded-lg flex items-center justify-center">
              <p className="text-gray-500">Task board preview - Click "Open Task Board" to view full board</p>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
