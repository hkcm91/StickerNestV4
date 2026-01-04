/**
 * StickerNest - VR Debug Panel
 *
 * Shows debug logs directly in VR space so you can see what's happening
 * without needing browser dev tools on your headset.
 */

import React, { useState, useEffect, useRef } from 'react';
import { Text } from '@react-three/drei';
import { useXR } from '@react-three/xr';

interface LogEntry {
  id: number;
  type: 'log' | 'warn' | 'error' | 'info';
  message: string;
  timestamp: number;
}

const MAX_LOGS = 12;
const MAX_PERSISTED_LOGS = 200; // Keep more in localStorage
let logId = 0;

// Global log storage
const logEntries: LogEntry[] = [];
const persistedLogs: LogEntry[] = [];
const listeners: Set<() => void> = new Set();

// Load persisted logs on startup
try {
  const saved = localStorage.getItem('vr-debug-logs');
  if (saved) {
    const parsed = JSON.parse(saved);
    persistedLogs.push(...parsed);
    logId = Math.max(0, ...persistedLogs.map(l => l.id)) + 1;
  }
} catch {
  // Ignore parse errors
}

function addLog(type: LogEntry['type'], message: string) {
  const entry: LogEntry = {
    id: logId++,
    type,
    message: message.substring(0, 200), // Allow longer messages for persistence
    timestamp: Date.now(),
  };

  // Add to display list (truncated)
  logEntries.unshift({
    ...entry,
    message: entry.message.substring(0, 80),
  });

  // Add to persisted list (full message)
  persistedLogs.unshift(entry);

  // Keep display list small
  while (logEntries.length > MAX_LOGS) {
    logEntries.pop();
  }

  // Keep persisted list manageable
  while (persistedLogs.length > MAX_PERSISTED_LOGS) {
    persistedLogs.pop();
  }

  // Save to localStorage
  try {
    localStorage.setItem('vr-debug-logs', JSON.stringify(persistedLogs));
  } catch {
    // Ignore storage errors
  }

  // Notify listeners
  listeners.forEach(fn => fn());
}

// Auto-send logs to dpaste.org for remote access (no auth needed)
let lastPasteUrl: string | null = null;

async function sendLogsRemote(): Promise<string | null> {
  try {
    const text = persistedLogs.map(log => {
      const time = new Date(log.timestamp).toISOString();
      return `[${time}] [${log.type.toUpperCase()}] ${log.message}`;
    }).join('\n');

    const formData = new FormData();
    formData.append('content', `StickerNest VR Debug Logs\n${'='.repeat(40)}\n${text}`);
    formData.append('syntax', 'text');
    formData.append('expiry_days', '7');

    const res = await fetch('https://dpaste.org/api/', {
      method: 'POST',
      body: formData,
    });

    if (res.ok) {
      const url = await res.text();
      lastPasteUrl = url.trim();
      console.log('[VRDebugPanel] Logs uploaded to:', lastPasteUrl);
      addLog('info', `LOGS SENT: ${lastPasteUrl}`);
      return lastPasteUrl;
    }
  } catch (e) {
    console.error('[VRDebugPanel] Failed to send logs:', e);
  }
  return null;
}

// Send logs every 30 seconds if there are new ones
let lastSentCount = 0;
setInterval(() => {
  if (persistedLogs.length > lastSentCount + 5) { // Only send if 5+ new logs
    lastSentCount = persistedLogs.length;
    sendLogsRemote();
  }
}, 30000);

// Export functions for console access
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).vrDebugLogs = {
    get: () => persistedLogs,
    dump: () => {
      console.log('=== VR DEBUG LOGS ===');
      persistedLogs.forEach(log => {
        const time = new Date(log.timestamp).toISOString();
        console.log(`[${time}] [${log.type.toUpperCase()}] ${log.message}`);
      });
      return `${persistedLogs.length} logs dumped`;
    },
    clear: () => {
      persistedLogs.length = 0;
      logEntries.length = 0;
      localStorage.removeItem('vr-debug-logs');
      return 'Logs cleared';
    },
    copy: () => {
      const text = persistedLogs.map(log => {
        const time = new Date(log.timestamp).toISOString();
        return `[${time}] [${log.type.toUpperCase()}] ${log.message}`;
      }).join('\n');
      navigator.clipboard?.writeText(text);
      return 'Logs copied to clipboard';
    },
    send: sendLogsRemote,
  };
  console.log('[VRDebugPanel] Debug logs available: window.vrDebugLogs.dump() / .copy() / .clear() / .send()');
}

