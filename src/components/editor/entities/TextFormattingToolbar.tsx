/**
 * StickerNest v2 - Text Formatting Toolbar
 *
 * Floating toolbar that appears when text is selected/being edited.
 * Industry-standard formatting controls similar to Figma, Canva, and Adobe.
 */

import React, { useCallback, useState, useEffect, useRef } from 'react';
import type { CanvasTextEntity, TextShadow, TextStroke } from '../../../types/canvasEntity';
import { useCanvasEntityStore } from '../../../state/useCanvasEntityStore';

// ============================================================================
// Types
// ============================================================================

interface TextFormattingToolbarProps {
  /** The text entity being edited */
  entity: CanvasTextEntity;
  /** Position of the entity on screen (for toolbar positioning) */
  position: { x: number; y: number };
  /** Whether the toolbar is visible */
  visible: boolean;
  /** Callback when toolbar should close */
  onClose?: () => void;
}

// Font size presets
const FONT_SIZE_PRESETS = [12, 14, 16, 18, 24, 32, 48, 64, 72];

// Extended font family list
const FONT_FAMILIES = [
  { group: 'Sans-Serif', fonts: ['Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins', 'Raleway', 'Nunito'] },
  { group: 'Serif', fonts: ['Playfair Display', 'Merriweather', 'Lora', 'PT Serif', 'Libre Baskerville'] },
  { group: 'Display', fonts: ['Bebas Neue', 'Anton', 'Righteous'] },
  { group: 'Script', fonts: ['Pacifico', 'Dancing Script', 'Lobster', 'Caveat'] },
  { group: 'Monospace', fonts: ['Source Code Pro', 'JetBrains Mono'] },
];

// ============================================================================
// Component
// ============================================================================

