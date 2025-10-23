import React, { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';

type Setting = {
  _id: string;
  project_id: string;
  status?: string;
  owner_id: string;
  allowEmailTask?: boolean;
  allowInAppTask?: boolean;
  allowEmailComments?: boolean;
  allowInAppComments?: boolean;
};

const SETTINGS_URL = 'http://localhost:5956';

const Toggle: React.FC<{
  checked?: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}> = ({ checked, onChange, label }) => (
  <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
    <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
    <span>{label}</span>
  </label>
);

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

  if (!user?.id) return <div style={{ padding: 16 }}>Please log in to manage notifications.</div>;
  if (loading) return <div style={{ padding: 16 }}>Loading settings…</div>;

  const keys: Array<{ key: keyof Setting; label: string }> = [
    { key: 'allowEmailTask', label: 'Email: Task Updates' },
    { key: 'allowInAppTask', label: 'In-App: Task Updates' },
    { key: 'allowEmailComments', label: 'Email: Comments' },
    { key: 'allowInAppComments', label: 'In-App: Comments' },
  ];

  return (
    <div style={{ padding: 16, display: 'grid', gap: 16 }}>
      <h1>Notification Settings</h1>
      {settings.length === 0 && <div>No settings found.</div>}
      {settings.map((s) => (
        <div key={s._id} style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12 }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Project: {s.project_id}</div>
          <div style={{ display: 'grid', gap: 8 }}>
            {keys.map((k) => (
              <Toggle
                key={String(k.key)}
                label={k.label}
                checked={Boolean(s[k.key])}
                onChange={(checked) => updateSetting(s.project_id, k.key, checked)}
              />
            ))}
          </div>
          {saving === s.project_id && <div style={{ marginTop: 8, fontSize: 12 }}>Saving…</div>}
        </div>
      ))}
    </div>
  );
};

export default NotificationSettings;


