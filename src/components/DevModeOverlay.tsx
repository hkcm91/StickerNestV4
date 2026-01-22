/**
 * StickerNest - Dev Mode Overlay
 * A developer tools panel for debugging and admin features
 * Only visible when signed in as dev admin
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useCanvasStore } from '../state/useCanvasStore';
import { useCanvasEntityStore } from '../state/useCanvasEntityStore';
import { useThemeStore } from '../state/useThemeStore';
import { DevIcon, DEV_USER_EMAIL } from '../modules/auth/AuthProviders';
import {
  X,
  ChevronDown,
  ChevronRight,
  Trash2,
  RefreshCw,
  Download,
  Upload,
  Copy,
  Check,
  Bug,
  Database,
  Palette,
  Layers,
  Zap,
  Eye,
  EyeOff,
  Terminal,
  Settings,
  Activity,
} from 'lucide-react';

interface DevModeOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

interface LogEntry {
  timestamp: Date;
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
  data?: unknown;
}

export const DevModeOverlay: React.FC<DevModeOverlayProps> = ({ isOpen, onClose }) => {
  const { user, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState<'info' | 'state' | 'actions' | 'logs' | 'performance'>('info');
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['user', 'canvas']));
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [performanceData, setPerformanceData] = useState<{
    fps: number;
    memory: number;
    renderTime: number;
  }>({ fps: 0, memory: 0, renderTime: 0 });

  // Get store states
  const canvasStore = useCanvasStore();
  const entityStore = useCanvasEntityStore();
  const themeStore = useThemeStore();

  // Only render if user is in dev mode
  const isDevMode = user?.isDevMode || user?.email === DEV_USER_EMAIL;

  // Intercept console logs
  useEffect(() => {
    if (!isOpen) return;

    const originalConsoleLog = console.log;
    const originalConsoleWarn = console.warn;
    const originalConsoleError = console.error;

    const addLog = (level: LogEntry['level'], ...args: unknown[]) => {
      const message = args.map(arg =>
        typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
      ).join(' ');

      setLogs(prev => [...prev.slice(-99), {
        timestamp: new Date(),
        level,
        message: message.substring(0, 500),
        data: args.length === 1 ? args[0] : args,
      }]);
    };

    console.log = (...args) => {
      originalConsoleLog.apply(console, args);
      addLog('info', ...args);
    };
    console.warn = (...args) => {
      originalConsoleWarn.apply(console, args);
      addLog('warn', ...args);
    };
    console.error = (...args) => {
      originalConsoleError.apply(console, args);
      addLog('error', ...args);
    };

    return () => {
      console.log = originalConsoleLog;
      console.warn = originalConsoleWarn;
      console.error = originalConsoleError;
    };
  }, [isOpen]);

  // Performance monitoring
  useEffect(() => {
    if (!isOpen || activeTab !== 'performance') return;

    let frameCount = 0;
    let lastTime = performance.now();
    let animationId: number;

    const measurePerformance = () => {
      frameCount++;
      const currentTime = performance.now();

      if (currentTime - lastTime >= 1000) {
        const fps = Math.round(frameCount * 1000 / (currentTime - lastTime));
        const memory = (performance as any).memory?.usedJSHeapSize
          ? Math.round((performance as any).memory.usedJSHeapSize / 1024 / 1024)
          : 0;

        setPerformanceData(prev => ({
          fps,
          memory,
          renderTime: prev.renderTime,
        }));

        frameCount = 0;
        lastTime = currentTime;
      }

      animationId = requestAnimationFrame(measurePerformance);
    };

    animationId = requestAnimationFrame(measurePerformance);
    return () => cancelAnimationFrame(animationId);
  }, [isOpen, activeTab]);

  const toggleSection = (section: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(section)) {
        next.delete(section);
      } else {
        next.add(section);
      }
      return next;
    });
  };

  const copyToClipboard = useCallback(async (text: string, key: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  }, []);

  const exportState = useCallback(() => {
    const state = {
      canvas: canvasStore,
      entities: entityStore,
      theme: themeStore,
      user,
      timestamp: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stickernest-state-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [canvasStore, entityStore, themeStore, user]);

  const clearLocalStorage = useCallback(() => {
    if (confirm('Clear all localStorage data? This will sign you out and reset all settings.')) {
      localStorage.clear();
      window.location.reload();
    }
  }, []);

  const clearCanvasEntities = useCallback(() => {
    if (confirm('Clear all widgets and stickers from canvas?')) {
      entityStore.clearAll?.();
    }
  }, [entityStore]);

  if (!isOpen || !isDevMode) return null;

  const renderStateValue = (value: unknown, depth = 0): React.ReactNode => {
    if (depth > 3) return <span style={styles.truncated}>...</span>;

    if (value === null) return <span style={styles.null}>null</span>;
    if (value === undefined) return <span style={styles.undefined}>undefined</span>;
    if (typeof value === 'boolean') return <span style={styles.boolean}>{String(value)}</span>;
    if (typeof value === 'number') return <span style={styles.number}>{value}</span>;
    if (typeof value === 'string') return <span style={styles.string}>"{value.substring(0, 100)}{value.length > 100 ? '...' : ''}"</span>;
    if (typeof value === 'function') return <span style={styles.function}>[Function]</span>;

    if (Array.isArray(value)) {
      if (value.length === 0) return <span style={styles.bracket}>[]</span>;
      return <span style={styles.bracket}>[{value.length} items]</span>;
    }

    if (typeof value === 'object') {
      const keys = Object.keys(value);
      if (keys.length === 0) return <span style={styles.bracket}>{'{}'}</span>;
      return <span style={styles.bracket}>{'{'}...{'}'}</span>;
    }

    return String(value);
  };

  const renderSection = (title: string, data: Record<string, unknown>, key: string) => {
    const isExpanded = expandedSections.has(key);
    return (
      <div key={key} style={styles.section}>
        <button onClick={() => toggleSection(key)} style={styles.sectionHeader}>
          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <span>{title}</span>
          <span style={styles.sectionCount}>{Object.keys(data).length} keys</span>
        </button>
        {isExpanded && (
          <div style={styles.sectionContent}>
            {Object.entries(data).slice(0, 20).map(([k, v]) => (
              <div key={k} style={styles.stateRow}>
                <span style={styles.stateKey}>{k}:</span>
                {renderStateValue(v)}
                <button
                  onClick={() => copyToClipboard(JSON.stringify(v, null, 2), k)}
                  style={styles.copyBtn}
                  title="Copy value"
                >
                  {copied === k ? <Check size={12} /> : <Copy size={12} />}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={styles.overlay}>
      <div style={styles.panel}>
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.headerTitle}>
            <DevIcon size={20} />
            <span>Dev Tools</span>
            <span style={styles.badge}>ADMIN</span>
          </div>
          <button onClick={onClose} style={styles.closeBtn}>
            <X size={18} />
          </button>
        </div>

        {/* Tabs */}
        <div style={styles.tabs}>
          {[
            { id: 'info', icon: Bug, label: 'Info' },
            { id: 'state', icon: Database, label: 'State' },
            { id: 'actions', icon: Zap, label: 'Actions' },
            { id: 'logs', icon: Terminal, label: 'Logs' },
            { id: 'performance', icon: Activity, label: 'Perf' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              style={{
                ...styles.tab,
                ...(activeTab === tab.id ? styles.tabActive : {}),
              }}
            >
              <tab.icon size={14} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div style={styles.content}>
          {/* Info Tab */}
          {activeTab === 'info' && (
            <div style={styles.tabContent}>
              <div style={styles.infoGrid}>
                <div style={styles.infoCard}>
                  <div style={styles.infoLabel}>User</div>
                  <div style={styles.infoValue}>{user?.username || 'N/A'}</div>
                  <div style={styles.infoSub}>{user?.email}</div>
                </div>
                <div style={styles.infoCard}>
                  <div style={styles.infoLabel}>Role</div>
                  <div style={{...styles.infoValue, color: '#22c55e'}}>{user?.role || 'N/A'}</div>
                  <div style={styles.infoSub}>Dev Mode Active</div>
                </div>
                <div style={styles.infoCard}>
                  <div style={styles.infoLabel}>Environment</div>
                  <div style={styles.infoValue}>{import.meta.env.MODE}</div>
                  <div style={styles.infoSub}>{window.location.hostname}</div>
                </div>
                <div style={styles.infoCard}>
                  <div style={styles.infoLabel}>Build</div>
                  <div style={styles.infoValue}>{import.meta.env.VITE_APP_VERSION || 'dev'}</div>
                  <div style={styles.infoSub}>{new Date().toLocaleDateString()}</div>
                </div>
              </div>

              <div style={styles.envSection}>
                <h4 style={styles.envTitle}>Environment Variables</h4>
                <div style={styles.envList}>
                  {Object.entries(import.meta.env)
                    .filter(([k]) => k.startsWith('VITE_'))
                    .map(([k, v]) => (
                      <div key={k} style={styles.envRow}>
                        <span style={styles.envKey}>{k}</span>
                        <span style={styles.envValue}>
                          {String(v).substring(0, 30)}{String(v).length > 30 ? '...' : ''}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* State Tab */}
          {activeTab === 'state' && (
            <div style={styles.tabContent}>
              {renderSection('User', user as unknown as Record<string, unknown> || {}, 'user')}
              {renderSection('Canvas Store', {
                mode: canvasStore.mode,
                zoom: canvasStore.zoom,
                pan: canvasStore.pan,
                selectedIds: canvasStore.selectedIds,
              }, 'canvas')}
              {renderSection('Entity Store', {
                widgetCount: Object.keys(entityStore.widgets || {}).length,
                imageCount: Object.keys(entityStore.images || {}).length,
                stickerCount: Object.keys(entityStore.stickers || {}).length,
              }, 'entities')}
              {renderSection('Theme Store', {
                currentTheme: themeStore.currentTheme?.id,
                themeCount: themeStore.themes?.length,
              }, 'theme')}
            </div>
          )}

          {/* Actions Tab */}
          {activeTab === 'actions' && (
            <div style={styles.tabContent}>
              <div style={styles.actionGroup}>
                <h4 style={styles.actionGroupTitle}>
                  <Database size={14} /> Data
                </h4>
                <button onClick={exportState} style={styles.actionBtn}>
                  <Download size={14} /> Export State
                </button>
                <button onClick={clearCanvasEntities} style={styles.actionBtn}>
                  <Trash2 size={14} /> Clear Canvas
                </button>
                <button onClick={() => window.location.reload()} style={styles.actionBtn}>
                  <RefreshCw size={14} /> Reload Page
                </button>
              </div>

              <div style={styles.actionGroup}>
                <h4 style={styles.actionGroupTitle}>
                  <Settings size={14} /> Storage
                </h4>
                <button onClick={clearLocalStorage} style={{...styles.actionBtn, ...styles.dangerBtn}}>
                  <Trash2 size={14} /> Clear LocalStorage
                </button>
                <button onClick={() => {
                  sessionStorage.clear();
                  alert('SessionStorage cleared');
                }} style={styles.actionBtn}>
                  <Trash2 size={14} /> Clear SessionStorage
                </button>
              </div>

              <div style={styles.actionGroup}>
                <h4 style={styles.actionGroupTitle}>
                  <Palette size={14} /> Theme
                </h4>
                <button onClick={() => {
                  document.body.classList.toggle('debug-layout');
                }} style={styles.actionBtn}>
                  <Layers size={14} /> Toggle Layout Debug
                </button>
              </div>

              <div style={styles.actionGroup}>
                <h4 style={styles.actionGroupTitle}>
                  <Bug size={14} /> Auth
                </h4>
                <button onClick={() => signOut()} style={{...styles.actionBtn, ...styles.dangerBtn}}>
                  <X size={14} /> Sign Out
                </button>
              </div>
            </div>
          )}

          {/* Logs Tab */}
          {activeTab === 'logs' && (
            <div style={styles.tabContent}>
              <div style={styles.logsHeader}>
                <span>{logs.length} entries</span>
                <button onClick={() => setLogs([])} style={styles.clearLogsBtn}>
                  Clear
                </button>
              </div>
              <div style={styles.logsList}>
                {logs.length === 0 ? (
                  <div style={styles.emptyLogs}>No logs captured yet...</div>
                ) : (
                  logs.slice().reverse().map((log, i) => (
                    <div key={i} style={{
                      ...styles.logEntry,
                      borderLeftColor: log.level === 'error' ? '#ef4444'
                        : log.level === 'warn' ? '#f59e0b'
                        : '#22c55e',
                    }}>
                      <span style={styles.logTime}>
                        {log.timestamp.toLocaleTimeString()}
                      </span>
                      <span style={{
                        ...styles.logLevel,
                        color: log.level === 'error' ? '#ef4444'
                          : log.level === 'warn' ? '#f59e0b'
                          : '#94a3b8',
                      }}>
                        {log.level.toUpperCase()}
                      </span>
                      <span style={styles.logMessage}>{log.message}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Performance Tab */}
          {activeTab === 'performance' && (
            <div style={styles.tabContent}>
              <div style={styles.perfGrid}>
                <div style={styles.perfCard}>
                  <div style={styles.perfValue}>{performanceData.fps}</div>
                  <div style={styles.perfLabel}>FPS</div>
                </div>
                <div style={styles.perfCard}>
                  <div style={styles.perfValue}>{performanceData.memory || '?'}</div>
                  <div style={styles.perfLabel}>Memory (MB)</div>
                </div>
                <div style={styles.perfCard}>
                  <div style={styles.perfValue}>{Object.keys(entityStore.widgets || {}).length}</div>
                  <div style={styles.perfLabel}>Widgets</div>
                </div>
                <div style={styles.perfCard}>
                  <div style={styles.perfValue}>{document.querySelectorAll('*').length}</div>
                  <div style={styles.perfLabel}>DOM Nodes</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// STYLES
// ============================================================================

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    top: 0,
    right: 0,
    bottom: 0,
    width: 380,
    zIndex: 10001,
    pointerEvents: 'auto',
  },
  panel: {
    height: '100%',
    background: 'linear-gradient(180deg, rgba(10, 10, 25, 0.98) 0%, rgba(5, 5, 15, 0.99) 100%)',
    backdropFilter: 'blur(20px)',
    borderLeft: '1px solid rgba(34, 197, 94, 0.2)',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '-10px 0 40px rgba(0, 0, 0, 0.5)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 20px',
    borderBottom: '1px solid rgba(34, 197, 94, 0.2)',
    background: 'rgba(34, 197, 94, 0.05)',
  },
  headerTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    color: '#22c55e',
    fontSize: 16,
    fontWeight: 600,
  },
  badge: {
    fontSize: 10,
    fontWeight: 700,
    padding: '2px 6px',
    borderRadius: 4,
    background: 'rgba(34, 197, 94, 0.2)',
    color: '#22c55e',
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    color: '#94a3b8',
    cursor: 'pointer',
    padding: 4,
    borderRadius: 4,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabs: {
    display: 'flex',
    gap: 4,
    padding: '8px 12px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
  },
  tab: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: '8px 12px',
    background: 'transparent',
    border: 'none',
    borderRadius: 6,
    color: '#64748b',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  tabActive: {
    background: 'rgba(34, 197, 94, 0.1)',
    color: '#22c55e',
  },
  content: {
    flex: 1,
    overflow: 'auto',
  },
  tabContent: {
    padding: 16,
  },
  // Info tab
  infoGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 12,
    marginBottom: 20,
  },
  infoCard: {
    padding: 14,
    background: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 10,
    border: '1px solid rgba(255, 255, 255, 0.05)',
  },
  infoLabel: {
    fontSize: 11,
    color: '#64748b',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  infoValue: {
    fontSize: 16,
    fontWeight: 600,
    color: '#f1f5f9',
  },
  infoSub: {
    fontSize: 11,
    color: '#475569',
    marginTop: 2,
  },
  envSection: {
    marginTop: 16,
  },
  envTitle: {
    margin: '0 0 12px',
    fontSize: 12,
    fontWeight: 600,
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  envList: {
    background: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 8,
    padding: 8,
    fontFamily: 'monospace',
    fontSize: 11,
  },
  envRow: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '6px 8px',
    borderRadius: 4,
  },
  envKey: {
    color: '#22c55e',
  },
  envValue: {
    color: '#94a3b8',
  },
  // State tab
  section: {
    marginBottom: 8,
    background: 'rgba(255, 255, 255, 0.02)',
    borderRadius: 8,
    overflow: 'hidden',
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    padding: '10px 12px',
    background: 'none',
    border: 'none',
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    textAlign: 'left',
  },
  sectionCount: {
    marginLeft: 'auto',
    fontSize: 11,
    color: '#64748b',
  },
  sectionContent: {
    padding: '8px 12px 12px',
    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
  },
  stateRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '4px 0',
    fontSize: 12,
    fontFamily: 'monospace',
  },
  stateKey: {
    color: '#8b5cf6',
    minWidth: 80,
  },
  copyBtn: {
    marginLeft: 'auto',
    background: 'none',
    border: 'none',
    color: '#64748b',
    cursor: 'pointer',
    padding: 2,
    opacity: 0.5,
  },
  // Value types
  null: { color: '#f59e0b' },
  undefined: { color: '#64748b' },
  boolean: { color: '#3b82f6' },
  number: { color: '#22c55e' },
  string: { color: '#f472b6' },
  function: { color: '#64748b', fontStyle: 'italic' },
  bracket: { color: '#94a3b8' },
  truncated: { color: '#64748b', fontStyle: 'italic' },
  // Actions tab
  actionGroup: {
    marginBottom: 20,
  },
  actionGroupTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    margin: '0 0 12px',
    fontSize: 12,
    fontWeight: 600,
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  actionBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    padding: '10px 14px',
    marginBottom: 8,
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: 8,
    color: '#e2e8f0',
    fontSize: 13,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  dangerBtn: {
    borderColor: 'rgba(239, 68, 68, 0.3)',
    color: '#ef4444',
  },
  // Logs tab
  logsHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    fontSize: 12,
    color: '#64748b',
  },
  clearLogsBtn: {
    background: 'none',
    border: 'none',
    color: '#64748b',
    fontSize: 12,
    cursor: 'pointer',
    textDecoration: 'underline',
  },
  logsList: {
    background: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 8,
    maxHeight: 400,
    overflow: 'auto',
  },
  emptyLogs: {
    padding: 20,
    textAlign: 'center',
    color: '#475569',
    fontSize: 13,
  },
  logEntry: {
    display: 'flex',
    gap: 8,
    padding: '8px 12px',
    borderLeft: '3px solid',
    borderBottom: '1px solid rgba(255, 255, 255, 0.03)',
    fontSize: 11,
    fontFamily: 'monospace',
  },
  logTime: {
    color: '#475569',
    whiteSpace: 'nowrap',
  },
  logLevel: {
    fontWeight: 600,
    minWidth: 45,
  },
  logMessage: {
    color: '#94a3b8',
    wordBreak: 'break-word',
    flex: 1,
  },
  // Performance tab
  perfGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 12,
  },
  perfCard: {
    padding: 20,
    background: 'rgba(34, 197, 94, 0.05)',
    borderRadius: 12,
    border: '1px solid rgba(34, 197, 94, 0.1)',
    textAlign: 'center',
  },
  perfValue: {
    fontSize: 32,
    fontWeight: 700,
    color: '#22c55e',
  },
  perfLabel: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4,
  },
};

export default DevModeOverlay;
