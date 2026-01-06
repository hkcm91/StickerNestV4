/**
 * StickerNest - WebGL Performance Monitor
 *
 * VR/AR-specific performance monitoring:
 * - GPU draw calls and triangles
 * - Texture memory usage
 * - Frame time breakdown
 * - XR-specific metrics
 */

import React, { useState, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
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

export interface WebGLPerformanceMonitorProps {
  /** Position in 3D space (for VR display) */
  position?: [number, number, number];
  /** Show in desktop overlay mode */
  overlayMode?: boolean;
  /** Enable warnings when over budget */
  enableWarnings?: boolean;
}

export function WebGLPerformanceMonitor({
  position = [1.5, 1.8, -1.5],
  overlayMode = false,
  enableWarnings = true,
}: WebGLPerformanceMonitorProps) {
  const { gl } = useThree();
  const xrSession = useXR((state) => state.session);
  const isXR = !!xrSession;

  const [stats, setStats] = useState<WebGLStats>({
    fps: 60,
    frameTime: 16.67,
    drawCalls: 0,
    triangles: 0,
    textures: 0,
    geometries: 0,
    programs: 0,
    points: 0,
    lines: 0,
  });

  const frameCount = useRef(0);
  const lastTime = useRef(performance.now());
  const frameTimeAccum = useRef(0);

  // Track renderer info
  useFrame((_, delta) => {
    frameCount.current++;
    frameTimeAccum.current += delta * 1000;

    const now = performance.now();
    if (now - lastTime.current >= 1000) {
      const info = gl.info;

      setStats({
        fps: Math.round((frameCount.current * 1000) / (now - lastTime.current)),
        frameTime: frameTimeAccum.current / frameCount.current,
        drawCalls: info.render.calls,
        triangles: info.render.triangles,
        textures: info.memory.textures,
        geometries: info.memory.geometries,
        programs: info.programs?.length || 0,
        points: info.render.points,
        lines: info.render.lines,
      });

      frameCount.current = 0;
      frameTimeAccum.current = 0;
      lastTime.current = now;
    }
  });

  const thresholds = isXR ? VR_THRESHOLDS : DESKTOP_THRESHOLDS;

  const getColor = (
    value: number,
    metric: keyof PerformanceThresholds,
    higherIsBetter = true
  ): string => {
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
  };

  const isOverBudget =
    stats.fps < thresholds.fps.warning ||
    stats.frameTime > thresholds.frameTime.warning ||
    stats.drawCalls > thresholds.drawCalls.warning ||
    stats.triangles > thresholds.triangles.warning;

  const content = (
    <div
      style={{
        fontFamily: 'monospace',
        fontSize: overlayMode ? 11 : 24,
        background: 'rgba(15, 15, 25, 0.95)',
        padding: overlayMode ? 12 : 24,
        borderRadius: 8,
        border: '1px solid rgba(139, 92, 246, 0.3)',
        color: '#e2e8f0',
        minWidth: overlayMode ? 200 : 300,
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
        WebGL Stats {isXR ? '(XR)' : '(Desktop)'}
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
            fontSize: overlayMode ? 10 : 20,
          }}
        >
          Performance Warning: Consider enabling LOD or reducing scene complexity
        </div>
      )}
    </div>
  );

  if (overlayMode) {
    return (
      <div
        style={{
          position: 'fixed',
          top: 8,
          left: 8,
          zIndex: 99999,
          pointerEvents: 'none',
        }}
      >
        {content}
      </div>
    );
  }

  // 3D panel for VR
  return (
    <Html position={position} transform occlude style={{ pointerEvents: 'none' }}>
      {content}
    </Html>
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

export default WebGLPerformanceMonitor;