// Override console methods to capture logs
const originalConsole = {
  log: console.log,
  warn: console.warn,
  error: console.error,
  info: console.info,
};

let isHooked = false;

function hookConsole() {
  if (isHooked) return;
  isHooked = true;

  console.log = (...args) => {
    originalConsole.log(...args);
    addLog('log', args.map(a => String(a)).join(' '));
  };

  console.warn = (...args) => {
    originalConsole.warn(...args);
    addLog('warn', args.map(a => String(a)).join(' '));
  };

  console.error = (...args) => {
    originalConsole.error(...args);
    addLog('error', args.map(a => String(a)).join(' '));
  };

  console.info = (...args) => {
    originalConsole.info(...args);
    addLog('info', args.map(a => String(a)).join(' '));
  };
}

function useLogEntries() {
  const [, forceUpdate] = useState({});

  useEffect(() => {
    const update = () => forceUpdate({});
    listeners.add(update);
    return () => { listeners.delete(update); };
  }, []);

  return logEntries;
}

interface VRDebugPanelProps {
  /** Whether to show the debug panel */
  enabled?: boolean;
  /** Position in 3D space */
  position?: [number, number, number];
}

export function VRDebugPanel({
  enabled = true,
  position = [-1.5, 1.6, -1.5],
}: VRDebugPanelProps) {
  const session = useXR((s) => s.session);
  const logs = useLogEntries();

  // Hook console when component mounts
  useEffect(() => {
    if (enabled) {
      hookConsole();
      addLog('info', 'VR Debug Panel active');
    }
  }, [enabled]);

  // Track session state for debugging
  useEffect(() => {
    addLog('info', `Session: ${session ? 'ACTIVE' : 'null'}`);
  }, [session]);

  // CHANGED: Show panel even without session for debugging purposes
  // This helps us see what's happening when session state is glitchy
  if (!enabled) return null;

  // If no session, still show but with warning
  const hasSession = !!session;

  const getColor = (type: LogEntry['type']) => {
    switch (type) {
      case 'error': return '#ef4444';
      case 'warn': return '#f59e0b';
      case 'info': return '#3b82f6';
      default: return '#ffffff';
    }
  };

  return (
    <group position={position} rotation={[0, Math.PI / 6, 0]}>
      {/* Background panel */}
      <mesh position={[0, 0, -0.01]}>
        <planeGeometry args={[0.8, 0.6]} />
        <meshBasicMaterial color="#0a0a0f" transparent opacity={0.95} />
      </mesh>

      {/* Border */}
      <mesh position={[0, 0, -0.005]}>
        <planeGeometry args={[0.82, 0.62]} />
        <meshBasicMaterial color="#6366f1" transparent opacity={0.5} />
      </mesh>

      {/* Title with session status */}
      <Text
        position={[0, 0.25, 0]}
        fontSize={0.03}
        color={hasSession ? '#8b5cf6' : '#ef4444'}
        anchorX="center"
        anchorY="middle"
        font={undefined}
      >
        Debug {hasSession ? '🟢' : '🔴 NO SESSION'}
      </Text>

      {/* Log entries */}
      {logs.map((log, index) => (
        <Text
          key={log.id}
          position={[0, 0.18 - index * 0.035, 0]}
          fontSize={0.018}
          color={getColor(log.type)}
          anchorX="center"
          anchorY="middle"
          maxWidth={0.75}
          font={undefined}
        >
          {log.message}
        </Text>
      ))}

      {logs.length === 0 && (
        <Text
          position={[0, 0, 0]}
          fontSize={0.02}
          color="#666"
          anchorX="center"
          anchorY="middle"
          font={undefined}
        >
          No logs yet...
        </Text>
      )}
    </group>
  );
}

// Export function to manually add debug messages
export function vrLog(message: string) {
  addLog('log', message);
}

export function vrWarn(message: string) {
  addLog('warn', message);
}

export function vrError(message: string) {
  addLog('error', message);
}

export default VRDebugPanel;