export function TextFormattingToolbar({
  entity,
  position,
  visible,
  onClose,
}: TextFormattingToolbarProps) {
  const updateEntity = useCanvasEntityStore((s) => s.updateEntity);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [showFontDropdown, setShowFontDropdown] = useState(false);
  const [showSizeDropdown, setShowSizeDropdown] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);

  // Calculate toolbar position (above the entity, centered)
  const toolbarStyle: React.CSSProperties = {
    position: 'absolute',
    left: position.x,
    top: Math.max(position.y - 52, 8), // 52px above, min 8px from top
    transform: 'translateX(-50%)',
    zIndex: 1000,
    display: visible ? 'flex' : 'none',
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setShowFontDropdown(false);
        setShowSizeDropdown(false);
        setShowColorPicker(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Update helpers
  const update = useCallback(
    (changes: Partial<CanvasTextEntity>) => {
      updateEntity(entity.id, changes);
    },
    [entity.id, updateEntity]
  );

  // Toggle bold
  const toggleBold = useCallback(() => {
    const newWeight = (entity.fontWeight === 700 || entity.fontWeight === 'bold') ? 400 : 700;
    update({ fontWeight: newWeight });
  }, [entity.fontWeight, update]);

  // Toggle italic
  const toggleItalic = useCallback(() => {
    update({ fontStyle: entity.fontStyle === 'italic' ? 'normal' : 'italic' });
  }, [entity.fontStyle, update]);

  // Toggle underline
  const toggleUnderline = useCallback(() => {
    const dec = entity.textDecoration || 'none';
    if (dec.includes('underline')) {
      update({ textDecoration: dec.replace('underline', '').trim() || 'none' });
    } else {
      update({ textDecoration: dec === 'none' ? 'underline' : `${dec} underline` });
    }
  }, [entity.textDecoration, update]);

  // Toggle strikethrough
  const toggleStrikethrough = useCallback(() => {
    const dec = entity.textDecoration || 'none';
    if (dec.includes('line-through')) {
      update({ textDecoration: dec.replace('line-through', '').trim() || 'none' });
    } else {
      update({ textDecoration: dec === 'none' ? 'line-through' : `${dec} line-through` });
    }
  }, [entity.textDecoration, update]);

  // Set alignment
  const setAlignment = useCallback(
    (align: 'left' | 'center' | 'right' | 'justify') => {
      update({ textAlign: align });
    },
    [update]
  );

  // Set font family
  const setFontFamily = useCallback(
    (font: string) => {
      update({ fontFamily: font });
      setShowFontDropdown(false);
    },
    [update]
  );

  // Set font size
  const setFontSize = useCallback(
    (size: number) => {
      update({ fontSize: size });
      setShowSizeDropdown(false);
    },
    [update]
  );

  // Set color
  const setColor = useCallback(
    (color: string) => {
      update({ color });
    },
    [update]
  );

  const isBold = entity.fontWeight === 700 || entity.fontWeight === 'bold';
  const isItalic = entity.fontStyle === 'italic';
  const isUnderline = (entity.textDecoration || '').includes('underline');
  const isStrike = (entity.textDecoration || '').includes('line-through');

  if (!visible) return null;

  return (
    <div ref={toolbarRef} style={toolbarStyle} className="text-formatting-toolbar">
      <style>{`
        .text-formatting-toolbar {
          display: flex;
          align-items: center;
          gap: 4px;
          padding: 6px 8px;
          background: rgba(15, 15, 36, 0.95);
          border: 1px solid rgba(139, 92, 246, 0.3);
          border-radius: 8px;
          backdrop-filter: blur(12px);
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }

        .tft-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 32px;
          height: 32px;
          padding: 0;
          border: none;
          border-radius: 6px;
          background: transparent;
          color: #94a3b8;
          cursor: pointer;
          transition: all 0.15s ease;
        }

        .tft-btn:hover {
          background: rgba(139, 92, 246, 0.2);
          color: #e2e8f0;
        }

        .tft-btn.active {
          background: #8b5cf6;
          color: white;
        }

        .tft-btn svg {
          width: 16px;
          height: 16px;
          fill: currentColor;
        }

        .tft-divider {
          width: 1px;
          height: 24px;
          background: rgba(139, 92, 246, 0.2);
          margin: 0 4px;
        }

        .tft-dropdown-trigger {
          display: flex;
          align-items: center;
          gap: 4px;
          padding: 4px 8px;
          background: transparent;
          border: 1px solid rgba(139, 92, 246, 0.2);
          border-radius: 6px;
          color: #e2e8f0;
          font-size: 12px;
          cursor: pointer;
          transition: all 0.15s ease;
          min-width: 80px;
        }

        .tft-dropdown-trigger:hover {
          border-color: rgba(139, 92, 246, 0.4);
          background: rgba(139, 92, 246, 0.1);
        }

        .tft-dropdown-trigger svg {
          width: 12px;
          height: 12px;
          fill: currentColor;
          margin-left: auto;
        }

        .tft-dropdown {
          position: absolute;
          top: 100%;
          left: 0;
          margin-top: 4px;
          background: rgba(15, 15, 36, 0.98);
          border: 1px solid rgba(139, 92, 246, 0.3);
          border-radius: 8px;
          padding: 4px;
          max-height: 240px;
          overflow-y: auto;
          z-index: 1001;
          min-width: 140px;
        }

        .tft-dropdown-item {
          display: block;
          width: 100%;
          padding: 8px 12px;
          text-align: left;
          border: none;
          background: transparent;
          color: #e2e8f0;
          font-size: 12px;
          cursor: pointer;
          border-radius: 4px;
          transition: background 0.15s ease;
        }

        .tft-dropdown-item:hover {
          background: rgba(139, 92, 246, 0.2);
        }

        .tft-dropdown-group {
          padding: 4px 8px;
          font-size: 10px;
          text-transform: uppercase;
          color: #64748b;
          letter-spacing: 0.05em;
        }

        .tft-color-btn {
          position: relative;
          width: 32px;
          height: 32px;
          padding: 4px;
          border: none;
          border-radius: 6px;
          background: transparent;
          cursor: pointer;
        }

        .tft-color-swatch {
          width: 100%;
          height: 100%;
          border-radius: 4px;
          border: 2px solid rgba(255, 255, 255, 0.2);
        }

        .tft-color-picker {
          position: absolute;
          top: 100%;
          right: 0;
          margin-top: 4px;
          padding: 8px;
          background: rgba(15, 15, 36, 0.98);
          border: 1px solid rgba(139, 92, 246, 0.3);
          border-radius: 8px;
          z-index: 1001;
        }

        .tft-color-input {
          width: 120px;
          height: 80px;
          border: none;
          cursor: pointer;
          border-radius: 4px;
        }

        .tft-size-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 4px;
        }

        .tft-size-btn {
          padding: 6px 8px;
          border: none;
          background: transparent;
          color: #e2e8f0;
          font-size: 11px;
          cursor: pointer;
          border-radius: 4px;
          transition: background 0.15s ease;
        }

        .tft-size-btn:hover {
          background: rgba(139, 92, 246, 0.2);
        }
      `}</style>

      {/* Font Family Dropdown */}
      <div style={{ position: 'relative' }}>
        <button
          className="tft-dropdown-trigger"
          onClick={() => {
            setShowFontDropdown(!showFontDropdown);
            setShowSizeDropdown(false);
            setShowColorPicker(false);
          }}
          title="Font Family"
        >
          <span style={{ fontFamily: entity.fontFamily, maxWidth: 100, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {entity.fontFamily.split(',')[0]}
          </span>
          <svg viewBox="0 0 24 24"><path d="M7 10l5 5 5-5z" /></svg>
        </button>
        {showFontDropdown && (
          <div className="tft-dropdown">
            {FONT_FAMILIES.map((group) => (
              <div key={group.group}>
                <div className="tft-dropdown-group">{group.group}</div>
                {group.fonts.map((font) => (
                  <button
                    key={font}
                    className="tft-dropdown-item"
                    style={{ fontFamily: font }}
                    onClick={() => setFontFamily(font)}
                  >
                    {font}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Font Size Dropdown */}
      <div style={{ position: 'relative' }}>
        <button
          className="tft-dropdown-trigger"
          style={{ minWidth: 50 }}
          onClick={() => {
            setShowSizeDropdown(!showSizeDropdown);
            setShowFontDropdown(false);
            setShowColorPicker(false);
          }}
          title="Font Size"
        >
          {entity.fontSize}px
          <svg viewBox="0 0 24 24"><path d="M7 10l5 5 5-5z" /></svg>
        </button>
        {showSizeDropdown && (
          <div className="tft-dropdown" style={{ minWidth: 100 }}>
            <div className="tft-size-grid">
              {FONT_SIZE_PRESETS.map((size) => (
                <button
                  key={size}
                  className="tft-size-btn"
                  onClick={() => setFontSize(size)}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="tft-divider" />

      {/* Bold */}
      <button
        className={`tft-btn ${isBold ? 'active' : ''}`}
        onClick={toggleBold}
        title="Bold (Ctrl+B)"
      >
        <svg viewBox="0 0 24 24">
          <path d="M15.6 10.79c.97-.67 1.65-1.77 1.65-2.79 0-2.26-1.75-4-4-4H7v14h7.04c2.09 0 3.71-1.7 3.71-3.79 0-1.52-.86-2.82-2.15-3.42zM10 6.5h3c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5h-3v-3zm3.5 9H10v-3h3.5c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5z" />
        </svg>
      </button>

      {/* Italic */}
      <button
        className={`tft-btn ${isItalic ? 'active' : ''}`}
        onClick={toggleItalic}
        title="Italic (Ctrl+I)"
      >
        <svg viewBox="0 0 24 24">
          <path d="M10 4v2h2.21l-3.42 12H6v2h8v-2h-2.21l3.42-12H18V4h-8z" />
        </svg>
      </button>

      {/* Underline */}
      <button
        className={`tft-btn ${isUnderline ? 'active' : ''}`}
        onClick={toggleUnderline}
        title="Underline (Ctrl+U)"
      >
        <svg viewBox="0 0 24 24">
          <path d="M12 17c3.31 0 6-2.69 6-6V3h-2.5v8c0 1.93-1.57 3.5-3.5 3.5S8.5 12.93 8.5 11V3H6v8c0 3.31 2.69 6 6 6zm-7 2v2h14v-2H5z" />
        </svg>
      </button>

      {/* Strikethrough */}
      <button
        className={`tft-btn ${isStrike ? 'active' : ''}`}
        onClick={toggleStrikethrough}
        title="Strikethrough"
      >
        <svg viewBox="0 0 24 24">
          <path d="M10 19h4v-3h-4v3zM5 4v3h5v3h4V7h5V4H5zM3 14h18v-2H3v2z" />
        </svg>
      </button>

      <div className="tft-divider" />

      {/* Text Alignment */}
      <button
        className={`tft-btn ${entity.textAlign === 'left' ? 'active' : ''}`}
        onClick={() => setAlignment('left')}
        title="Align Left"
      >
        <svg viewBox="0 0 24 24">
          <path d="M3 3h18v2H3V3zm0 4h12v2H3V7zm0 4h18v2H3v-2zm0 4h12v2H3v-2zm0 4h18v2H3v-2z" />
        </svg>
      </button>

      <button
        className={`tft-btn ${entity.textAlign === 'center' ? 'active' : ''}`}
        onClick={() => setAlignment('center')}
        title="Align Center"
      >
        <svg viewBox="0 0 24 24">
          <path d="M3 3h18v2H3V3zm3 4h12v2H6V7zm-3 4h18v2H3v-2zm3 4h12v2H6v-2zm-3 4h18v2H3v-2z" />
        </svg>
      </button>

      <button
        className={`tft-btn ${entity.textAlign === 'right' ? 'active' : ''}`}
        onClick={() => setAlignment('right')}
        title="Align Right"
      >
        <svg viewBox="0 0 24 24">
          <path d="M3 3h18v2H3V3zm6 4h12v2H9V7zm-6 4h18v2H3v-2zm6 4h12v2H9v-2zm-6 4h18v2H3v-2z" />
        </svg>
      </button>

      <div className="tft-divider" />

      {/* Color Picker */}
      <div style={{ position: 'relative' }}>
        <button
          className="tft-color-btn"
          onClick={() => {
            setShowColorPicker(!showColorPicker);
            setShowFontDropdown(false);
            setShowSizeDropdown(false);
          }}
          title="Text Color"
        >
          <div className="tft-color-swatch" style={{ background: entity.color }} />
        </button>
        {showColorPicker && (
          <div className="tft-color-picker">
            <input
              type="color"
              className="tft-color-input"
              value={entity.color}
              onChange={(e) => setColor(e.target.value)}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default TextFormattingToolbar;
