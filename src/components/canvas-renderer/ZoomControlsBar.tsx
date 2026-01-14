/**
 * ZoomControlsBar
 * Mobile-friendly zoom controls with level snapping
 */

import React from 'react';
import type { CanvasSettings } from '../../types/domain';

interface ZoomControlsBarProps {
  viewport: {
    zoom: number;
  };
  settings: CanvasSettings;
  zoomLevels: number[];
  zoomIn: () => void;
  zoomOut: () => void;
  zoomTo: (level: number) => void;
  fitToViewport: () => void;
}

export const ZoomControlsBar: React.FC<ZoomControlsBarProps> = ({
  viewport,
  settings,
  zoomLevels,
  zoomIn,
  zoomOut,
  zoomTo,
  fitToViewport,
}) => {
  if (!settings.zoom.enabled) return null;

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 3,
      padding: '4px 8px',
      background: 'rgba(0, 0, 0, 0.25)',
      borderRadius: 10,
      pointerEvents: 'auto',
    }}>
      {/* Zoom out button */}
      <button
        onClick={zoomOut}
        disabled={viewport.zoom <= settings.zoom.min}
        style={{
          width: 28,
          height: 28,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'transparent',
          border: 'none',
          borderRadius: 6,
          color: viewport.zoom <= settings.zoom.min ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.7)',
          fontSize: 16,
          fontWeight: 300,
          cursor: viewport.zoom <= settings.zoom.min ? 'not-allowed' : 'pointer',
          touchAction: 'manipulation',
          transition: 'all 0.15s ease',
        }}
        aria-label="Zoom out"
        title="Zoom out (Ctrl + scroll down)"
      >
        −
      </button>

      {/* Zoom level display */}
      <span
        style={{
          minWidth: 48,
          textAlign: 'center',
          color: 'rgba(255, 255, 255, 0.85)',
          fontSize: 12,
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontWeight: 500,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {Math.round(viewport.zoom * 100)}%
      </span>

      {/* Zoom in button */}
      <button
        onClick={zoomIn}
        disabled={viewport.zoom >= settings.zoom.max}
        style={{
          width: 28,
          height: 28,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'transparent',
          border: 'none',
          borderRadius: 6,
          color: viewport.zoom >= settings.zoom.max ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.7)',
          fontSize: 16,
          fontWeight: 300,
          cursor: viewport.zoom >= settings.zoom.max ? 'not-allowed' : 'pointer',
          touchAction: 'manipulation',
          transition: 'all 0.15s ease',
        }}
        aria-label="Zoom in"
        title="Zoom in (Ctrl + scroll up)"
      >
        +
      </button>
    </div>
  );
};
