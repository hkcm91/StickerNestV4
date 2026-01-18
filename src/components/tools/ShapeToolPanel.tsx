/**
 * StickerNest - Shape Tool Panel
 *
 * Native React shape tool panel with shapes, fills, strokes, and shadows.
 * Creates shape entities on canvas and edits selected shapes.
 */

import React, { useState, useCallback, useEffect } from 'react';
import {
  Plus,
  Square,
  Circle,
  Triangle,
  Hexagon,
  Star,
  Minus,
  ArrowRight,
  Heart,
  Diamond,
  Pentagon,
  Octagon,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useCanvasEntityStore } from '../../state/useCanvasEntityStore';
import { useToolStore } from '../../state/useToolStore';
import type { CanvasVectorEntity } from '../../types/canvasEntity';
import type { VectorShapeType } from '../../types/entities';
import styles from './ShapeToolPanel.module.css';

// Shape options with icons
const SHAPE_OPTIONS: { type: VectorShapeType; icon: React.ElementType; label: string }[] = [
  { type: 'rectangle', icon: Square, label: 'Rectangle' },
  { type: 'circle', icon: Circle, label: 'Circle' },
  { type: 'triangle', icon: Triangle, label: 'Triangle' },
  { type: 'ellipse', icon: Circle, label: 'Ellipse' },
  { type: 'polygon', icon: Hexagon, label: 'Polygon' },
  { type: 'star', icon: Star, label: 'Star' },
  { type: 'diamond', icon: Diamond, label: 'Diamond' },
  { type: 'heart', icon: Heart, label: 'Heart' },
  { type: 'line', icon: Minus, label: 'Line' },
  { type: 'arrow', icon: ArrowRight, label: 'Arrow' },
];

const COLOR_PRESETS = [
  '#8b5cf6', '#ec4899', '#06b6d4', '#22c55e', '#f97316',
  '#ef4444', '#eab308', '#e2e8f0', '#64748b', '#1e293b',
];

interface ShapeToolPanelProps {
  canvasId?: string;
}

