/**
 * StickerNest Widget Lab - Debug Console
 *
 * Bottom panel for real-time debugging with:
 * - Log stream with filtering
 * - Timeline with playback controls
 * - Quick inspector
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import type { WidgetLabSession, LogEntry, TimelineEventCategory } from '../../../types/widgetLabExtended';
import type { Pipeline, PipelineConnection } from '../../../types/domain';

// =============================================================================
// TYPES
// =============================================================================

export interface DebugConsoleProps {
  session: WidgetLabSession;
  logs: LogEntry[];
  onClear: () => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onPlay: () => void;
  onPause: () => void;
  onSeek: (time: number) => void;
  /** Active pipeline for connections display */
  pipeline?: Pipeline | null;
  /** Validation state for each connection */
  connectionValidation?: Map<string, ConnectionValidationState>;
  /** Callback when user selects a connection for inspection */
  onSelectConnection?: (connectionId: string | null) => void;
  /** Currently selected connection ID */
  selectedConnectionId?: string | null;
}

type ConsoleTab = 'log' | 'timeline' | 'inspector' | 'connections';

export interface ConnectionValidationState {
  valid: boolean;
  message?: string;
}

// =============================================================================
// COMPONENT
// =============================================================================

export const DebugConsole: React.FC<DebugConsoleProps> = ({
  session,
  logs,
  onClear,
  onStartRecording,
  onStopRecording,
  onPlay,
  onPause,
  onSeek,
  pipeline,
  connectionValidation,
  onSelectConnection,
  selectedConnectionId,
}) => {
  const [activeTab, setActiveTab] = useState<ConsoleTab>('log');
  const [filterSeverity, setFilterSeverity] = useState<Set<string>>(new Set(['info', 'warning', 'error']));
  const [searchQuery, setSearchQuery] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const logContainerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new logs come in
  useEffect(() => {
    if (autoScroll && logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logs, autoScroll]);

  // Filter logs
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      if (!filterSeverity.has(log.severity)) return false;
      if (searchQuery && !log.message.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    });
  }, [logs, filterSeverity, searchQuery]);

  const toggleSeverityFilter = (severity: string) => {
    setFilterSeverity(prev => {
      const next = new Set(prev);
      if (next.has(severity)) {
        next.delete(severity);
      } else {
        next.add(severity);
      }
      return next;
    });
  };

  const tabs: { id: ConsoleTab; label: string; icon: string }[] = [
    { id: 'log', label: 'Log', icon: 'terminal' },
    { id: 'timeline', label: 'Timeline', icon: 'clock' },
    { id: 'connections', label: 'Connections', icon: 'link' },
    { id: 'inspector', label: 'Inspector', icon: 'eye' },
  ];

  // Count connections by validation status
  const connectionCounts = useMemo(() => {
    if (!pipeline || !connectionValidation) {
      return { total: 0, valid: 0, invalid: 0, enabled: 0 };
    }
    let valid = 0;
    let invalid = 0;
    let enabled = 0;
    for (const conn of pipeline.connections) {
      const validation = connectionValidation.get(conn.id);
      if (validation?.valid === false) {
        invalid++;
      } else {
        valid++;
      }
      if (conn.enabled !== false) {
        enabled++;
      }
    }
    return { total: pipeline.connections.length, valid, invalid, enabled };
  }, [pipeline, connectionValidation]);

  const severityCounts = useMemo(() => ({
    info: logs.filter(l => l.severity === 'info').length,
    warning: logs.filter(l => l.severity === 'warning').length,
    error: logs.filter(l => l.severity === 'error').length,
  }), [logs]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '8px 12px',
        borderBottom: `1px solid ${theme.border}`,
      }}>
        {/* Tabs */}
        <div style={{ display: 'flex', gap: 2 }}>
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                padding: '4px 10px',
                background: activeTab === tab.id ? theme.accentPurpleMuted : 'transparent',
                border: 'none',
                borderRadius: 4,
                color: activeTab === tab.id ? theme.accentPurple : theme.text.tertiary,
                fontSize: 11,
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              <SNIcon name={tab.icon as any} size="xs" />
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ flex: 1 }} />

        {/* Severity Filters (for log tab) */}
        {activeTab === 'log' && (
          <div style={{ display: 'flex', gap: 4 }}>
            <SeverityFilter
              severity="info"
              count={severityCounts.info}
              active={filterSeverity.has('info')}
              onClick={() => toggleSeverityFilter('info')}
            />
            <SeverityFilter
              severity="warning"
              count={severityCounts.warning}
              active={filterSeverity.has('warning')}
              onClick={() => toggleSeverityFilter('warning')}
            />
            <SeverityFilter
              severity="error"
              count={severityCounts.error}
              active={filterSeverity.has('error')}
              onClick={() => toggleSeverityFilter('error')}
            />
          </div>
        )}

        {/* Recording Controls (for timeline tab) */}
        {activeTab === 'timeline' && (
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              onClick={session.timeline.recording ? onStopRecording : onStartRecording}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                padding: '4px 10px',
                background: session.timeline.recording ? 'rgba(239, 68, 68, 0.2)' : theme.bg.tertiary,
                border: `1px solid ${session.timeline.recording ? theme.error : theme.border}`,
                borderRadius: 4,
                color: session.timeline.recording ? theme.error : theme.text.secondary,
                fontSize: 11,
                cursor: 'pointer',
              }}
            >
              <div style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: session.timeline.recording ? theme.error : theme.text.tertiary,
              }} />
              {session.timeline.recording ? 'Stop' : 'Record'}
            </button>
          </div>
        )}

        {/* Search */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '4px 8px',
          background: theme.bg.tertiary,
          borderRadius: 4,
          width: 150,
        }}>
          <SNIcon name="search" size="xs" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: theme.text.primary,
              fontSize: 11,
            }}
          />
        </div>

        {/* Clear */}
        <button
          onClick={onClear}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 24,
            height: 24,
            padding: 0,
            background: 'transparent',
            border: 'none',
            color: theme.text.tertiary,
            cursor: 'pointer',
          }}
          title="Clear logs"
        >
          <SNIcon name="trash2" size="xs" />
        </button>
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflow: 'hidden' }}>
        {activeTab === 'log' && (
          <LogTabContent
            logs={filteredLogs}
            logContainerRef={logContainerRef}
            autoScroll={autoScroll}
            setAutoScroll={setAutoScroll}
          />
        )}
        {activeTab === 'timeline' && (
          <TimelineTabContent
            session={session}
            onPlay={onPlay}
            onPause={onPause}
            onSeek={onSeek}
          />
        )}
        {activeTab === 'connections' && (
          <ConnectionsTabContent
            pipeline={pipeline}
            connectionValidation={connectionValidation}
            selectedConnectionId={selectedConnectionId}
            onSelectConnection={onSelectConnection}
            searchQuery={searchQuery}
          />
        )}
        {activeTab === 'inspector' && (
          <InspectorTabContent session={session} />
        )}
      </div>
    </div>
  );
};

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

