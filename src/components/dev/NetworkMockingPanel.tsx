/**
 * StickerNest v2 - Network Mocking Panel
 * UI for configuring and managing network mocks during test recording
 */

import React, { useState, useCallback, useMemo } from 'react';

// Utility for conditional classNames (inline to avoid dependency)
function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

// ============================================
// Types
// ============================================

export interface NetworkMock {
  id: string;
  name: string;
  pattern: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'ALL';
  response: MockResponse;
  delay: number;
  enabled: boolean;
  conditions?: MockCondition[];
}

export interface MockResponse {
  status: number;
  body: string;
  headers: Record<string, string>;
  contentType: 'json' | 'text' | 'html' | 'blob';
}

export interface MockCondition {
  type: 'query' | 'header' | 'body';
  key: string;
  operator: 'equals' | 'contains' | 'matches';
  value: string;
}

export interface NetworkLog {
  id: string;
  timestamp: number;
  url: string;
  method: string;
  status: number;
  duration: number;
  size: number;
  mocked: boolean;
  mockId?: string;
}

interface NetworkMockingPanelProps {
  className?: string;
  mocks: NetworkMock[];
  onMocksChange: (mocks: NetworkMock[]) => void;
  networkLogs?: NetworkLog[];
  isRecording?: boolean;
}

// ============================================
// Constants
// ============================================

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'ALL'] as const;
const STATUS_CODES = [
  { value: 200, label: '200 OK' },
  { value: 201, label: '201 Created' },
  { value: 204, label: '204 No Content' },
  { value: 400, label: '400 Bad Request' },
  { value: 401, label: '401 Unauthorized' },
  { value: 403, label: '403 Forbidden' },
  { value: 404, label: '404 Not Found' },
  { value: 500, label: '500 Internal Server Error' },
  { value: 502, label: '502 Bad Gateway' },
  { value: 503, label: '503 Service Unavailable' },
];

const PRESETS: Record<string, Partial<NetworkMock>> = {
  'api-success': {
    name: 'API Success',
    response: {
      status: 200,
      body: JSON.stringify({ success: true, data: {} }, null, 2),
      headers: {},
      contentType: 'json',
    },
  },
  'api-error': {
    name: 'API Error',
    response: {
      status: 500,
      body: JSON.stringify({ error: 'Internal server error' }, null, 2),
      headers: {},
      contentType: 'json',
    },
  },
  'auth-failure': {
    name: 'Auth Failure',
    pattern: '**/auth/**',
    response: {
      status: 401,
      body: JSON.stringify({ error: 'Unauthorized' }, null, 2),
      headers: {},
      contentType: 'json',
    },
  },
  'network-delay': {
    name: 'Network Delay',
    delay: 3000,
    response: {
      status: 200,
      body: JSON.stringify({ data: 'delayed response' }, null, 2),
      headers: {},
      contentType: 'json',
    },
  },
  'rate-limit': {
    name: 'Rate Limited',
    response: {
      status: 429,
      body: JSON.stringify({ error: 'Too many requests', retryAfter: 60 }, null, 2),
      headers: { 'Retry-After': '60' },
      contentType: 'json',
    },
  },
};

// ============================================
// Helper Functions
// ============================================