export const ShapeToolPanel: React.FC<ShapeToolPanelProps> = ({ canvasId }) => {
  // Entity store
  const createVector = useCanvasEntityStore((s) => s.createVector);
  const updateEntity = useCanvasEntityStore((s) => s.updateEntity);
  const selectedIds = useCanvasEntityStore((s) => s.selection.selectedIds);
  const entities = useCanvasEntityStore((s) => s.entities);

  // Tool store
  const activeTool = useToolStore((s) => s.activeTool);
  const shapeDefaults = useToolStore((s) => s.shapeDefaults);
  const setShapeDefaults = useToolStore((s) => s.setShapeDefaults);

  // Local state
  const [shapeType, setShapeType] = useState<VectorShapeType>(
    activeTool.category === 'shape' && activeTool.shapeType ? activeTool.shapeType : 'rectangle'
  );
  const [fill, setFill] = useState(shapeDefaults.fill || '#8b5cf6');
  const [fillOpacity, setFillOpacity] = useState(shapeDefaults.fillOpacity ?? 1);
  const [stroke, setStroke] = useState(shapeDefaults.stroke || '#ffffff');
  const [strokeWidth, setStrokeWidth] = useState(shapeDefaults.strokeWidth ?? 0);
  const [strokeOpacity, setStrokeOpacity] = useState(1);
  const [cornerRadius, setCornerRadius] = useState(shapeDefaults.cornerRadius ?? 0);

  // Shape-specific
  const [sides, setSides] = useState(6);
  const [starPoints, setStarPoints] = useState(5);
  const [innerRadius, setInnerRadius] = useState(0.5);

  // Shadow
  const [shadowEnabled, setShadowEnabled] = useState(false);
  const [shadowOffsetX, setShadowOffsetX] = useState(4);
  const [shadowOffsetY, setShadowOffsetY] = useState(4);
  const [shadowBlur, setShadowBlur] = useState(8);
  const [shadowColor, setShadowColor] = useState('#000000');
  const [shadowOpacity, setShadowOpacity] = useState(0.3);

  // Collapsible sections
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Get selected shape entity
  const selectedShapeEntity = Array.from(selectedIds)
    .map((id) => entities.get(id))
    .find((e): e is CanvasVectorEntity => e?.type === 'vector');

  // Sync form with selected entity
  useEffect(() => {
    if (selectedShapeEntity) {
      setShapeType(selectedShapeEntity.shapeType || 'rectangle');
      setFill(selectedShapeEntity.fill || '#8b5cf6');
      setFillOpacity(selectedShapeEntity.fillOpacity ?? 1);
      setStroke(selectedShapeEntity.stroke || '#ffffff');
      setStrokeWidth(selectedShapeEntity.strokeWidth ?? 0);
      setStrokeOpacity(selectedShapeEntity.strokeOpacity ?? 1);
      setCornerRadius(selectedShapeEntity.cornerRadius ?? 0);
      setSides(selectedShapeEntity.sides ?? 6);
      setStarPoints(selectedShapeEntity.points ?? 5);
      setInnerRadius(selectedShapeEntity.innerRadius ?? 0.5);

      if (selectedShapeEntity.shadow?.enabled) {
        setShadowEnabled(true);
        setShadowOffsetX(selectedShapeEntity.shadow.offsetX ?? 4);
        setShadowOffsetY(selectedShapeEntity.shadow.offsetY ?? 4);
        setShadowBlur(selectedShapeEntity.shadow.blur ?? 8);
        setShadowColor(selectedShapeEntity.shadow.color ?? '#000000');
        setShadowOpacity(selectedShapeEntity.shadow.opacity ?? 0.3);
      } else {
        setShadowEnabled(false);
      }
    }
  }, [selectedShapeEntity?.id]);

  // Update selected entity when form changes
  const updateSelectedEntity = useCallback(() => {
    if (!selectedShapeEntity) return;

    const updates: Partial<CanvasVectorEntity> = {
      shapeType,
      fill,
      fillOpacity,
      stroke,
      strokeWidth,
      strokeOpacity,
      cornerRadius,
      sides,
      points: starPoints,
      innerRadius,
      shadow: shadowEnabled
        ? {
            enabled: true,
            offsetX: shadowOffsetX,
            offsetY: shadowOffsetY,
            blur: shadowBlur,
            spread: 0,
            color: shadowColor,
            opacity: shadowOpacity,
          }
        : undefined,
    };

    updateEntity(selectedShapeEntity.id, updates);
  }, [
    selectedShapeEntity,
    shapeType,
    fill,
    fillOpacity,
    stroke,
    strokeWidth,
    strokeOpacity,
    cornerRadius,
    sides,
    starPoints,
    innerRadius,
    shadowEnabled,
    shadowOffsetX,
    shadowOffsetY,
    shadowBlur,
    shadowColor,
    shadowOpacity,
    updateEntity,
  ]);

  // Auto-update selected entity on changes
  useEffect(() => {
    if (selectedShapeEntity) {
      updateSelectedEntity();
    }
  }, [
    fill,
    fillOpacity,
    stroke,
    strokeWidth,
    strokeOpacity,
    cornerRadius,
    sides,
    starPoints,
    innerRadius,
    shadowEnabled,
    shadowOffsetX,
    shadowOffsetY,
    shadowBlur,
    shadowColor,
    shadowOpacity,
  ]);

  // Add shape to canvas
  const handleAddShape = useCallback(() => {
    const x = 200 + Math.random() * 100;
    const y = 200 + Math.random() * 100;

    createVector({
      x,
      y,
      shapeType,
      fill,
      fillOpacity,
      stroke,
      strokeWidth,
      strokeOpacity,
      cornerRadius,
      sides,
      points: starPoints,
      innerRadius,
      shadow: shadowEnabled
        ? {
            enabled: true,
            offsetX: shadowOffsetX,
            offsetY: shadowOffsetY,
            blur: shadowBlur,
            spread: 0,
            color: shadowColor,
            opacity: shadowOpacity,
          }
        : undefined,
    });

    // Save as defaults
    setShapeDefaults({ fill, fillOpacity, stroke, strokeWidth, cornerRadius });
  }, [
    shapeType,
    fill,
    fillOpacity,
    stroke,
    strokeWidth,
    strokeOpacity,
    cornerRadius,
    sides,
    starPoints,
    innerRadius,
    shadowEnabled,
    shadowOffsetX,
    shadowOffsetY,
    shadowBlur,
    shadowColor,
    shadowOpacity,
    createVector,
    setShapeDefaults,
  ]);

  return (
    <div className={styles.panel}>
      {/* Add Button */}
      <button className={styles.addButton} onClick={handleAddShape}>
        <Plus size={18} />
        Add {SHAPE_OPTIONS.find((s) => s.type === shapeType)?.label || 'Shape'} to Canvas
      </button>

      {/* Selection Status */}
      {selectedShapeEntity && (
        <div className={styles.selectionStatus}>
          Editing: {selectedShapeEntity.id.slice(0, 8)}...
        </div>
      )}

      {/* Shape Selection */}
      <div className={styles.section}>
        <label className={styles.label}>Shape</label>
        <div className={styles.shapeGrid}>
          {SHAPE_OPTIONS.map((shape) => {
            const Icon = shape.icon;
            return (
              <button
                key={shape.type}
                className={`${styles.shapeBtn} ${shapeType === shape.type ? styles.active : ''}`}
                onClick={() => setShapeType(shape.type)}
                title={shape.label}
              >
                <Icon size={20} />
              </button>
            );
          })}
        </div>
      </div>

      {/* Fill Color */}
      <div className={styles.section}>
        <label className={styles.label}>
          Fill <span className={styles.value}>{Math.round(fillOpacity * 100)}%</span>
        </label>
        <div className={styles.colorRow}>
          <input
            type="color"
            className={styles.colorPicker}
            value={fill}
            onChange={(e) => setFill(e.target.value)}
          />
          <input
            type="text"
            className={styles.colorHex}
            value={fill.toUpperCase()}
            onChange={(e) => {
              let hex = e.target.value;
              if (!hex.startsWith('#')) hex = '#' + hex;
              if (/^#[0-9A-Fa-f]{6}$/.test(hex)) setFill(hex);
            }}
          />
        </div>
        <div className={styles.colorPresets}>
          {COLOR_PRESETS.map((color) => (
            <button
              key={color}
              className={`${styles.colorPreset} ${fill === color ? styles.active : ''}`}
              style={{ backgroundColor: color }}
              onClick={() => setFill(color)}
            />
          ))}
        </div>
        <input
          type="range"
          className={styles.slider}
          min={0}
          max={1}
          step={0.01}
          value={fillOpacity}
          onChange={(e) => setFillOpacity(Number(e.target.value))}
        />
      </div>

      {/* Stroke */}
      <div className={styles.section}>
        <label className={styles.label}>
          Stroke <span className={styles.value}>{strokeWidth}px</span>
        </label>
        <div className={styles.colorRow}>
          <input
            type="color"
            className={styles.colorPicker}
            value={stroke}
            onChange={(e) => setStroke(e.target.value)}
          />
          <input
            type="range"
            className={styles.slider}
            min={0}
            max={20}
            value={strokeWidth}
            onChange={(e) => setStrokeWidth(Number(e.target.value))}
          />
        </div>
      </div>

      {/* Corner Radius (for rectangles) */}
      {(shapeType === 'rectangle' || shapeType === 'roundedRect') && (
        <div className={styles.section}>
          <label className={styles.label}>
            Corner Radius <span className={styles.value}>{cornerRadius}px</span>
          </label>
          <input
            type="range"
            className={styles.slider}
            min={0}
            max={100}
            value={cornerRadius}
            onChange={(e) => setCornerRadius(Number(e.target.value))}
          />
        </div>
      )}

      {/* Polygon Sides */}
      {shapeType === 'polygon' && (
        <div className={styles.section}>
          <label className={styles.label}>
            Sides <span className={styles.value}>{sides}</span>
          </label>
          <input
            type="range"
            className={styles.slider}
            min={3}
            max={12}
            value={sides}
            onChange={(e) => setSides(Number(e.target.value))}
          />
        </div>
      )}

      {/* Star Points */}
      {shapeType === 'star' && (
        <div className={styles.section}>
          <div className={styles.row}>
            <div className={styles.halfField}>
              <label className={styles.label}>
                Points <span className={styles.value}>{starPoints}</span>
              </label>
              <input
                type="range"
                className={styles.slider}
                min={3}
                max={12}
                value={starPoints}
                onChange={(e) => setStarPoints(Number(e.target.value))}
              />
            </div>
            <div className={styles.halfField}>
              <label className={styles.label}>
                Inner <span className={styles.value}>{Math.round(innerRadius * 100)}%</span>
              </label>
              <input
                type="range"
                className={styles.slider}
                min={0.1}
                max={0.9}
                step={0.05}
                value={innerRadius}
                onChange={(e) => setInnerRadius(Number(e.target.value))}
              />
            </div>
          </div>
        </div>
      )}

      {/* Shadow Section */}
      <div className={styles.section}>
        <button
          className={styles.sectionToggle}
          onClick={() => setShowAdvanced(!showAdvanced)}
        >
          <span>Shadow & Effects</span>
          {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {showAdvanced && (
          <div className={styles.effectsContent}>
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
                      <label className={styles.miniLabel}>X: {shadowOffsetX}px</label>
                      <input
                        type="range"
                        className={styles.slider}
                        min={-50}
                        max={50}
                        value={shadowOffsetX}
                        onChange={(e) => setShadowOffsetX(Number(e.target.value))}
                      />
                    </div>
                    <div className={styles.halfField}>
                      <label className={styles.miniLabel}>Y: {shadowOffsetY}px</label>
                      <input
                        type="range"
                        className={styles.slider}
                        min={-50}
                        max={50}
                        value={shadowOffsetY}
                        onChange={(e) => setShadowOffsetY(Number(e.target.value))}
                      />
                    </div>
                  </div>
                  <div className={styles.row}>
                    <div className={styles.halfField}>
                      <label className={styles.miniLabel}>Blur: {shadowBlur}px</label>
                      <input
                        type="range"
                        className={styles.slider}
                        min={0}
                        max={50}
                        value={shadowBlur}
                        onChange={(e) => setShadowBlur(Number(e.target.value))}
                      />
                    </div>
                    <div className={styles.halfField}>
                      <label className={styles.miniLabel}>Opacity: {Math.round(shadowOpacity * 100)}%</label>
                      <input
                        type="range"
                        className={styles.slider}
                        min={0}
                        max={1}
                        step={0.05}
                        value={shadowOpacity}
                        onChange={(e) => setShadowOpacity(Number(e.target.value))}
                      />
                    </div>
                  </div>
                  <div className={styles.row}>
                    <div className={styles.field}>
                      <label className={styles.miniLabel}>Color</label>
                      <input
                        type="color"
                        className={styles.miniColorPicker}
                        value={shadowColor}
                        onChange={(e) => setShadowColor(e.target.value)}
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

export default ShapeToolPanel;
