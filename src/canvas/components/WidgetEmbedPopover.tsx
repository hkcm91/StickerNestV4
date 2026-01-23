/**
 * StickerNest v2 - Widget Embed Popover
 * Small popup showing embed code for individual widgets
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { generateBuiltinWidgetEmbedCode, generateWidgetInstanceEmbedCode } from '../../router/AppRouter';
import type { WidgetInstance } from '../../types/domain';

interface WidgetEmbedPopoverProps {
  widget: WidgetInstance;
  canvasId: string;
  canvasSlug?: string;
  position: { x: number; y: number };
  onClose: () => void;
}

export const WidgetEmbedPopover: React.FC<WidgetEmbedPopoverProps> = ({
  widget,
  canvasId,
  canvasSlug,
  position,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [embedType, setEmbedType] = useState<'builtin' | 'instance'>('builtin');
  const popoverRef = useRef<HTMLDivElement>(null);

  // Determine if widget can be embedded as builtin (has a definition) or only as instance
  const isBuiltinWidget = widget.widgetDefId && !widget.widgetDefId.startsWith('custom:');

  // Generate embed code based on type
  const embedCode = embedType === 'builtin' && isBuiltinWidget
    ? generateBuiltinWidgetEmbedCode(widget.widgetDefId, {
        width: Math.round(widget.width),
        height: Math.round(widget.height),
        theme: 'dark',
      })
    : generateWidgetInstanceEmbedCode(canvasSlug || canvasId, widget.id, {
        width: Math.round(widget.width),
        height: Math.round(widget.height),
        theme: 'dark',
      });

  const copyToClipboard = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(embedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.warn('Failed to copy:', err);
    }
  }, [embedCode]);

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    // Close on Escape
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  // Calculate position to keep popover in viewport
  const adjustedPosition = {
    x: Math.min(position.x, window.innerWidth - 340),
    y: Math.min(position.y, window.innerHeight - 280),
  };

  return (
    <div
      ref={popoverRef}
      style={{
        position: 'fixed',
        left: adjustedPosition.x,
        top: adjustedPosition.y,
        width: 320,
        background: 'rgba(20, 20, 35, 0.98)',
        borderRadius: 12,
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(139, 92, 246, 0.2)',
        backdropFilter: 'blur(16px)',
        zIndex: 10001,
        overflow: 'hidden',
      }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div style={styles.header}>
        <span style={styles.title}>Embed Widget</span>
        <button onClick={onClose} style={styles.closeButton}>×</button>
      </div>

      {/* Content */}
      <div style={styles.content}>
        {/* Embed type selector (only if builtin widget) */}
        {isBuiltinWidget && (
          <div style={styles.typeSelector}>
            <button
              onClick={() => setEmbedType('builtin')}
              style={{
                ...styles.typeButton,
                ...(embedType === 'builtin' ? styles.typeButtonActive : {}),
              }}
            >
              Widget Template
            </button>
            <button
              onClick={() => setEmbedType('instance')}
              style={{
                ...styles.typeButton,
                ...(embedType === 'instance' ? styles.typeButtonActive : {}),
              }}
            >
              This Instance
            </button>
          </div>
        )}

        {/* Info text */}
        <p style={styles.infoText}>
          {embedType === 'builtin'
            ? 'Embed a fresh copy of this widget type'
            : 'Embed this specific widget with its current state'}
        </p>

        {/* Embed code */}
        <textarea
          value={embedCode}
          readOnly
          style={styles.codeArea}
          onClick={(e) => (e.target as HTMLTextAreaElement).select()}
        />

        {/* Copy button */}
        <button onClick={copyToClipboard} style={styles.copyButton}>
          {copied ? 'Copied!' : 'Copy Embed Code'}
        </button>

        {/* Size info */}
        <p style={styles.sizeInfo}>
          Size: {Math.round(widget.width)} × {Math.round(widget.height)}px
        </p>
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 16px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
    background: 'rgba(139, 92, 246, 0.1)',
  },
  title: {
    color: '#e2e8f0',
    fontSize: 14,
    fontWeight: 600,
  },
  closeButton: {
    background: 'transparent',
    border: 'none',
    color: '#94a3b8',
    fontSize: 20,
    cursor: 'pointer',
    padding: '0 4px',
    lineHeight: 1,
  },
  content: {
    padding: 16,
  },
  typeSelector: {
    display: 'flex',
    gap: 8,
    marginBottom: 12,
  },
  typeButton: {
    flex: 1,
    padding: '8px 12px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 6,
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  typeButtonActive: {
    background: 'rgba(14, 165, 233, 0.2)',
    borderColor: '#0ea5e9',
    color: '#0ea5e9',
  },
  infoText: {
    color: '#64748b',
    fontSize: 11,
    margin: '0 0 12px 0',
  },
  codeArea: {
    width: '100%',
    height: 80,
    padding: 10,
    background: 'rgba(0, 0, 0, 0.3)',
    border: '1px solid rgba(14, 165, 233, 0.2)',
    borderRadius: 6,
    color: '#0ea5e9',
    fontSize: 10,
    fontFamily: 'monospace',
    resize: 'none',
    outline: 'none',
    marginBottom: 12,
  },
  copyButton: {
    width: '100%',
    padding: '10px 16px',
    background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
    border: 'none',
    borderRadius: 6,
    color: 'white',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'transform 0.1s',
  },
  sizeInfo: {
    color: '#475569',
    fontSize: 10,
    margin: '12px 0 0 0',
    textAlign: 'center',
  },
};

export default WidgetEmbedPopover;
