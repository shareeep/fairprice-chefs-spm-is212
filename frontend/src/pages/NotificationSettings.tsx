import React, { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Loader2, Mail, Bell, MessageSquare, CheckSquare } from 'lucide-react';

type Setting = {
  _id: string;
  name: string;
  project_id: string;
  status?: string;
  owner_id: string;
  allowEmailTask?: boolean;
  allowInAppTask?: boolean;
  allowEmailComments?: boolean;
  allowInAppComments?: boolean;
};

const SETTINGS_URL = 'http://localhost:5956';

const NotificationSettings: React.FC = () => {
  const { user } = useAuth();
  const [settings, setSettings] = useState<Setting[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    const userId = user?.id;
    if (!userId) return;
    setLoading(true);
    fetch(`${SETTINGS_URL}/settings/${userId}`)
      .then((r) => r.json())
      .then((data) => setSettings(data.settings || []))
      .finally(() => setLoading(false));
  }, [user?.id]);

  const updateSetting = async (projectId: string, key: keyof Setting, value: boolean) => {
    if (!user?.id) return;
    setSaving(projectId);
    try {
      await fetch(`${SETTINGS_URL}/settings/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project_id: projectId, [key]: value }),
      });
      setSettings((prev) => prev.map((s) => (s.project_id === projectId ? { ...s, [key]: value } : s)));
    } finally {
      setSaving(null);
    }
  };

  if (!user?.id) {
    return (
      <div className="container mx-auto py-16 px-4 flex items-center justify-center min-h-[60vh]">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle>Authentication Required</CardTitle>
            <CardDescription>Please log in to manage notification settings.</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="container mx-auto py-16 px-4 flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-600" />
          <p className="text-muted-foreground">Loading settings...</p>
        </div>
      </div>
    );
  }

  const settingConfigs = [
    { 
      key: 'allowEmailTask' as keyof Setting, 
      label: 'Task Updates via Email', 
      icon: Mail,
      description: 'Receive email notifications for task activities'
    },
    { 
      key: 'allowInAppTask' as keyof Setting, 
      label: 'Task Updates (In-App)', 
      icon: Bell,
      description: 'Show toast notifications for task activities'
    },
    { 
      key: 'allowEmailComments' as keyof Setting, 
      label: 'Comments via Email', 
      icon: MessageSquare,
      description: 'Receive email notifications for new comments/mentions'
    },
    { 
      key: 'allowInAppComments' as keyof Setting, 
      label: 'Comments (In-App)', 
      icon: Bell,
      description: 'Show toast notifications for new comments/mentions'
    },
  ];

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Notification Settings</h1>
        <p className="text-muted-foreground">
          Manage your notification preferences for each project
        </p>
      </div>

      {settings.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Projects Found</h3>
            <p className="text-muted-foreground">
              You don't have any projects yet. Settings will appear here once you're assigned to projects.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {settings.map((s) => (
            <Card key={s._id} className="relative">
              {saving === s.project_id && (
                <div className="absolute top-4 right-4">
                  <Badge variant="secondary" className="flex items-center gap-2">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Saving...
                  </Badge>
                </div>
              )}
              <CardHeader>
                <div className="flex items-center gap-2">
                  <CheckSquare className="h-5 w-5 text-blue-600" />
                  <CardTitle>Project: {s.project_id} | {s.name}</CardTitle>
                </div>
                <CardDescription>
                  Configure how you want to receive notifications for this project
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {settingConfigs.map((config) => {
                    const Icon = config.icon;
                    return (
                      <div key={String(config.key)} className="flex items-center justify-between space-x-4 py-2">
                        <div className="flex items-start space-x-3 flex-1">
                          <Icon className="h-5 w-5 text-slate-500 mt-0.5" />
                          <div className="space-y-1">
                            <Label className="text-sm font-medium leading-none cursor-default">
                              {config.label}
                            </Label>
                            <p className="text-sm text-muted-foreground">
                              {config.description}
                            </p>
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={Boolean(s[config.key])}
                          onChange={(e) => updateSetting(s.project_id, config.key, e.target.checked)}
                          disabled={saving === s.project_id}
                          className="h-5 w-5 rounded border-gray-300 text-blue-600 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        />
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default NotificationSettings;


