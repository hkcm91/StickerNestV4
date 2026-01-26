/**
 * StickerNest v4 - Widget Breakdown List
 *
 * Lists all widgets in a pipeline with descriptions.
 */

import React from 'react';
import type { PipelineWidget } from '../../../services/api/store';

interface WidgetBreakdownListProps {
  widgets: PipelineWidget[];
}

const styles: Record<string, React.CSSProperties> = {
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  item: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 12,
    padding: 12,
    background: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 10,
    transition: 'background 0.2s',
  },
  itemHero: {
    background: 'rgba(139, 92, 246, 0.1)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 8,
    background: 'rgba(255, 255, 255, 0.08)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 18,
    flexShrink: 0,
  },
  content: {
    flex: 1,
    minWidth: 0,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  name: {
    fontSize: 14,
    fontWeight: 600,
    color: '#fff',
    margin: 0,
  },
  badge: {
    padding: '2px 6px',
    borderRadius: 4,
    fontSize: 10,
    fontWeight: 600,
    textTransform: 'uppercase',
    background: 'rgba(139, 92, 246, 0.2)',
    color: '#8b5cf6',
  },
  description: {
    fontSize: 13,
    color: '#64748b',
    margin: 0,
    lineHeight: 1.4,
  },
  widgetId: {
    fontSize: 11,
    color: '#475569',
    fontFamily: 'monospace',
    marginTop: 4,
  },
  ports: {
    display: 'flex',
    gap: 12,
    marginTop: 8,
    fontSize: 11,
    color: '#64748b',
  },
  portGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  portDot: {
    width: 6,
    height: 6,
    borderRadius: '50%',
  },
  emptyState: {
    textAlign: 'center',
    padding: 32,
    color: '#64748b',
    fontSize: 14,
  },
};

// Widget type icon mapping
const getWidgetIcon = (widgetDefId: string): string => {
  const id = widgetDefId.toLowerCase();
  if (id.includes('input') || id.includes('form')) return '📝';
  if (id.includes('table') || id.includes('list')) return '📋';
  if (id.includes('chart') || id.includes('graph')) return '📊';
  if (id.includes('button') || id.includes('action')) return '🔘';
  if (id.includes('text') || id.includes('display')) return '📄';
  if (id.includes('image') || id.includes('media')) return '🖼️';
  if (id.includes('timer') || id.includes('clock')) return '⏱️';
  if (id.includes('calendar') || id.includes('date')) return '📅';
  if (id.includes('counter') || id.includes('number')) return '🔢';
  if (id.includes('progress') || id.includes('meter')) return '📈';
  return '🧩';
};

export const WidgetBreakdownList: React.FC<WidgetBreakdownListProps> = ({
  widgets,
}) => {
  if (!widgets || widgets.length === 0) {
    return (
      <div style={styles.emptyState}>
        No widgets in this pipeline
      </div>
    );
  }

  return (
    <div style={styles.list}>
      {widgets.map((widget) => (
        <div
          key={widget.templateId}
          style={{
            ...styles.item,
            ...(widget.isHero ? styles.itemHero : {}),
          }}
        >
          <div style={styles.icon}>
            {getWidgetIcon(widget.widgetDefId)}
          </div>

          <div style={styles.content}>
            <div style={styles.header}>
              <h4 style={styles.name}>
                {widget.name || widget.widgetDefId}
              </h4>
              {widget.isHero && (
                <span style={styles.badge}>Hero</span>
              )}
            </div>

            {widget.description && (
              <p style={styles.description}>{widget.description}</p>
            )}

            <div style={styles.widgetId}>{widget.widgetDefId}</div>

            {/* Ports info */}
            {(widget.ports?.inputs?.length || widget.ports?.outputs?.length) && (
              <div style={styles.ports}>
                {widget.ports?.inputs && widget.ports.inputs.length > 0 && (
                  <span style={styles.portGroup}>
                    <span style={{ ...styles.portDot, background: '#3b82f6' }} />
                    {widget.ports.inputs.length} input{widget.ports.inputs.length !== 1 ? 's' : ''}
                  </span>
                )}
                {widget.ports?.outputs && widget.ports.outputs.length > 0 && (
                  <span style={styles.portGroup}>
                    <span style={{ ...styles.portDot, background: '#22c55e' }} />
                    {widget.ports.outputs.length} output{widget.ports.outputs.length !== 1 ? 's' : ''}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

export default WidgetBreakdownList;
