/**
 * StickerNest - Text Tool Panel
 *
 * Native React text tool panel with full typography controls.
 * Creates text entities on canvas and edits selected text entities.
 */

import React, { useState, useCallback, useEffect } from 'react';
import {
  Plus,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useCanvasEntityStore } from '../../state/useCanvasEntityStore';
import { useToolStore } from '../../state/useToolStore';
import type { CanvasTextEntity, TextShadow, TextStroke } from '../../types/canvasEntity';
import styles from './TextToolPanel.module.css';

// Font options organized by category
const FONT_OPTIONS = [
  { group: 'Sans-Serif', fonts: ['Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins', 'Raleway', 'Nunito'] },
  { group: 'Serif', fonts: ['Playfair Display', 'Merriweather', 'Lora', 'PT Serif', 'Georgia'] },
  { group: 'Display', fonts: ['Bebas Neue', 'Anton', 'Righteous'] },
  { group: 'Script', fonts: ['Pacifico', 'Dancing Script', 'Lobster', 'Caveat'] },
  { group: 'Monospace', fonts: ['Source Code Pro', 'JetBrains Mono', 'Fira Code'] },
];

const SIZE_PRESETS = [12, 14, 16, 18, 24, 32, 48, 64, 72, 96];

interface TextToolPanelProps {
  canvasId?: string;
}