interface SeverityFilterProps {
  severity: string;
  count: number;
  active: boolean;
  onClick: () => void;
}

const SeverityFilter: React.FC<SeverityFilterProps> = ({ severity, count, active, onClick }) => {
  const colors: Record<string, string> = {
    info: theme.accent,
    warning: theme.warning,
    error: theme.error,
  };

  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        padding: '3px 8px',
        background: active ? `${colors[severity]}20` : 'transparent',
        border: `1px solid ${active ? colors[severity] : theme.border}`,
        borderRadius: 4,
        color: active ? colors[severity] : theme.text.tertiary,
        fontSize: 10,
        cursor: 'pointer',
        opacity: active ? 1 : 0.6,
      }}
    >
      <span style={{
        width: 6,
        height: 6,
        borderRadius: '50%',
        background: colors[severity],
      }} />
      {count}
    </button>
  );
};

interface LogTabContentProps {
  logs: LogEntry[];
  logContainerRef: React.RefObject<HTMLDivElement>;
  autoScroll: boolean;
  setAutoScroll: (value: boolean) => void;
}

const LogTabContent: React.FC<LogTabContentProps> = ({
  logs,
  logContainerRef,
  autoScroll,
  setAutoScroll,
}) => {
  const severityColors: Record<string, string> = {
    info: theme.accent,
    warning: theme.warning,
    error: theme.error,
  };

  const categoryIcons: Record<string, string> = {
    state: 'database',
    event: 'zap',
    binding: 'link',
    lifecycle: 'refresh-cw',
    validation: 'check-circle',
    user: 'user',
    system: 'cpu',
  };

  return (
    <div
      ref={logContainerRef}
      style={{
        height: '100%',
        overflow: 'auto',
        padding: 8,
        fontFamily: 'monospace',
        fontSize: 11,
      }}
      onScroll={(e) => {
        const target = e.currentTarget;
        const isAtBottom = target.scrollHeight - target.scrollTop <= target.clientHeight + 50;
        if (autoScroll !== isAtBottom) {
          setAutoScroll(isAtBottom);
        }
      }}
    >
      {logs.length === 0 ? (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          color: theme.text.tertiary,
        }}>
          <SNIcon name="terminal" size="lg" style={{ marginBottom: 8 }} />
          <span>No events logged</span>
        </div>
      ) : (
        logs.map(log => (
          <div
            key={log.id}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              padding: '4px 8px',
              borderRadius: 4,
              background: log.severity === 'error' ? 'rgba(239, 68, 68, 0.1)' : 'transparent',
            }}
          >
            {/* Timestamp */}
            <span style={{ color: theme.text.tertiary, flexShrink: 0 }}>
              {new Date(log.timestamp).toLocaleTimeString()}
            </span>

            {/* Severity */}
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: severityColors[log.severity],
                marginTop: 4,
                flexShrink: 0,
              }}
            />

            {/* Category Icon */}
            <SNIcon
              name={categoryIcons[log.category] as any || 'circle'}
              size="xs"
              style={{ color: theme.text.tertiary, flexShrink: 0, marginTop: 2 }}
            />

            {/* Source */}
            {log.sourceName && (
              <span style={{ color: theme.accentPurple, flexShrink: 0 }}>
                [{log.sourceName}]
              </span>
            )}

            {/* Message */}
            <span style={{ color: theme.text.primary, flex: 1 }}>
              {log.message}
            </span>
          </div>
        ))
      )}
    </div>
  );
};