function generateId(): string {
  return `mock-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createEmptyMock(): NetworkMock {
  return {
    id: generateId(),
    name: 'New Mock',
    pattern: '**/api/**',
    method: 'ALL',
    response: {
      status: 200,
      body: '{}',
      headers: {},
      contentType: 'json',
    },
    delay: 0,
    enabled: true,
  };
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

// ============================================
// Sub-Components
// ============================================

interface MockEditorProps {
  mock: NetworkMock;
  onChange: (mock: NetworkMock) => void;
  onDelete: () => void;
  onDuplicate: () => void;
}

function MockEditor({ mock, onChange, onDelete, onDuplicate }: MockEditorProps) {
  const [showConditions, setShowConditions] = useState(false);
  const [showHeaders, setShowHeaders] = useState(false);

  const updateField = useCallback(
    <K extends keyof NetworkMock>(key: K, value: NetworkMock[K]) => {
      onChange({ ...mock, [key]: value });
    },
    [mock, onChange]
  );

  const updateResponse = useCallback(
    <K extends keyof MockResponse>(key: K, value: MockResponse[K]) => {
      onChange({
        ...mock,
        response: { ...mock.response, [key]: value },
      });
    },
    [mock, onChange]
  );

  return (
    <div className="bg-zinc-800/50 rounded-lg border border-zinc-700/50 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-zinc-700/50 bg-zinc-800">
        <div className="flex items-center gap-3">
          <button
            onClick={() => updateField('enabled', !mock.enabled)}
            className={cn(
              'w-8 h-5 rounded-full transition-colors relative',
              mock.enabled ? 'bg-emerald-500' : 'bg-zinc-600'
            )}
          >
            <span
              className={cn(
                'absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all',
                mock.enabled ? 'left-3.5' : 'left-0.5'
              )}
            />
          </button>
          <input
            type="text"
            value={mock.name}
            onChange={(e) => updateField('name', e.target.value)}
            className="bg-transparent text-sm font-medium text-zinc-100 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onDuplicate}
            className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-700 rounded"
            title="Duplicate"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          </button>
          <button
            onClick={onDelete}
            className="p-1.5 text-zinc-400 hover:text-red-400 hover:bg-zinc-700 rounded"
            title="Delete"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-3 space-y-4">
        {/* URL Pattern & Method */}
        <div className="flex gap-2">
          <select
            value={mock.method}
            onChange={(e) => updateField('method', e.target.value as NetworkMock['method'])}
            className="bg-zinc-700 border border-zinc-600 rounded px-2 py-1.5 text-sm text-zinc-200"
          >
            {HTTP_METHODS.map((method) => (
              <option key={method} value={method}>{method}</option>
            ))}
          </select>
          <input
            type="text"
            value={mock.pattern}
            onChange={(e) => updateField('pattern', e.target.value)}
            placeholder="**/api/endpoint"
            className="flex-1 bg-zinc-700 border border-zinc-600 rounded px-3 py-1.5 text-sm text-zinc-200 placeholder:text-zinc-500 font-mono"
          />
        </div>

        {/* Response Status & Delay */}
        <div className="flex gap-2">
          <select
            value={mock.response.status}
            onChange={(e) => updateResponse('status', Number(e.target.value))}
            className="bg-zinc-700 border border-zinc-600 rounded px-2 py-1.5 text-sm text-zinc-200"
          >
            {STATUS_CODES.map((code) => (
              <option key={code.value} value={code.value}>{code.label}</option>
            ))}
          </select>
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-400">Delay:</span>
            <input
              type="number"
              value={mock.delay}
              onChange={(e) => updateField('delay', Number(e.target.value))}
              min={0}
              step={100}
              className="w-20 bg-zinc-700 border border-zinc-600 rounded px-2 py-1.5 text-sm text-zinc-200"
            />
            <span className="text-xs text-zinc-500">ms</span>
          </div>
          <select
            value={mock.response.contentType}
            onChange={(e) => updateResponse('contentType', e.target.value as MockResponse['contentType'])}
            className="bg-zinc-700 border border-zinc-600 rounded px-2 py-1.5 text-sm text-zinc-200"
          >
            <option value="json">JSON</option>
            <option value="text">Text</option>
            <option value="html">HTML</option>
            <option value="blob">Blob</option>
          </select>
        </div>

        {/* Response Body */}
        <div>
          <label className="block text-xs text-zinc-400 mb-1">Response Body</label>
          <textarea
            value={mock.response.body}
            onChange={(e) => updateResponse('body', e.target.value)}
            rows={4}
            className="w-full bg-zinc-900 border border-zinc-600 rounded px-3 py-2 text-sm text-zinc-200 font-mono resize-none"
            placeholder="{}"
          />
        </div>

        {/* Headers Toggle */}
        <div>
          <button
            onClick={() => setShowHeaders(!showHeaders)}
            className="flex items-center gap-2 text-xs text-zinc-400 hover:text-zinc-200"
          >
            <svg
              className={cn('w-3 h-3 transition-transform', showHeaders && 'rotate-90')}
              fill="currentColor" viewBox="0 0 20 20"
            >
              <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" />
            </svg>
            Response Headers
          </button>
          {showHeaders && (
            <div className="mt-2 space-y-2">
              {Object.entries(mock.response.headers).map(([key, value]) => (
                <div key={key} className="flex gap-2">
                  <input
                    type="text"
                    value={key}
                    readOnly
                    className="w-1/3 bg-zinc-700 border border-zinc-600 rounded px-2 py-1 text-xs text-zinc-300 font-mono"
                  />
                  <input
                    type="text"
                    value={value}
                    onChange={(e) => {
                      const newHeaders = { ...mock.response.headers, [key]: e.target.value };
                      updateResponse('headers', newHeaders);
                    }}
                    className="flex-1 bg-zinc-700 border border-zinc-600 rounded px-2 py-1 text-xs text-zinc-300 font-mono"
                  />
                  <button
                    onClick={() => {
                      const newHeaders = { ...mock.response.headers };
                      delete newHeaders[key];
                      updateResponse('headers', newHeaders);
                    }}
                    className="px-2 text-zinc-400 hover:text-red-400"
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                onClick={() => {
                  const newHeaders = { ...mock.response.headers, 'X-Custom-Header': '' };
                  updateResponse('headers', newHeaders);
                }}
                className="text-xs text-blue-400 hover:text-blue-300"
              >
                + Add Header
              </button>
            </div>
          )}
        </div>

        {/* Conditions Toggle */}
        <div>
          <button
            onClick={() => setShowConditions(!showConditions)}
            className="flex items-center gap-2 text-xs text-zinc-400 hover:text-zinc-200"
          >
            <svg
              className={cn('w-3 h-3 transition-transform', showConditions && 'rotate-90')}
              fill="currentColor" viewBox="0 0 20 20"
            >
              <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" />
            </svg>
            Conditions ({mock.conditions?.length || 0})
          </button>
          {showConditions && (
            <div className="mt-2 space-y-2">
              {mock.conditions?.map((condition, idx) => (
                <div key={idx} className="flex gap-2 items-center">
                  <select
                    value={condition.type}
                    onChange={(e) => {
                      const newConditions = [...(mock.conditions || [])];
                      newConditions[idx] = { ...condition, type: e.target.value as MockCondition['type'] };
                      updateField('conditions', newConditions);
                    }}
                    className="bg-zinc-700 border border-zinc-600 rounded px-2 py-1 text-xs text-zinc-300"
                  >
                    <option value="query">Query</option>
                    <option value="header">Header</option>
                    <option value="body">Body</option>
                  </select>
                  <input
                    type="text"
                    value={condition.key}
                    onChange={(e) => {
                      const newConditions = [...(mock.conditions || [])];
                      newConditions[idx] = { ...condition, key: e.target.value };
                      updateField('conditions', newConditions);
                    }}
                    placeholder="key"
                    className="w-24 bg-zinc-700 border border-zinc-600 rounded px-2 py-1 text-xs text-zinc-300 font-mono"
                  />
                  <select
                    value={condition.operator}
                    onChange={(e) => {
                      const newConditions = [...(mock.conditions || [])];
                      newConditions[idx] = { ...condition, operator: e.target.value as MockCondition['operator'] };
                      updateField('conditions', newConditions);
                    }}
                    className="bg-zinc-700 border border-zinc-600 rounded px-2 py-1 text-xs text-zinc-300"
                  >
                    <option value="equals">equals</option>
                    <option value="contains">contains</option>
                    <option value="matches">matches</option>
                  </select>
                  <input
                    type="text"
                    value={condition.value}
                    onChange={(e) => {
                      const newConditions = [...(mock.conditions || [])];
                      newConditions[idx] = { ...condition, value: e.target.value };
                      updateField('conditions', newConditions);
                    }}
                    placeholder="value"
                    className="flex-1 bg-zinc-700 border border-zinc-600 rounded px-2 py-1 text-xs text-zinc-300 font-mono"
                  />
                  <button
                    onClick={() => {
                      const newConditions = mock.conditions?.filter((_, i) => i !== idx);
                      updateField('conditions', newConditions);
                    }}
                    className="px-2 text-zinc-400 hover:text-red-400"
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                onClick={() => {
                  const newConditions = [
                    ...(mock.conditions || []),
                    { type: 'query' as const, key: '', operator: 'equals' as const, value: '' },
                  ];
                  updateField('conditions', newConditions);
                }}
                className="text-xs text-blue-400 hover:text-blue-300"
              >
                + Add Condition
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface NetworkLogItemProps {
  log: NetworkLog;
  mockName?: string;
}

function NetworkLogItem({ log, mockName }: NetworkLogItemProps) {
  const statusColor = log.status >= 500
    ? 'text-red-400'
    : log.status >= 400
    ? 'text-amber-400'
    : 'text-emerald-400';

  return (
    <div className={cn(
      'flex items-center gap-3 px-3 py-2 text-xs border-b border-zinc-800',
      log.mocked && 'bg-blue-500/5'
    )}>
      <span className={cn('font-mono w-8', statusColor)}>{log.status}</span>
      <span className="font-mono text-zinc-400 w-12 text-right">{log.method}</span>
      <span className="flex-1 text-zinc-300 truncate font-mono">{log.url}</span>
      <span className="text-zinc-500 w-16 text-right">{log.duration}ms</span>
      <span className="text-zinc-500 w-16 text-right">{formatBytes(log.size)}</span>
      {log.mocked && (
        <span className="px-1.5 py-0.5 bg-blue-500/20 text-blue-400 rounded text-[10px]">
          {mockName || 'mocked'}
        </span>
      )}
    </div>
  );
}

// ============================================
// Main Component
// ============================================

export function NetworkMockingPanel({
  className,
  mocks,
  onMocksChange,
  networkLogs = [],
  isRecording = false,
}: NetworkMockingPanelProps) {
  const [activeTab, setActiveTab] = useState<'mocks' | 'logs' | 'presets'>('mocks');
  const [searchQuery, setSearchQuery] = useState('');

  // Filter mocks by search
  const filteredMocks = useMemo(() => {
    if (!searchQuery) return mocks;
    const query = searchQuery.toLowerCase();
    return mocks.filter(
      (m) =>
        m.name.toLowerCase().includes(query) ||
        m.pattern.toLowerCase().includes(query)
    );
  }, [mocks, searchQuery]);

  // Filter logs by search
  const filteredLogs = useMemo(() => {
    if (!searchQuery) return networkLogs;
    const query = searchQuery.toLowerCase();
    return networkLogs.filter((l) => l.url.toLowerCase().includes(query));
  }, [networkLogs, searchQuery]);

  const handleAddMock = useCallback(() => {
    onMocksChange([...mocks, createEmptyMock()]);
  }, [mocks, onMocksChange]);

  const handleUpdateMock = useCallback(
    (id: string, updated: NetworkMock) => {
      onMocksChange(mocks.map((m) => (m.id === id ? updated : m)));
    },
    [mocks, onMocksChange]
  );

  const handleDeleteMock = useCallback(
    (id: string) => {
      onMocksChange(mocks.filter((m) => m.id !== id));
    },
    [mocks, onMocksChange]
  );

  const handleDuplicateMock = useCallback(
    (mock: NetworkMock) => {
      const duplicate: NetworkMock = {
        ...mock,
        id: generateId(),
        name: `${mock.name} (copy)`,
      };
      onMocksChange([...mocks, duplicate]);
    },
    [mocks, onMocksChange]
  );

  const handleApplyPreset = useCallback(
    (presetKey: string) => {
      const preset = PRESETS[presetKey];
      if (!preset) return;

      const newMock: NetworkMock = {
        ...createEmptyMock(),
        ...preset,
        response: {
          ...createEmptyMock().response,
          ...preset.response,
        },
      };
      onMocksChange([...mocks, newMock]);
    },
    [mocks, onMocksChange]
  );

  const handleToggleAll = useCallback(
    (enabled: boolean) => {
      onMocksChange(mocks.map((m) => ({ ...m, enabled })));
    },
    [mocks, onMocksChange]
  );

  const handleClearAll = useCallback(() => {
    if (confirm('Are you sure you want to clear all mocks?')) {
      onMocksChange([]);
    }
  }, [onMocksChange]);

  const enabledCount = mocks.filter((m) => m.enabled).length;

  return (
    <div className={cn('flex flex-col h-full bg-zinc-900 text-zinc-100', className)}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
        <div className="flex items-center gap-3">
          <h3 className="text-sm font-semibold">Network Mocking</h3>
          {isRecording && (
            <span className="flex items-center gap-1.5 px-2 py-0.5 bg-red-500/20 text-red-400 rounded text-xs">
              <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
              Recording
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-500">
            {enabledCount}/{mocks.length} active
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 px-4 py-2 border-b border-zinc-800 bg-zinc-800/50">
        {(['mocks', 'logs', 'presets'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded transition-colors',
              activeTab === tab
                ? 'bg-zinc-700 text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            )}
          >
            {tab === 'mocks' && `Mocks (${mocks.length})`}
            {tab === 'logs' && `Logs (${networkLogs.length})`}
            {tab === 'presets' && 'Presets'}
          </button>
        ))}
        <div className="flex-1" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search..."
          className="w-40 bg-zinc-700 border border-zinc-600 rounded px-2 py-1 text-xs text-zinc-200 placeholder:text-zinc-500"
        />
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {/* Mocks Tab */}
        {activeTab === 'mocks' && (
          <div className="p-4 space-y-3">
            {/* Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleAddMock}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium rounded"
              >
                + Add Mock
              </button>
              <button
                onClick={() => handleToggleAll(true)}
                className="px-3 py-1.5 bg-zinc-700 hover:bg-zinc-600 text-zinc-200 text-xs rounded"
              >
                Enable All
              </button>
              <button
                onClick={() => handleToggleAll(false)}
                className="px-3 py-1.5 bg-zinc-700 hover:bg-zinc-600 text-zinc-200 text-xs rounded"
              >
                Disable All
              </button>
              <div className="flex-1" />
              <button
                onClick={handleClearAll}
                className="px-3 py-1.5 text-red-400 hover:text-red-300 text-xs"
              >
                Clear All
              </button>
            </div>

            {/* Mock List */}
            {filteredMocks.length === 0 ? (
              <div className="text-center py-12 text-zinc-500">
                <p className="text-sm">No mocks configured</p>
                <p className="text-xs mt-1">Add a mock or apply a preset to get started</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredMocks.map((mock) => (
                  <MockEditor
                    key={mock.id}
                    mock={mock}
                    onChange={(updated) => handleUpdateMock(mock.id, updated)}
                    onDelete={() => handleDeleteMock(mock.id)}
                    onDuplicate={() => handleDuplicateMock(mock)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Logs Tab */}
        {activeTab === 'logs' && (
          <div className="divide-y divide-zinc-800">
            {filteredLogs.length === 0 ? (
              <div className="text-center py-12 text-zinc-500">
                <p className="text-sm">No network requests logged</p>
                <p className="text-xs mt-1">
                  {isRecording ? 'Requests will appear here as you record' : 'Start recording to capture requests'}
                </p>
              </div>
            ) : (
              filteredLogs.map((log) => (
                <NetworkLogItem
                  key={log.id}
                  log={log}
                  mockName={mocks.find((m) => m.id === log.mockId)?.name}
                />
              ))
            )}
          </div>
        )}

        {/* Presets Tab */}
        {activeTab === 'presets' && (
          <div className="p-4 grid grid-cols-2 gap-3">
            {Object.entries(PRESETS).map(([key, preset]) => (
              <button
                key={key}
                onClick={() => handleApplyPreset(key)}
                className="p-4 bg-zinc-800 hover:bg-zinc-700 rounded-lg border border-zinc-700/50 text-left transition-colors"
              >
                <h4 className="text-sm font-medium text-zinc-100">{preset.name}</h4>
                <p className="text-xs text-zinc-400 mt-1">
                  {preset.response?.status && `Status: ${preset.response.status}`}
                  {preset.delay ? ` • Delay: ${preset.delay}ms` : ''}
                </p>
                {preset.pattern && (
                  <p className="text-xs text-zinc-500 mt-1 font-mono truncate">{preset.pattern}</p>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2 border-t border-zinc-800 bg-zinc-800/50">
        <p className="text-[10px] text-zinc-500">
          Mocks intercept matching requests and return configured responses. Use glob patterns like **&#47;api&#47;** for URL matching.
        </p>
      </div>
    </div>
  );
}

export default NetworkMockingPanel;
