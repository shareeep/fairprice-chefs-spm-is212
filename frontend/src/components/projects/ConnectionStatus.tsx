import React from 'react';
import { ReadyState } from 'react-use-websocket';

interface ConnectionStatusProps {
  readyState: ReadyState;
  connectionStatus: string;
}

export const ConnectionStatus: React.FC<ConnectionStatusProps> = ({ 
  readyState, 
  connectionStatus 
}) => {
  return (
    <div className="bg-white border-b border-slate-200 px-4 py-2">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-slate-900">Projects Dashboard</h1>
        <div className="flex items-center gap-2 text-sm">
          <div className={`w-2 h-2 rounded-full ${
            readyState === ReadyState.OPEN ? 'bg-green-500' : 'bg-red-500'
          }`}></div>
          <span className="text-slate-600">WebSocket: {connectionStatus}</span>
        </div>
      </div>
    </div>
  );
};