interface TimelineTabContentProps {
  session: WidgetLabSession;
  onPlay: () => void;
  onPause: () => void;
  onSeek: (time: number) => void;
}

const TimelineTabContent: React.FC<TimelineTabContentProps> = ({
  session,
  onPlay,
  onPause,
  onSeek,
}) => {
  const { timeline } = session;
  const progress = timeline.duration > 0
    ? (timeline.currentTime / timeline.duration) * 100
    : 0;

  // Find events near the current time
  const currentEventIndex = useMemo(() => {
    if (timeline.events.length === 0) return -1;
    return timeline.events.findIndex(e => e.timestamp >= timeline.currentTime);
  }, [timeline.events, timeline.currentTime]);

  // Step to next/previous event
  const stepToEvent = (direction: 'prev' | 'next') => {
    if (timeline.events.length === 0) return;

    let targetIndex: number;
    if (direction === 'next') {
      targetIndex = currentEventIndex === -1
        ? 0
        : Math.min(currentEventIndex + 1, timeline.events.length - 1);
    } else {
      targetIndex = currentEventIndex <= 0
        ? 0
        : currentEventIndex - 1;
    }

    const targetEvent = timeline.events[targetIndex];
    if (targetEvent) {
      onSeek(targetEvent.timestamp);
    }
  };

  // Handle scrubber click
  const handleScrubberClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percentage = clickX / rect.width;
    const newTime = percentage * timeline.duration;
    onSeek(Math.max(0, Math.min(newTime, timeline.duration)));
  };

  return (
    <div style={{
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      padding: 12,
    }}>
      {/* Timeline visualization */}
      <div
        style={{
          flex: 1,
          background: theme.bg.tertiary,
          borderRadius: 8,
          position: 'relative',
          overflow: 'hidden',
          cursor: timeline.events.length > 0 ? 'pointer' : 'default',
        }}
        onClick={handleScrubberClick}
      >
        {/* Progress bar */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: `${progress}%`,
            background: 'rgba(139, 92, 246, 0.2)',
            pointerEvents: 'none',
          }}
        />

        {/* Events markers */}
        {timeline.events.map((event, i) => {
          const position = timeline.duration > 0
            ? (event.timestamp / timeline.duration) * 100
            : 0;
          const isAtCurrent = i === currentEventIndex;
          return (
            <div
              key={event.id}
              style={{
                position: 'absolute',
                left: `${position}%`,
                top: '10%',
                bottom: '10%',
                width: isAtCurrent ? 4 : 2,
                background: event.severity === 'error' ? theme.error :
                  event.severity === 'warning' ? theme.warning : theme.accentPurple,
                opacity: isAtCurrent ? 1 : 0.5,
                borderRadius: 1,
                transform: 'translateX(-50%)',
                transition: 'all 0.1s',
              }}
              title={`${formatTime(event.timestamp)} - ${event.type}`}
            />
          );
        })}

        {/* Playhead */}
        <div
          style={{
            position: 'absolute',
            left: `${progress}%`,
            top: 0,
            bottom: 0,
            width: 2,
            background: 'white',
            boxShadow: '0 0 8px rgba(255, 255, 255, 0.6)',
            transform: 'translateX(-50%)',
            pointerEvents: 'none',
          }}
        >
          {/* Handle */}
          <div style={{
            position: 'absolute',
            top: -4,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 10,
            height: 10,
            borderRadius: '50%',
            background: 'white',
            boxShadow: '0 0 4px rgba(0, 0, 0, 0.3)',
          }} />
        </div>

        {/* Empty state */}
        {timeline.events.length === 0 && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            color: theme.text.tertiary,
            fontSize: 12,
          }}>
            {timeline.recording ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: theme.error,
                  animation: 'pulse 1s infinite',
                }} />
                Recording...
              </span>
            ) : (
              'No events recorded. Click Record to start.'
            )}
          </div>
        )}
      </div>

      {/* Controls */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        marginTop: 12,
      }}>
        {/* Step backward */}
        <button
          onClick={() => stepToEvent('prev')}
          disabled={timeline.events.length === 0 || currentEventIndex <= 0}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 28,
            height: 28,
            padding: 0,
            background: theme.bg.tertiary,
            border: `1px solid ${theme.border}`,
            borderRadius: 4,
            color: theme.text.secondary,
            cursor: timeline.events.length === 0 ? 'not-allowed' : 'pointer',
            opacity: timeline.events.length === 0 || currentEventIndex <= 0 ? 0.5 : 1,
          }}
          title="Previous event"
        >
          <SNIcon name="skipBack" size="xs" />
        </button>

        {/* Play/Pause */}
        <button
          onClick={timeline.playing && !timeline.paused ? onPause : onPlay}
          disabled={timeline.events.length === 0}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 36,
            height: 36,
            padding: 0,
            background: theme.accentPurple,
            border: 'none',
            borderRadius: 6,
            color: 'white',
            cursor: timeline.events.length === 0 ? 'not-allowed' : 'pointer',
            opacity: timeline.events.length === 0 ? 0.5 : 1,
          }}
        >
          <SNIcon name={timeline.playing && !timeline.paused ? 'pause' : 'play'} size="sm" />
        </button>

        {/* Step forward */}
        <button
          onClick={() => stepToEvent('next')}
          disabled={timeline.events.length === 0 || currentEventIndex >= timeline.events.length - 1}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 28,
            height: 28,
            padding: 0,
            background: theme.bg.tertiary,
            border: `1px solid ${theme.border}`,
            borderRadius: 4,
            color: theme.text.secondary,
            cursor: timeline.events.length === 0 ? 'not-allowed' : 'pointer',
            opacity: timeline.events.length === 0 || currentEventIndex >= timeline.events.length - 1 ? 0.5 : 1,
          }}
          title="Next event"
        >
          <SNIcon name="skipForward" size="xs" />
        </button>

        {/* Time display */}
        <span style={{
          fontFamily: 'monospace',
          fontSize: 12,
          color: theme.text.secondary,
          marginLeft: 8,
        }}>
          {formatTime(timeline.currentTime)} / {formatTime(timeline.duration)}
        </span>

        {/* Event counter */}
        {timeline.events.length > 0 && (
          <span style={{
            padding: '2px 8px',
            background: theme.bg.tertiary,
            borderRadius: 10,
            fontSize: 10,
            color: theme.text.tertiary,
          }}>
            {currentEventIndex + 1} / {timeline.events.length} events
          </span>
        )}

        {/* Speed selector */}
        <select
          value={timeline.playbackSpeed}
          onChange={(e) => {}}
          style={{
            marginLeft: 'auto',
            padding: '4px 8px',
            background: theme.bg.tertiary,
            border: `1px solid ${theme.border}`,
            borderRadius: 4,
            color: theme.text.secondary,
            fontSize: 11,
          }}
        >
          <option value={0.25}>0.25x</option>
          <option value={0.5}>0.5x</option>
          <option value={1}>1x</option>
          <option value={2}>2x</option>
          <option value={4}>4x</option>
        </select>

        {/* Reset button */}
        <button
          onClick={() => onSeek(0)}
          disabled={timeline.events.length === 0}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 28,
            height: 28,
            padding: 0,
            background: theme.bg.tertiary,
            border: `1px solid ${theme.border}`,
            borderRadius: 4,
            color: theme.text.secondary,
            cursor: timeline.events.length === 0 ? 'not-allowed' : 'pointer',
            opacity: timeline.events.length === 0 ? 0.5 : 1,
          }}
          title="Reset to start"
        >
          <SNIcon name="rotateCcw" size="xs" />
        </button>
      </div>
    </div>
  );
};

