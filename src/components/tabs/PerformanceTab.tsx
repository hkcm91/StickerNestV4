/**
 * StickerNest - Performance Tab
 * Panel wrapper for performance metrics.
 */

import React from 'react';
import { PerformanceMonitor } from '../dev/PerformanceMonitor';

export const PerformanceTab: React.FC = () => {
  if (!import.meta.env.DEV) {
    return (
      <div style={{ padding: 16, color: '#94a3b8', fontSize: 13 }}>
        Performance tools are available in development builds only.
      </div>
    );
  }

  return (
    <div style={{ padding: 16, width: '100%', height: '100%' }}>
      <PerformanceMonitor
        layout="panel"
        expanded={true}
        showCollapse={false}
        showHeader={false}
        showChrome={false}
      />
    </div>
  );
};

export default PerformanceTab;
