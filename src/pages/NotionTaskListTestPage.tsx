/**
 * StickerNest - Notion Task List Test Page
 * Test page for the Notion Task List widget integration
 */

import React, { useState } from 'react';
import { NotionTaskListWidget } from '../widgets/NotionTaskList';
import { useAuth } from '../contexts/AuthContext';

export const NotionTaskListTestPage: React.FC = () => {
  const { user } = useAuth();
  const [databaseId, setDatabaseId] = useState('');
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');

  const mockAPI = {
    emitOutput: (channel: string, data: any) => {
      console.log('[NotionTaskList Output]', channel, data);
    },
    setState: (state: any) => {
      console.log('[NotionTaskList State]', state);
    },
    onInput: (channel: string, callback: Function) => {
      console.log('[NotionTaskList] Registered input handler:', channel);
    },
    onStateChange: (callback: Function) => {
      console.log('[NotionTaskList] Registered state change handler');
    },
    onMount: (callback: Function) => {
      setTimeout(() => {
        callback({
          state: {
            theme,
            databaseId,
          },
        });
      }, 0);
    },
    log: (...args: any[]) => {
      console.log('[NotionTaskList]', ...args);
    },
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-indigo-900">
      {/* Header */}
      <div className="bg-black/30 backdrop-blur-lg border-b border-white/10 p-6">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-bold text-white mb-2">
            Notion Task List Widget Test
          </h1>
          <p className="text-white/70">
            Test the Notion integration with your task database
          </p>
          {user && (
            <p className="text-sm text-white/50 mt-2">
              Logged in as: {user.email}
            </p>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="max-w-7xl mx-auto p-6">
        <div className="bg-white/10 backdrop-blur-lg rounded-xl border border-white/20 p-6 mb-6">
          <h2 className="text-xl font-semibold text-white mb-4">Configuration</h2>

          <div className="space-y-4">
            {/* Database ID Input */}
            <div>
              <label className="block text-sm font-medium text-white/90 mb-2">
                Notion Database ID
              </label>
              <input
                type="text"
                value={databaseId}
                onChange={(e) => setDatabaseId(e.target.value)}
                placeholder="Enter your Notion database ID"
                className="w-full px-4 py-2 bg-black/30 border border-white/20 rounded-lg text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
              <p className="text-xs text-white/60 mt-1">
                Find this in your Notion database URL after sharing it with the integration
              </p>
            </div>

            {/* Theme Toggle */}
            <div>
              <label className="block text-sm font-medium text-white/90 mb-2">
                Theme
              </label>
              <div className="flex gap-2">
                <button
                  onClick={() => setTheme('dark')}
                  className={`px-4 py-2 rounded-lg transition-all ${
                    theme === 'dark'
                      ? 'bg-purple-500 text-white'
                      : 'bg-white/10 text-white/70 hover:bg-white/20'
                  }`}
                >
                  Dark
                </button>
                <button
                  onClick={() => setTheme('light')}
                  className={`px-4 py-2 rounded-lg transition-all ${
                    theme === 'light'
                      ? 'bg-purple-500 text-white'
                      : 'bg-white/10 text-white/70 hover:bg-white/20'
                  }`}
                >
                  Light
                </button>
              </div>
            </div>
          </div>

          {/* Instructions */}
          <div className="mt-6 p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
            <h3 className="text-sm font-semibold text-blue-300 mb-2">
              Setup Instructions
            </h3>
            <ol className="text-sm text-blue-200/80 space-y-1 list-decimal list-inside">
              <li>Create a Notion database with the recommended structure</li>
              <li>Share the database with your Notion integration</li>
              <li>Copy the database ID from the URL</li>
              <li>Paste it in the field above</li>
              <li>The widget will automatically fetch and display your tasks</li>
            </ol>
          </div>

          <div className="mt-4 p-4 bg-purple-500/10 border border-purple-500/30 rounded-lg">
            <h3 className="text-sm font-semibold text-purple-300 mb-2">
              Recommended Database Structure
            </h3>
            <div className="text-sm text-purple-200/80 space-y-1">
              <p><strong>Task Name</strong> (Title) - Required</p>
              <p><strong>Description</strong> (Text)</p>
              <p><strong>Status</strong> (Select: "Todo", "In Progress", "Done")</p>
              <p><strong>Priority</strong> (Select: "High", "Medium", "Low")</p>
              <p><strong>Due Date</strong> (Date)</p>
              <p><strong>Tags</strong> (Multi-select)</p>
              <p><strong>Completed</strong> (Checkbox)</p>
            </div>
          </div>
        </div>

        {/* Widget Preview */}
        <div className="bg-white/10 backdrop-blur-lg rounded-xl border border-white/20 p-6">
          <h2 className="text-xl font-semibold text-white mb-4">Widget Preview</h2>

          {!user ? (
            <div className="text-center py-12">
              <p className="text-white/70 mb-4">Please log in to test the widget</p>
              <a
                href="/login"
                className="inline-block px-6 py-3 bg-purple-500 hover:bg-purple-600 text-white rounded-lg transition-colors"
              >
                Go to Login
              </a>
            </div>
          ) : !databaseId ? (
            <div className="text-center py-12">
              <p className="text-white/70">
                Enter a Notion database ID above to preview the widget
              </p>
            </div>
          ) : (
            <div className="relative" style={{ height: '600px' }}>
              <div className="absolute inset-0 rounded-lg overflow-hidden shadow-2xl">
                <NotionTaskListWidget
                  api={mockAPI}
                  databaseId={databaseId}
                />
              </div>
            </div>
          )}
        </div>

        {/* Event Log */}
        <div className="mt-6 bg-white/10 backdrop-blur-lg rounded-xl border border-white/20 p-6">
          <h2 className="text-xl font-semibold text-white mb-4">Event Log</h2>
          <p className="text-sm text-white/60">
            Open your browser's developer console to see widget events and outputs
          </p>
        </div>
      </div>
    </div>
  );
};

export default NotionTaskListTestPage;
