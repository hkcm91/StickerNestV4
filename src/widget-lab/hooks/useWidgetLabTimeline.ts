/**
 * useWidgetLabTimeline
 *
 * Manages timeline recording, playback, seek, and log operations.
 */

import { useState, useCallback, useRef } from 'react';
import type { WidgetLabSession, LogEntry } from '../../types/widgetLabExtended';
import { generateTimelineEventId } from '../../types/widgetLabExtended';

export interface UseWidgetLabTimelineOptions {
  session: WidgetLabSession;
  setSession: (
    updater: WidgetLabSession | ((prev: WidgetLabSession) => WidgetLabSession),
    description?: string
  ) => void;
}

export interface UseWidgetLabTimelineReturn {
  // Logs
  logs: LogEntry[];
  logsRef: React.MutableRefObject<LogEntry[]>;
  setLogs: React.Dispatch<React.SetStateAction<LogEntry[]>>;
  clearLogs: () => void;
  addLog: (entry: LogEntry) => void;

  // Recording
  startRecording: () => void;
  stopRecording: () => void;

  // Playback
  playTimeline: () => void;
  pauseTimeline: () => void;
  seekTimeline: (time: number) => void;
  skipTimeline: () => void;
  stepTimeline: () => void;
  clearTimeline: () => void;
}

export function useWidgetLabTimeline(
  options: UseWidgetLabTimelineOptions
): UseWidgetLabTimelineReturn {
  const { session, setSession } = options;

  // Event log
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const logsRef = useRef<LogEntry[]>([]);

  // Add a log entry
  const addLog = useCallback((entry: LogEntry) => {
    logsRef.current = [...logsRef.current, entry];
    setLogs([...logsRef.current]);
  }, []);

  // Clear logs
  const clearLogs = useCallback(() => {
    logsRef.current = [];
    setLogs([]);
  }, []);

  // Start recording
  const startRecording = useCallback(() => {
    setSession(
      (prev) => ({
        ...prev,
        timeline: {
          ...prev.timeline,
          recording: true,
          events: [],
          duration: 0,
        },
        createdAt: Date.now(),
      }),
      `Start recording`
    );
  }, [setSession]);

  // Stop recording
  const stopRecording = useCallback(() => {
    setSession(
      (prev) => ({
        ...prev,
        timeline: { ...prev.timeline, recording: false },
      }),
      `Stop recording`
    );
  }, [setSession]);

  // Play timeline
  const playTimeline = useCallback(() => {
    setSession(
      (prev) => ({
        ...prev,
        timeline: { ...prev.timeline, playing: true, paused: false },
      }),
      `Play timeline`
    );
  }, [setSession]);

  // Pause timeline
  const pauseTimeline = useCallback(() => {
    setSession(
      (prev) => ({
        ...prev,
        timeline: { ...prev.timeline, paused: true },
      }),
      `Pause timeline`
    );
  }, [setSession]);

  // Seek timeline
  const seekTimeline = useCallback(
    (time: number) => {
      setSession(
        (prev) => ({
          ...prev,
          timeline: { ...prev.timeline, currentTime: time },
        }),
        `Seek timeline`
      );
    },
    [setSession]
  );

  // Skip to end
  const skipTimeline = useCallback(() => {
    setSession(
      (prev) => ({
        ...prev,
        timeline: {
          ...prev.timeline,
          currentTime: prev.timeline.duration,
          playing: false,
        },
      }),
      `Skip to end`
    );
  }, [setSession]);

  // Step forward
  const stepTimeline = useCallback(() => {
    setSession(
      (prev) => {
        const stepAmount = 1000; // 1 second
        const newTime = Math.min(
          prev.timeline.currentTime + stepAmount,
          prev.timeline.duration
        );
        return {
          ...prev,
          timeline: { ...prev.timeline, currentTime: newTime },
        };
      },
      `Step forward`
    );
  }, [setSession]);

  // Clear timeline
  const clearTimeline = useCallback(() => {
    setSession(
      (prev) => ({
        ...prev,
        timeline: {
          ...prev.timeline,
          events: [],
          currentTime: 0,
          duration: 0,
          recording: false,
          playing: false,
          paused: false,
        },
      }),
      `Clear timeline`
    );
  }, [setSession]);

  return {
    // Logs
    logs,
    logsRef,
    setLogs,
    clearLogs,
    addLog,

    // Recording
    startRecording,
    stopRecording,

    // Playback
    playTimeline,
    pauseTimeline,
    seekTimeline,
    skipTimeline,
    stepTimeline,
    clearTimeline,
  };
}