export const TextToolPanel: React.FC<TextToolPanelProps> = ({ canvasId }) => {
  // Entity store
  const createText = useCanvasEntityStore((s) => s.createText);
  const updateEntity = useCanvasEntityStore((s) => s.updateEntity);
  const selectedIds = useCanvasEntityStore((s) => s.selection.selectedIds);
  const entities = useCanvasEntityStore((s) => s.entities);

  // Tool store defaults
  const textDefaults = useToolStore((s) => s.textDefaults);
  const setTextDefaults = useToolStore((s) => s.setTextDefaults);

  // Local state for form
  const [content, setContent] = useState('Sample Text');
  const [fontFamily, setFontFamily] = useState(textDefaults.fontFamily || 'Inter');
  const [fontSize, setFontSize] = useState(textDefaults.fontSize || 32);
  const [fontWeight, setFontWeight] = useState<number>(textDefaults.fontWeight || 400);
  const [fontStyle, setFontStyle] = useState<'normal' | 'italic'>('normal');
  const [color, setColor] = useState(textDefaults.color || '#e2e8f0');
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right' | 'justify'>(textDefaults.textAlign || 'left');
  const [textDecoration, setTextDecoration] = useState<string>('none');
  const [textTransform, setTextTransform] = useState<'none' | 'uppercase' | 'lowercase' | 'capitalize'>('none');
  const [letterSpacing, setLetterSpacing] = useState(0);
  const [lineHeight, setLineHeight] = useState(1.5);

  // Effects state
  const [shadowEnabled, setShadowEnabled] = useState(false);
  const [shadow, setShadow] = useState<TextShadow>({ offsetX: 2, offsetY: 2, blur: 4, color: '#000000' });
  const [strokeEnabled, setStrokeEnabled] = useState(false);
  const [stroke, setStroke] = useState<TextStroke>({ width: 1, color: '#000000' });
  const [bgEnabled, setBgEnabled] = useState(false);
  const [bgColor, setBgColor] = useState('#8b5cf6');
  const [bgPadding, setBgPadding] = useState(8);

  // Collapsible sections
  const [showEffects, setShowEffects] = useState(false);

  // Get selected text entity
  const selectedTextEntity = Array.from(selectedIds)
    .map((id) => entities.get(id))
    .find((e): e is CanvasTextEntity => e?.type === 'text');

  // Sync form with selected entity
  useEffect(() => {
    if (selectedTextEntity) {
      setContent(selectedTextEntity.content || 'Sample Text');
      setFontFamily(selectedTextEntity.fontFamily || 'Inter');
      setFontSize(selectedTextEntity.fontSize || 32);
      setFontWeight(typeof selectedTextEntity.fontWeight === 'number' ? selectedTextEntity.fontWeight : 400);
      setFontStyle(selectedTextEntity.fontStyle || 'normal');
      setColor(selectedTextEntity.color || '#e2e8f0');
      setTextAlign(selectedTextEntity.textAlign || 'left');
      setTextDecoration(selectedTextEntity.textDecoration || 'none');
      setTextTransform(selectedTextEntity.textTransform || 'none');
      setLetterSpacing(selectedTextEntity.letterSpacing || 0);
      setLineHeight(selectedTextEntity.lineHeight || 1.5);

      if (selectedTextEntity.textShadow) {
        setShadowEnabled(true);
        setShadow(selectedTextEntity.textShadow);
      } else {
        setShadowEnabled(false);
      }

      if (selectedTextEntity.textStroke) {
        setStrokeEnabled(true);
        setStroke(selectedTextEntity.textStroke);
      } else {
        setStrokeEnabled(false);
      }

      if (selectedTextEntity.backgroundColor) {
        setBgEnabled(true);
        setBgColor(selectedTextEntity.backgroundColor);
        setBgPadding(selectedTextEntity.backgroundPadding || 8);
      } else {
        setBgEnabled(false);
      }
    }
  }, [selectedTextEntity?.id]);

  // Update selected entity when form changes
  const updateSelectedEntity = useCallback(() => {
    if (!selectedTextEntity) return;

    const updates: Partial<CanvasTextEntity> = {
      content,
      fontFamily,
      fontSize,
      fontWeight,
      fontStyle,
      color,
      textAlign,
      textDecoration: textDecoration as CanvasTextEntity['textDecoration'],
      textTransform,
      letterSpacing,
      lineHeight,
      textShadow: shadowEnabled ? shadow : undefined,
      textStroke: strokeEnabled ? stroke : undefined,
      backgroundColor: bgEnabled ? bgColor : undefined,
      backgroundPadding: bgEnabled ? bgPadding : undefined,
    };

    updateEntity(selectedTextEntity.id, updates);
  }, [
    selectedTextEntity,
    content,
    fontFamily,
    fontSize,
    fontWeight,
    fontStyle,
    color,
    textAlign,
    textDecoration,
    textTransform,
    letterSpacing,
    lineHeight,
    shadowEnabled,
    shadow,
    strokeEnabled,
    stroke,
    bgEnabled,
    bgColor,
    bgPadding,
    updateEntity,
  ]);

  // Auto-update selected entity on changes
  useEffect(() => {
    if (selectedTextEntity) {
      updateSelectedEntity();
    }
  }, [
    content,
    fontFamily,
    fontSize,
    fontWeight,
    fontStyle,
    color,
    textAlign,
    textDecoration,
    textTransform,
    letterSpacing,
    lineHeight,
    shadowEnabled,
    shadow,
    strokeEnabled,
    stroke,
    bgEnabled,
    bgColor,
    bgPadding,
  ]);

  // Add text to canvas
  const handleAddText = useCallback(() => {
    // Create at center of viewport (approximate)
    const x = 200 + Math.random() * 100;
    const y = 200 + Math.random() * 100;

    createText({
      x,
      y,
      content,
      fontFamily,
      fontSize,
      fontWeight,
      fontStyle,
      color,
      textAlign,
      textDecoration: textDecoration as CanvasTextEntity['textDecoration'],
      textTransform,
      letterSpacing,
      lineHeight,
      textShadow: shadowEnabled ? shadow : undefined,
      textStroke: strokeEnabled ? stroke : undefined,
      backgroundColor: bgEnabled ? bgColor : undefined,
      backgroundPadding: bgEnabled ? bgPadding : undefined,
    });

    // Save as defaults
    setTextDefaults({ fontFamily, fontSize, fontWeight, color, textAlign });
  }, [
    content,
    fontFamily,
    fontSize,
    fontWeight,
    fontStyle,
    color,
    textAlign,
    textDecoration,
    textTransform,
    letterSpacing,
    lineHeight,
    shadowEnabled,
    shadow,
    strokeEnabled,
    stroke,
    bgEnabled,
    bgColor,
    bgPadding,
    createText,
    setTextDefaults,
  ]);

  // Toggle text decoration
  const toggleDecoration = (decoration: 'underline' | 'line-through') => {
    setTextDecoration((prev) => {
      if (prev.includes(decoration)) {
        return prev.replace(decoration, '').trim() || 'none';
      }
      return prev === 'none' ? decoration : `${prev} ${decoration}`;
    });
  };

  return (
    <div className={styles.panel}>
      {/* Add Button */}
      <button className={styles.addButton} onClick={handleAddText}>
        <Plus size={18} />
        Add Text to Canvas
      </button>

      {/* Selection Status */}
      {selectedTextEntity && (
        <div className={styles.selectionStatus}>
          Editing: {selectedTextEntity.id.slice(0, 8)}...
        </div>
      )}

      {/* Text Content */}
      <div className={styles.section}>
        <label className={styles.label}>Text Content</label>
        <textarea
          className={styles.textarea}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Enter your text..."
          rows={3}
        />
      </div>

      {/* Font Selection */}
      <div className={styles.section}>
        <label className={styles.label}>Font Family</label>
        <select
          className={styles.select}
          value={fontFamily}
          onChange={(e) => setFontFamily(e.target.value)}
        >
          {FONT_OPTIONS.map((group) => (
            <optgroup key={group.group} label={group.group}>
              {group.fonts.map((font) => (
                <option key={font} value={font} style={{ fontFamily: font }}>
                  {font}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      {/* Size & Weight */}
      <div className={styles.section}>
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label}>
              Size <span className={styles.value}>{fontSize}px</span>
            </label>
            <input
              type="range"
              className={styles.slider}
              min={8}
              max={200}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
            />
            <div className={styles.presets}>
              {SIZE_PRESETS.map((size) => (
                <button
                  key={size}
                  className={`${styles.presetBtn} ${fontSize === size ? styles.active : ''}`}
                  onClick={() => setFontSize(size)}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label}>
              Weight <span className={styles.value}>{fontWeight}</span>
            </label>
            <input
              type="range"
              className={styles.slider}
              min={100}
              max={900}
              step={100}
              value={fontWeight}
              onChange={(e) => setFontWeight(Number(e.target.value))}
            />
          </div>
        </div>
      </div>

      {/* Style Buttons */}
      <div className={styles.section}>
        <label className={styles.label}>Style</label>
        <div className={styles.buttonGroup}>
          <button
            className={`${styles.iconBtn} ${fontWeight >= 700 ? styles.active : ''}`}
            onClick={() => setFontWeight((w) => (w >= 700 ? 400 : 700))}
            title="Bold"
          >
            <Bold size={16} />
          </button>
          <button
            className={`${styles.iconBtn} ${fontStyle === 'italic' ? styles.active : ''}`}
            onClick={() => setFontStyle((s) => (s === 'italic' ? 'normal' : 'italic'))}
            title="Italic"
          >
            <Italic size={16} />
          </button>
          <button
            className={`${styles.iconBtn} ${textDecoration.includes('underline') ? styles.active : ''}`}
            onClick={() => toggleDecoration('underline')}
            title="Underline"
          >
            <Underline size={16} />
          </button>
          <button
            className={`${styles.iconBtn} ${textDecoration.includes('line-through') ? styles.active : ''}`}
            onClick={() => toggleDecoration('line-through')}
            title="Strikethrough"
          >
            <Strikethrough size={16} />
          </button>
        </div>
      </div>

      {/* Alignment */}
      <div className={styles.section}>
        <label className={styles.label}>Alignment</label>
        <div className={styles.buttonGroup}>
          <button
            className={`${styles.iconBtn} ${textAlign === 'left' ? styles.active : ''}`}
            onClick={() => setTextAlign('left')}
            title="Align Left"
          >
            <AlignLeft size={16} />
          </button>
          <button
            className={`${styles.iconBtn} ${textAlign === 'center' ? styles.active : ''}`}
            onClick={() => setTextAlign('center')}
            title="Align Center"
          >
            <AlignCenter size={16} />
          </button>
          <button
            className={`${styles.iconBtn} ${textAlign === 'right' ? styles.active : ''}`}
            onClick={() => setTextAlign('right')}
            title="Align Right"
          >
            <AlignRight size={16} />
          </button>
          <button
            className={`${styles.iconBtn} ${textAlign === 'justify' ? styles.active : ''}`}
            onClick={() => setTextAlign('justify')}
            title="Justify"
          >
            <AlignJustify size={16} />
          </button>
        </div>
      </div>

      {/* Transform */}
      <div className={styles.section}>
        <label className={styles.label}>Transform</label>
        <div className={styles.buttonGroup}>
          <button
            className={`${styles.textBtn} ${textTransform === 'none' ? styles.active : ''}`}
            onClick={() => setTextTransform('none')}
          >
            Aa
          </button>
          <button
            className={`${styles.textBtn} ${textTransform === 'uppercase' ? styles.active : ''}`}
            onClick={() => setTextTransform('uppercase')}
          >
            AA
          </button>
          <button
            className={`${styles.textBtn} ${textTransform === 'lowercase' ? styles.active : ''}`}
            onClick={() => setTextTransform('lowercase')}
          >
            aa
          </button>
          <button
            className={`${styles.textBtn} ${textTransform === 'capitalize' ? styles.active : ''}`}
            onClick={() => setTextTransform('capitalize')}
          >
            Aa.
          </button>
        </div>
      </div>

      {/* Color */}
      <div className={styles.section}>
        <label className={styles.label}>Color</label>
        <div className={styles.colorRow}>
          <input
            type="color"
            className={styles.colorPicker}
            value={color}
            onChange={(e) => setColor(e.target.value)}
          />
          <input
            type="text"
            className={styles.colorHex}
            value={color.toUpperCase()}
            onChange={(e) => {
              let hex = e.target.value;
              if (!hex.startsWith('#')) hex = '#' + hex;
              if (/^#[0-9A-Fa-f]{6}$/.test(hex)) setColor(hex);
            }}
          />
        </div>
      </div>

      {/* Spacing */}
      <div className={styles.section}>
        <div className={styles.row}>
          <div className={styles.halfField}>
            <label className={styles.label}>
              Letter <span className={styles.value}>{letterSpacing}px</span>
            </label>
            <input
              type="range"
              className={styles.slider}
              min={-5}
              max={20}
              step={0.5}
              value={letterSpacing}
              onChange={(e) => setLetterSpacing(Number(e.target.value))}
            />
          </div>
          <div className={styles.halfField}>
            <label className={styles.label}>
              Line <span className={styles.value}>{lineHeight.toFixed(1)}</span>
            </label>
            <input
              type="range"
              className={styles.slider}
              min={0.8}
              max={3}
              step={0.1}
              value={lineHeight}
              onChange={(e) => setLineHeight(Number(e.target.value))}
            />
          </div>
        </div>
      </div>

      {/* Effects Section */}
      <div className={styles.section}>
        <button
          className={styles.sectionToggle}
          onClick={() => setShowEffects(!showEffects)}
        >
          <span>Text Effects</span>
          {showEffects ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {showEffects && (
          <div className={styles.effectsContent}>
            {/* Shadow */}
            <div className={styles.effectBlock}>
              <div className={styles.toggleRow}>
                <span>Shadow</span>
                <button
                  className={`${styles.toggle} ${shadowEnabled ? styles.active : ''}`}
                  onClick={() => setShadowEnabled(!shadowEnabled)}
                />
              </div>
              {shadowEnabled && (
                <div className={styles.effectControls}>
                  <div className={styles.row}>
                    <div className={styles.halfField}>
                      <label className={styles.miniLabel}>X: {shadow.offsetX}px</label>
                      <input
                        type="range"
                        className={styles.slider}
                        min={-20}
                        max={20}
                        value={shadow.offsetX}
                        onChange={(e) => setShadow({ ...shadow, offsetX: Number(e.target.value) })}
                      />
                    </div>
                    <div className={styles.halfField}>
                      <label className={styles.miniLabel}>Y: {shadow.offsetY}px</label>
                      <input
                        type="range"
                        className={styles.slider}
                        min={-20}
                        max={20}
                        value={shadow.offsetY}
                        onChange={(e) => setShadow({ ...shadow, offsetY: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                  <div className={styles.row}>
                    <div className={styles.halfField}>
                      <label className={styles.miniLabel}>Blur: {shadow.blur}px</label>
                      <input
                        type="range"
                        className={styles.slider}
                        min={0}
                        max={30}
                        value={shadow.blur}
                        onChange={(e) => setShadow({ ...shadow, blur: Number(e.target.value) })}
                      />
                    </div>
                    <div className={styles.halfField}>
                      <label className={styles.miniLabel}>Color</label>
                      <input
                        type="color"
                        className={styles.miniColorPicker}
                        value={shadow.color}
                        onChange={(e) => setShadow({ ...shadow, color: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Stroke */}
            <div className={styles.effectBlock}>
              <div className={styles.toggleRow}>
                <span>Outline</span>
                <button
                  className={`${styles.toggle} ${strokeEnabled ? styles.active : ''}`}
                  onClick={() => setStrokeEnabled(!strokeEnabled)}
                />
              </div>
              {strokeEnabled && (
                <div className={styles.effectControls}>
                  <div className={styles.row}>
                    <div className={styles.halfField}>
                      <label className={styles.miniLabel}>Width: {stroke.width}px</label>
                      <input
                        type="range"
                        className={styles.slider}
                        min={0.5}
                        max={10}
                        step={0.5}
                        value={stroke.width}
                        onChange={(e) => setStroke({ ...stroke, width: Number(e.target.value) })}
                      />
                    </div>
                    <div className={styles.halfField}>
                      <label className={styles.miniLabel}>Color</label>
                      <input
                        type="color"
                        className={styles.miniColorPicker}
                        value={stroke.color}
                        onChange={(e) => setStroke({ ...stroke, color: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Background */}
            <div className={styles.effectBlock}>
              <div className={styles.toggleRow}>
                <span>Background</span>
                <button
                  className={`${styles.toggle} ${bgEnabled ? styles.active : ''}`}
                  onClick={() => setBgEnabled(!bgEnabled)}
                />
              </div>
              {bgEnabled && (
                <div className={styles.effectControls}>
                  <div className={styles.row}>
                    <div className={styles.halfField}>
                      <label className={styles.miniLabel}>Color</label>
                      <input
                        type="color"
                        className={styles.miniColorPicker}
                        value={bgColor}
                        onChange={(e) => setBgColor(e.target.value)}
                      />
                    </div>
                    <div className={styles.halfField}>
                      <label className={styles.miniLabel}>Padding: {bgPadding}px</label>
                      <input
                        type="range"
                        className={styles.slider}
                        min={0}
                        max={32}
                        value={bgPadding}
                        onChange={(e) => setBgPadding(Number(e.target.value))}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TextToolPanel;
