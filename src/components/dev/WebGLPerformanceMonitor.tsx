/**
 * StickerNest - WebGL Performance Monitor
 *
 * VR/AR-specific performance monitoring:
 * - GPU draw calls and triangles
 * - Texture memory usage
 * - Frame time breakdown
 * - XR-specific metrics
 *
 * Architecture:
 * - WebGLStatsCollector: Invisible component inside R3F that collects stats
 * - WebGLStatsDisplay: Pure DOM component rendered via portal outside canvas
 */

import { useRef, useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useThree, useFrame } from '@react-three/fiber';
import { useXR } from '@react-three/xr';

interface WebGLStats {
  fps: number;
  frameTime: number;
  drawCalls: number;
  triangles: number;
  textures: number;
  geometries: number;
  programs: number;
  points: number;
  lines: number;
  isXR: boolean;
}

interface PerformanceThresholds {
  fps: { good: number; warning: number };
  frameTime: { good: number; warning: number };
  drawCalls: { good: number; warning: number };
  triangles: { good: number; warning: number };
}

const VR_THRESHOLDS: PerformanceThresholds = {
  fps: { good: 72, warning: 60 },
  frameTime: { good: 11, warning: 14 },
  drawCalls: { good: 50, warning: 100 },
  triangles: { good: 50000, warning: 100000 },
};

const DESKTOP_THRESHOLDS: PerformanceThresholds = {
  fps: { good: 55, warning: 30 },
  frameTime: { good: 16, warning: 33 },
  drawCalls: { good: 150, warning: 300 },
  triangles: { good: 150000, warning: 500000 },
};

// Global stats storage for cross-component communication
let globalStats: WebGLStats = {
  fps: 60,
  frameTime: 16.67,
  drawCalls: 0,
  triangles: 0,
  textures: 0,
  geometries: 0,
  programs: 0,
  points: 0,
  lines: 0,
  isXR: false,
};

let statsListeners: Set<(stats: WebGLStats) => void> = new Set();

function notifyListeners(stats: WebGLStats) {
  globalStats = stats;
  statsListeners.forEach((listener) => listener(stats));
}

// ============================================================================
// Stats Collector - Lives inside R3F, collects data, renders NOTHING
// ============================================================================

function WebGLStatsCollector() {
  const { gl } = useThree();
  const xrSession = useXR((state) => state.session);
  const isXR = !!xrSession;

  const frameCount = useRef(0);
  const lastTime = useRef(performance.now());
  const frameTimeAccum = useRef(0);

  useFrame((_, delta) => {
    frameCount.current++;
    frameTimeAccum.current += delta * 1000;

    const now = performance.now();
    if (now - lastTime.current >= 1000) {
      const info = gl.info;

      notifyListeners({
        fps: Math.round((frameCount.current * 1000) / (now - lastTime.current)),
        frameTime: frameTimeAccum.current / frameCount.current,
        drawCalls: info.render.calls,
        triangles: info.render.triangles,
        textures: info.memory.textures,
        geometries: info.memory.geometries,
        programs: info.programs?.length || 0,
        points: info.render.points,
        lines: info.render.lines,
        isXR,
      });

      frameCount.current = 0;
      frameTimeAccum.current = 0;
      lastTime.current = now;
    }
  });

  // This component renders NOTHING - it just collects data
  return null;
}

// ============================================================================
// Stats Display - Pure DOM component, rendered via portal OUTSIDE R3F
// ============================================================================

