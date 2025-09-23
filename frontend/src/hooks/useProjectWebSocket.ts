import { useEffect } from 'react';
import useWebSocket, { ReadyState } from 'react-use-websocket';
import type { Project } from '@/types/project';

// API configuration
const WS_URL = import.meta.env.VITE_WS_URL || '/ws';
const DEFAULT_USER_ID = import.meta.env.VITE_DEFAULT_USER_ID || '20001';

export interface UseProjectWebSocketReturn {
  sendJsonMessage: (message: Record<string, unknown>) => void;
  readyState: ReadyState;
  connectionStatus: string;
}

export const useProjectWebSocket = (
  selectedProject: Project | null,
  setSelectedProject: React.Dispatch<React.SetStateAction<Project | null>>,
  setProjects: React.Dispatch<React.SetStateAction<Project[]>>
): UseProjectWebSocketReturn => {
  const {
    sendJsonMessage,
    lastMessage,
    readyState,
  } = useWebSocket(`${WS_URL}?user_id=${DEFAULT_USER_ID}`, {
    onOpen: () => console.log('WebSocket connected'),
    onClose: () => console.log('WebSocket disconnected'),
    onError: (error) => console.error('WebSocket error:', error),
    shouldReconnect: () => true,
  });

  // Handle WebSocket messages
  useEffect(() => {
    if (lastMessage !== null) {
      try {
        const message = JSON.parse(lastMessage.data);
        console.log('Received WebSocket message:', message);

        if (message.type === 'task_created' && message.data.project_id && selectedProject) {
          if (message.data.project_id === selectedProject.project_id) {
            // Add the new task to the current project
            const updatedProject = {
              ...selectedProject,
              tasks: [...(selectedProject.tasks || []), message.data.task],
              updated_date: new Date().toISOString()
            };
            setSelectedProject(updatedProject);
            setProjects(prev => prev.map(p => 
              p.project_id === selectedProject.project_id ? updatedProject : p
            ));
          }
        }
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    }
  }, [lastMessage, selectedProject, setSelectedProject, setProjects]);

  const connectionStatus = {
    [ReadyState.CONNECTING]: 'Connecting',
    [ReadyState.OPEN]: 'Connected',
    [ReadyState.CLOSING]: 'Disconnecting',
    [ReadyState.CLOSED]: 'Disconnected',
    [ReadyState.UNINSTANTIATED]: 'Uninstantiated',
  }[readyState];

  return {
    sendJsonMessage,
    readyState,
    connectionStatus,
  };
};
