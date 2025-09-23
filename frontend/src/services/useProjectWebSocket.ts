// WebSocket service hook for real-time communication
import { useCallback, useEffect, useRef } from 'react';
import useWebSocket, { ReadyState } from 'react-use-websocket';
import type { WebSocketMessage, TaskCreateMessage, ProjectUpdateMessage } from '../types/project';

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:5000';
const DEFAULT_USER_ID = import.meta.env.VITE_DEFAULT_USER_ID || '10001';

interface UseProjectWebSocketOptions {
  onProjectUpdate?: (message: ProjectUpdateMessage) => void;
  onTaskCreated?: (message: TaskCreateMessage) => void;
  onError?: (error: Error) => void;
}

export const useProjectWebSocket = (options: UseProjectWebSocketOptions = {}) => {
  const { onProjectUpdate, onTaskCreated, onError } = options;
  const retryCount = useRef(0);
  const maxRetries = 5;

  // Construct WebSocket URL with user authentication
  const socketUrl = `${WS_URL}/ws?user_id=${DEFAULT_USER_ID}`;

  const {
    sendMessage,
    sendJsonMessage,
    lastMessage,
    readyState,
    getWebSocket,
  } = useWebSocket(socketUrl, {
    onOpen: () => {
      console.log('WebSocket connected');
      retryCount.current = 0;
    },
    onClose: (event) => {
      console.log('WebSocket disconnected:', event.reason);
    },
    onError: (event) => {
      console.error('WebSocket error:', event);
      onError?.(new Error('WebSocket connection error'));
    },
    shouldReconnect: (closeEvent) => {
      // Reconnect unless explicitly closed by client or max retries reached
      const shouldRetry = closeEvent.code !== 1000 && retryCount.current < maxRetries;
      if (shouldRetry) {
        retryCount.current++;
        console.log(`Attempting reconnection ${retryCount.current}/${maxRetries}`);
      }
      return shouldRetry;
    },
    reconnectInterval: (attemptNumber) => 
      Math.min(Math.pow(2, attemptNumber) * 1000, 10000), // Exponential backoff, max 10s
    heartbeat: {
      message: 'ping',
      returnMessage: 'pong',
      timeout: 60000, // 1 minute
      interval: 25000, // 25 seconds
    },
  });

  // Handle incoming messages
  useEffect(() => {
    if (lastMessage !== null) {
      try {
        const message: WebSocketMessage = JSON.parse(lastMessage.data);
        console.log('Received WebSocket message:', message);

        switch (message.type) {
          case 'project_updated':
            onProjectUpdate?.(message as ProjectUpdateMessage);
            break;
          case 'task_created':
            onTaskCreated?.(message as TaskCreateMessage);
            break;
          case 'project_created':
          case 'project_deleted':
          case 'task_updated':
          case 'task_deleted':
            // Handle other message types as needed
            console.log(`Received ${message.type} message:`, message.data);
            break;
          default:
            console.log('Unknown message type:', message);
        }
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
        onError?.(new Error('Invalid message format'));
      }
    }
  }, [lastMessage, onProjectUpdate, onTaskCreated, onError]);

  // Send task creation message
  const createTask = useCallback((projectId: string, taskData: {
    title: string;
    description: string;
    priority: 'low' | 'medium' | 'high' | 'urgent';
    assignee?: string;
    due_date?: string;
  }) => {
    if (readyState === ReadyState.OPEN) {
      sendJsonMessage({
        type: 'create_task',
        data: {
          project_id: projectId,
          ...taskData,
        },
        timestamp: new Date().toISOString(),
      });
    } else {
      console.warn('WebSocket not connected, cannot send task creation message');
      onError?.(new Error('WebSocket not connected'));
    }
  }, [sendJsonMessage, readyState, onError]);

  // Send project update message
  const updateProject = useCallback((projectId: string, updates: {
    name?: string;
    description?: string;
    status?: 'active' | 'completed' | 'on_hold' | 'cancelled';
  }) => {
    if (readyState === ReadyState.OPEN) {
      sendJsonMessage({
        type: 'update_project',
        data: {
          project_id: projectId,
          ...updates,
        },
        timestamp: new Date().toISOString(),
      });
    } else {
      console.warn('WebSocket not connected, cannot send project update message');
      onError?.(new Error('WebSocket not connected'));
    }
  }, [sendJsonMessage, readyState, onError]);

  const connectionStatus = {
    [ReadyState.CONNECTING]: 'Connecting',
    [ReadyState.OPEN]: 'Connected',
    [ReadyState.CLOSING]: 'Disconnecting',
    [ReadyState.CLOSED]: 'Disconnected',
    [ReadyState.UNINSTANTIATED]: 'Uninstantiated',
  }[readyState];

  return {
    // Connection state
    readyState,
    connectionStatus,
    isConnected: readyState === ReadyState.OPEN,
    
    // Actions
    createTask,
    updateProject,
    sendMessage,
    sendJsonMessage,
    
    // WebSocket instance (for advanced usage)
    getWebSocket,
  };
};