function WebGLStatsDisplay({ enableWarnings }: { enableWarnings: boolean }) {
  const [stats, setStats] = useState<WebGLStats>(globalStats);
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);

  useEffect(() => {
    // Subscribe to stats updates
    const listener = (newStats: WebGLStats) => setStats(newStats);
    statsListeners.add(listener);
    return () => {
      statsListeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    // Create portal container outside canvas
    let container = document.getElementById('webgl-perf-monitor-overlay');
    if (!container) {
      container = document.createElement('div');
      container.id = 'webgl-perf-monitor-overlay';
      document.body.appendChild(container);
    }
    setPortalContainer(container);
  }, []);

  const thresholds = stats.isXR ? VR_THRESHOLDS : DESKTOP_THRESHOLDS;

  const getColor = useCallback(
    (value: number, metric: keyof PerformanceThresholds, higherIsBetter = true): string => {
      const t = thresholds[metric];
      if (higherIsBetter) {
        if (value >= t.good) return '#22c55e';
        if (value >= t.warning) return '#eab308';
        return '#ef4444';
      } else {
        if (value <= t.good) return '#22c55e';
        if (value <= t.warning) return '#eab308';
        return '#ef4444';
      }
    },
    [thresholds]
  );

  const isOverBudget =
    stats.fps < thresholds.fps.warning ||
    stats.frameTime > thresholds.frameTime.warning ||
    stats.drawCalls > thresholds.drawCalls.warning ||
    stats.triangles > thresholds.triangles.warning;

  if (!portalContainer) return null;

  return createPortal(
    <div
      style={{
        position: 'fixed',
        top: 8,
        left: 8,
        zIndex: 99999,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          fontFamily: 'monospace',
          fontSize: 11,
          background: 'rgba(15, 15, 25, 0.95)',
          padding: 12,
          borderRadius: 8,
          border: '1px solid rgba(139, 92, 246, 0.3)',
          color: '#e2e8f0',
          minWidth: 200,
        }}
      >
        <div
          style={{
            color: '#8b5cf6',
            fontWeight: 'bold',
            marginBottom: 8,
            borderBottom: '1px solid rgba(139,92,246,0.2)',
            paddingBottom: 8,
          }}
        >
          WebGL Stats {stats.isXR ? '(XR)' : '(Desktop)'}
        </div>

        <StatRow label="FPS" value={stats.fps} color={getColor(stats.fps, 'fps', true)} />
        <StatRow
          label="Frame Time"
          value={`${stats.frameTime.toFixed(1)}ms`}
          color={getColor(stats.frameTime, 'frameTime', false)}
        />
        <StatRow
          label="Draw Calls"
          value={stats.drawCalls}
          color={getColor(stats.drawCalls, 'drawCalls', false)}
        />
        <StatRow
          label="Triangles"
          value={formatNumber(stats.triangles)}
          color={getColor(stats.triangles, 'triangles', false)}
        />
        <StatRow label="Textures" value={stats.textures} />
        <StatRow label="Geometries" value={stats.geometries} />
        <StatRow label="Programs" value={stats.programs} />

        {enableWarnings && isOverBudget && (
          <div
            style={{
              marginTop: 8,
              padding: 8,
              background: 'rgba(239, 68, 68, 0.2)',
              borderRadius: 4,
              color: '#ef4444',
              fontSize: 10,
            }}
          >
            Performance Warning: Consider enabling LOD or reducing scene complexity
          </div>
        )}
      </div>
    </div>,
    portalContainer
  );
}

function StatRow({
  label,
  value,
  color = '#94a3b8',
}: {
  label: string;
  value: string | number;
  color?: string;
}) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        marginBottom: 4,
      }}
    >
      <span style={{ color: '#64748b' }}>{label}</span>
      <span style={{ color, fontWeight: 'bold' }}>{value}</span>
    </div>
  );
}

function formatNumber(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

// ============================================================================
// Exported Components
// ============================================================================

export interface WebGLPerformanceMonitorProps {
  /** Enable warnings when over budget */
  enableWarnings?: boolean;
}

/**
 * WebGLPerformanceMonitor - Goes INSIDE the R3F Canvas
 * This only collects stats, renders nothing visible
 */
export function WebGLPerformanceMonitor(_props: WebGLPerformanceMonitorProps) {
  // Only the collector runs inside R3F - it renders null
  return <WebGLStatsCollector />;
}

/**
 * WebGLPerformanceDisplay - Goes OUTSIDE the R3F Canvas
 * Renders the actual stats UI via portal
 */
export function WebGLPerformanceDisplay({
  enableWarnings = true,
}: WebGLPerformanceMonitorProps) {
  return <WebGLStatsDisplay enableWarnings={enableWarnings} />;
}

export default WebGLPerformanceMonitor;