interface InspectorTabContentProps {
  session: WidgetLabSession;
}

const InspectorTabContent: React.FC<InspectorTabContentProps> = ({ session }) => {
  const selectedIds = Array.from(session.selectedNodeIds);

  return (
    <div style={{
      height: '100%',
      padding: 12,
      overflow: 'auto',
    }}>
      {selectedIds.length === 0 ? (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          color: theme.text.tertiary,
          fontSize: 12,
        }}>
          <SNIcon name="eye" size="lg" style={{ marginBottom: 8 }} />
          <span>Select an item to inspect</span>
        </div>
      ) : (
        <div style={{
          fontFamily: 'monospace',
          fontSize: 11,
          color: theme.text.primary,
        }}>
          <div style={{ marginBottom: 8, color: theme.text.tertiary }}>
            Selected: {selectedIds.length} item(s)
          </div>
          <pre style={{
            margin: 0,
            padding: 12,
            background: theme.bg.tertiary,
            borderRadius: 8,
            overflow: 'auto',
          }}>
            {JSON.stringify({ selectedIds }, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};

interface ConnectionsTabContentProps {
  pipeline?: Pipeline | null;
  connectionValidation?: Map<string, ConnectionValidationState>;
  selectedConnectionId?: string | null;
  onSelectConnection?: (connectionId: string | null) => void;
  searchQuery: string;
}

const ConnectionsTabContent: React.FC<ConnectionsTabContentProps> = ({
  pipeline,
  connectionValidation,
  selectedConnectionId,
  onSelectConnection,
  searchQuery,
}) => {
  // Filter connections based on search query
  const filteredConnections = useMemo(() => {
    if (!pipeline) return [];
    return pipeline.connections.filter(conn => {
      if (!searchQuery) return true;
      const query = searchQuery.toLowerCase();
      return (
        conn.from.portName.toLowerCase().includes(query) ||
        conn.to.portName.toLowerCase().includes(query) ||
        conn.from.nodeId.toLowerCase().includes(query) ||
        conn.to.nodeId.toLowerCase().includes(query)
      );
    });
  }, [pipeline, searchQuery]);

  // Find node label by id
  const getNodeLabel = (nodeId: string): string => {
    if (!pipeline) return nodeId.slice(0, 8);
    const node = pipeline.nodes.find(n => n.id === nodeId);
    return node?.label || nodeId.slice(0, 8);
  };

  if (!pipeline) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        color: theme.text.tertiary,
        fontSize: 12,
      }}>
        <SNIcon name="link" size="lg" style={{ marginBottom: 8 }} />
        <span>No active pipeline</span>
      </div>
    );
  }

  if (filteredConnections.length === 0) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        color: theme.text.tertiary,
        fontSize: 12,
      }}>
        <SNIcon name="link" size="lg" style={{ marginBottom: 8 }} />
        <span>{searchQuery ? 'No matching connections' : 'No connections in pipeline'}</span>
      </div>
    );
  }

  return (
    <div style={{
      height: '100%',
      overflow: 'auto',
      padding: 8,
    }}>
      {/* Summary header */}
      <div style={{
        display: 'flex',
        gap: 12,
        marginBottom: 12,
        padding: '8px 12px',
        background: theme.bg.tertiary,
        borderRadius: 6,
        fontSize: 11,
        color: theme.text.secondary,
      }}>
        <span>
          <strong>{filteredConnections.length}</strong> connections
        </span>
        {connectionValidation && (
          <>
            <span style={{ color: '#10B981' }}>
              ✓ {filteredConnections.filter(c => connectionValidation.get(c.id)?.valid !== false).length} valid
            </span>
            {filteredConnections.filter(c => connectionValidation.get(c.id)?.valid === false).length > 0 && (
              <span style={{ color: theme.error }}>
                ✗ {filteredConnections.filter(c => connectionValidation.get(c.id)?.valid === false).length} invalid
              </span>
            )}
          </>
        )}
      </div>

      {/* Connection list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {filteredConnections.map(conn => {
          const validation = connectionValidation?.get(conn.id);
          const isSelected = selectedConnectionId === conn.id;
          const isEnabled = conn.enabled !== false;

          return (
            <div
              key={conn.id}
              onClick={() => onSelectConnection?.(isSelected ? null : conn.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 12px',
                background: isSelected ? theme.accentPurpleMuted : theme.bg.secondary,
                border: `1px solid ${isSelected ? theme.accentPurple : 'transparent'}`,
                borderRadius: 6,
                cursor: 'pointer',
                opacity: isEnabled ? 1 : 0.5,
              }}
            >
              {/* Validation status indicator */}
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: validation?.valid === false ? theme.error :
                    validation?.message ? theme.warning : '#10B981',
                  flexShrink: 0,
                }}
                title={validation?.message || 'Valid'}
              />

              {/* From node/port */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                flex: 1,
                minWidth: 0,
              }}>
                <span style={{
                  color: theme.accentPurple,
                  fontSize: 11,
                  fontWeight: 500,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}>
                  {getNodeLabel(conn.from.nodeId)}
                </span>
                <span style={{
                  color: theme.text.tertiary,
                  fontSize: 10,
                  padding: '2px 6px',
                  background: theme.bg.tertiary,
                  borderRadius: 4,
                }}>
                  {conn.from.portName}
                </span>
              </div>

              {/* Arrow */}
              <SNIcon
                name="arrowRight"
                size="xs"
                style={{ color: theme.text.tertiary, flexShrink: 0 }}
              />

              {/* To node/port */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                flex: 1,
                minWidth: 0,
              }}>
                <span style={{
                  color: theme.accent,
                  fontSize: 11,
                  fontWeight: 500,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}>
                  {getNodeLabel(conn.to.nodeId)}
                </span>
                <span style={{
                  color: theme.text.tertiary,
                  fontSize: 10,
                  padding: '2px 6px',
                  background: theme.bg.tertiary,
                  borderRadius: 4,
                }}>
                  {conn.to.portName}
                </span>
              </div>

              {/* Enabled/Disabled badge */}
              {!isEnabled && (
                <span style={{
                  fontSize: 9,
                  padding: '2px 6px',
                  background: 'rgba(239, 68, 68, 0.2)',
                  color: theme.error,
                  borderRadius: 4,
                  flexShrink: 0,
                }}>
                  DISABLED
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// =============================================================================
// HELPERS
// =============================================================================

function formatTime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
}

export default DebugConsole;
