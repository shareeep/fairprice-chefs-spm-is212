import { useEffect, useState } from "react";

type UserProfile = {
  user_id: string;
  username: string;
  role: string;
  department: string;
};


export function useUserProfile(userId?: string) {
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    if (!userId) return;
    (async () => {
      try {
        const res = await fetch(`http://localhost:5710/get_user/${userId}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setProfile(data);
      } catch (e) {
        console.error("Failed to fetch user profile", e);
        setProfile(null);
      }
    })();
  }, [userId]);

  return profile;
}


export function useUserProfiles(userIds: string[] = []) {
  const [profiles, setProfiles] = useState<Record<string, UserProfile>>({});

  useEffect(() => {
    if (!userIds.length) return;
    (async () => {
      const newProfiles: Record<string, UserProfile> = {};
      for (const id of userIds) {
        try {
          const res = await fetch(`http://localhost:5710/get_user/${id}`);
          if (!res.ok) continue;
          const data = await res.json();
          newProfiles[id] = data;
        } catch (e) {
          console.error("Failed to fetch user profile for", id, e);
        }
      }
      setProfiles(newProfiles);
    })();
  }, [userIds.join(",")]); 

  return profiles; 
}

export function useUserMap(userIds: string[]) {
    const [map, setMap] = useState<Record<string, UserProfile>>({});
  
    useEffect(() => {
      if (!userIds.length) return;
      (async () => {
        const newMap: Record<string, UserProfile> = {};
        for (const id of userIds) {
          try {
            const res = await fetch(`http://localhost:5710/get_user/${id}`);
            if (!res.ok) continue;
            const data = await res.json();
            newMap[id] = data;
          } catch (err) {
            console.error("failed to fetch user", id, err);
          }
        }
        setMap((prev) => ({ ...prev, ...newMap }));
      })();
    }, [userIds.join(",")]);
  
    return map; 
  }