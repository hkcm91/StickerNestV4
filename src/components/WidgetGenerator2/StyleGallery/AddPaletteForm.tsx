/**
 * StyleGallery - AddPaletteForm Component
 * Form for adding new color palettes to the gallery
 */

import type { ColorPalette, PaletteColor } from '../../../services/enhancedAIGenerator';

export interface AddPaletteFormProps {
  palette: Partial<ColorPalette> | null;
  onPaletteChange: (palette: Partial<ColorPalette> | null) => void;
  onSave: () => void;
  onCancel: () => void;
}

export function AddPaletteForm({ palette, onPaletteChange, onSave, onCancel }: AddPaletteFormProps) {
  const colors = palette?.colors || [];

  const addColor = () => {
    onPaletteChange({
      ...palette,
      colors: [...colors, { hex: '#ffffff' }]
    });
  };

  const updateColor = (index: number, updates: Partial<PaletteColor>) => {
    const newColors = [...colors];
    newColors[index] = { ...newColors[index], ...updates };
    onPaletteChange({ ...palette, colors: newColors });
  };

  const removeColor = (index: number) => {
    onPaletteChange({
      ...palette,
      colors: colors.filter((_, i) => i !== index)
    });
  };

  return (
    <div className="add-palette-form">
      <div className="form-header">
        <h5>Add Color Palette</h5>
        <button className="close-btn" onClick={onCancel}>×</button>
      </div>

      <div className="palette-form-content">
        <div className="form-row">
          <div className="form-group">
            <label>Palette Name *</label>
            <input
              type="text"
              value={palette?.name || ''}
              onChange={(e) => onPaletteChange({ ...palette, name: e.target.value })}
              placeholder="e.g., Ocean Blues"
            />
          </div>

          <div className="form-group">
            <label>Harmony</label>
            <select
              value={palette?.harmony || 'custom'}
              onChange={(e) => onPaletteChange({ ...palette, harmony: e.target.value as ColorPalette['harmony'] })}
            >
              <option value="custom">Custom</option>
              <option value="complementary">Complementary</option>
              <option value="analogous">Analogous</option>
              <option value="triadic">Triadic</option>
              <option value="split-complementary">Split-Complementary</option>
              <option value="tetradic">Tetradic</option>
              <option value="monochromatic">Monochromatic</option>
            </select>
          </div>
        </div>

        {/* Color Swatches Preview */}
        <div className="palette-preview">
          {colors.map((color, i) => (
            <div
              key={i}
              className="preview-swatch"
              style={{ backgroundColor: color.hex }}
            />
          ))}
        </div>

        {/* Color Inputs */}
        <div className="colors-list">
          {colors.map((color, index) => (
            <div key={index} className="color-row">
              <input
                type="color"
                value={color.hex}
                onChange={(e) => updateColor(index, { hex: e.target.value })}
              />
              <input
                type="text"
                value={color.hex}
                onChange={(e) => updateColor(index, { hex: e.target.value })}
                placeholder="#000000"
                className="hex-input"
              />
              <input
                type="text"
                value={color.name || ''}
                onChange={(e) => updateColor(index, { name: e.target.value })}
                placeholder="Color name"
                className="name-input"
              />
              <select
                value={color.role || 'custom'}
                onChange={(e) => updateColor(index, { role: e.target.value as PaletteColor['role'] })}
                className="role-select"
              >
                <option value="custom">Custom</option>
                <option value="primary">Primary</option>
                <option value="secondary">Secondary</option>
                <option value="accent">Accent</option>
                <option value="background">Background</option>
                <option value="text">Text</option>
                <option value="border">Border</option>
              </select>
              <input
                type="text"
                value={color.cssVar || ''}
                onChange={(e) => updateColor(index, { cssVar: e.target.value })}
                placeholder="--var-name"
                className="var-input"
              />
              <button className="remove-color-btn" onClick={() => removeColor(index)}>×</button>
            </div>
          ))}
        </div>

        <button className="add-color-btn" onClick={addColor}>
          + Add Color
        </button>
      </div>

      <div className="form-actions">
        <button className="cancel-btn" onClick={onCancel}>Cancel</button>
        <button
          className="save-btn"
          onClick={onSave}
          disabled={!palette?.name || !colors.length}
        >
          Save Palette
        </button>
      </div>

      <style>{`
        .add-palette-form {
          background: var(--bg-tertiary, #252525);
          border-radius: 8px;
          padding: 16px;
          margin-bottom: 16px;
        }

        .form-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
        }

        .form-header h5 {
          margin: 0;
          font-size: 14px;
        }

        .close-btn {
          width: 28px;
          height: 28px;
          padding: 0;
          background: var(--bg-quaternary, #1a1a1a);
          border: none;
          border-radius: 50%;
          color: var(--text-secondary, #888);
          font-size: 18px;
          cursor: pointer;
        }

        .form-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
          margin-bottom: 16px;
        }

        .form-group label {
          display: block;
          font-size: 12px;
          color: var(--text-secondary, #888);
          margin-bottom: 6px;
        }

        .form-group input,
        .form-group select {
          width: 100%;
          padding: 8px 12px;
          background: var(--bg-quaternary, #1a1a1a);
          border: 1px solid var(--border-color, #333);
          border-radius: 6px;
          color: var(--text-primary, #fff);
          font-size: 13px;
        }

        .palette-preview {
          display: flex;
          height: 48px;
          border-radius: 8px;
          overflow: hidden;
          margin-bottom: 16px;
        }

        .preview-swatch {
          flex: 1;
          min-width: 40px;
        }

        .colors-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin-bottom: 12px;
        }

        .color-row {
          display: flex;
          gap: 8px;
          align-items: center;
        }

        .color-row input[type="color"] {
          width: 40px;
          height: 36px;
          padding: 2px;
          border: 1px solid var(--border-color, #333);
          border-radius: 6px;
          cursor: pointer;
        }

        .color-row .hex-input {
          width: 90px;
          padding: 8px;
          background: var(--bg-quaternary, #1a1a1a);
          border: 1px solid var(--border-color, #333);
          border-radius: 6px;
          color: var(--text-primary, #fff);
          font-family: monospace;
          font-size: 12px;
        }

        .color-row .name-input {
          flex: 1;
          padding: 8px;
          background: var(--bg-quaternary, #1a1a1a);
          border: 1px solid var(--border-color, #333);
          border-radius: 6px;
          color: var(--text-primary, #fff);
          font-size: 12px;
        }

        .color-row .role-select {
          width: 100px;
          padding: 8px;
          background: var(--bg-quaternary, #1a1a1a);
          border: 1px solid var(--border-color, #333);
          border-radius: 6px;
          color: var(--text-primary, #fff);
          font-size: 11px;
        }

        .color-row .var-input {
          width: 110px;
          padding: 8px;
          background: var(--bg-quaternary, #1a1a1a);
          border: 1px solid var(--border-color, #333);
          border-radius: 6px;
          color: var(--text-primary, #fff);
          font-family: monospace;
          font-size: 11px;
        }

        .remove-color-btn {
          width: 28px;
          height: 28px;
          padding: 0;
          background: transparent;
          border: 1px solid var(--border-color, #333);
          border-radius: 4px;
          color: var(--text-muted, #666);
          cursor: pointer;
        }

        .remove-color-btn:hover {
          background: var(--error-color, #e74c3c);
          border-color: var(--error-color, #e74c3c);
          color: white;
        }

        .add-color-btn {
          width: 100%;
          padding: 10px;
          background: var(--bg-quaternary, #1a1a1a);
          border: 1px dashed var(--border-color, #333);
          border-radius: 6px;
          color: var(--text-secondary, #888);
          cursor: pointer;
          font-size: 13px;
        }

        .add-color-btn:hover {
          border-color: var(--accent-color, #667eea);
          color: var(--accent-color, #667eea);
        }

        .form-actions {
          display: flex;
          justify-content: flex-end;
          gap: 8px;
          margin-top: 16px;
        }

        .cancel-btn, .save-btn {
          padding: 8px 16px;
          border-radius: 6px;
          font-size: 13px;
          cursor: pointer;
        }

        .cancel-btn {
          background: transparent;
          border: 1px solid var(--border-color, #333);
          color: var(--text-secondary, #888);
        }

        .save-btn {
          background: linear-gradient(135deg, #667eea, #764ba2);
          border: none;
          color: white;
        }

        .save-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  );
}

export default AddPaletteForm;
