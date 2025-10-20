//the main file controlling notif connection to backend and how toast notifs are shown
import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { toast } from 'react-toastify';
import { useAuth } from '@/hooks/useAuth';

interface Notification {
  _id: string;
  notificationId: string;
  users: string[];
  taskId: string;
  taskName: string;
  taskStatus: string;
  changeType: string;
  additionalInfo: Record<string, any>;
  projectId: string;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
}

interface NotificationContextType {
  isConnected: boolean;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return context;
};

const BACKEND_URL = 'http://localhost:5953';

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [isConnected, setIsConnected] = useState(false);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    const userId = user?.id; 
    if (!userId) {
      console.log('No user logged in, skipping SSE connection');
      return;
    }

    console.log('Establishing SSE connection for user:', userId);

    // Create EventSource connection
    const eventSource = new EventSource(`${BACKEND_URL}/notifications/stream/${userId}`);
    eventSourceRef.current = eventSource;

    // Connection opened
    eventSource.onopen = () => {
      console.log('SSE connection established');
      setIsConnected(true);
    };

    // Handle incoming messages
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('Received SSE message:', data.type);

        switch (data.type) {
          case 'connected':
            console.log('Connected to notification stream:', data.userId);
            break;

          case 'unread_notifications':
            break;

          case 'new_notification':
            const notification = data.notification;
            
            // Show toast notification
            showToastNotification(notification);
            break;

          default:
            console.log('Unknown message type:', data.type);
        }
      } catch (error) {
        console.error('Error parsing SSE message:', error);
      }
    };

    // Handle errors
    eventSource.onerror = (error) => {
      console.error('SSE connection error:', error);
      setIsConnected(false);
      
      // EventSource will automatically try to reconnect
      if (eventSource.readyState === EventSource.CLOSED) {
        console.log('SSE connection closed, will retry...');
      }
    };

    // Cleanup on unmount or user change
    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [user?.id]);

  const showToastNotification = (notification: Notification) => {
    const { changeType, taskName, taskId, additionalInfo } = notification;
    
    let message = '';
    let type: 'info' | 'success' | 'warning' | 'error' = 'info';

    const mapStatus = (value?: string) => {
      const key = (value || '').toLowerCase();
      const mapping: Record<string, string> = {
        to_do: 'To Do',
        in_progress: 'In Progress',
        done: 'Done',
        blocked: 'Blocked',
      };
      return mapping[key] || value || '';
    };

    switch (changeType) {
      case 'new_task':
        message = `New task created: "${taskName}" (${taskId})`;
        type = 'info';
        break;
      
      case 'status_change':
        message = `Task "${taskName}" status changed from ${mapStatus(additionalInfo.old_status)} to ${mapStatus(additionalInfo.new_status)}`;
        type = 'info';
        break;
      
      case 'owner_change':
        message = `Task "${taskName}" reassigned from ${additionalInfo.old_owner_username} to ${additionalInfo.new_owner_username}`;
        type = 'warning';
        break;
      
      case 'task_deleted':
        message = `Task "${taskName}" (${taskId}) has been deleted`;
        type = 'error';
        break;
      
      default:
        message = `Update on task "${taskName}"`;
        type = 'info';
    }

    toast[type](message, {
      position: 'top-right',
      autoClose: 5000,
      hideProgressBar: false,
      closeOnClick: true,
      pauseOnHover: true,
      draggable: true,
    });
  };

  const value: NotificationContextType = {
    isConnected,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
};