/**
 * HomeBuilder Widget - Building Controls UI
 *
 * Control panel for the home builder with mode selection,
 * configuration options, and actions.
 */

import {
  useBuildingStore,
  useBuildingMode,
  useWalls,
  useFloors,
  useSelectionState,
  useGridConfig,
} from '../store/useBuildingStore';
import type { BuildingMode } from '../types';

// Icons as simple SVG components
const Icons = {
  cursor: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z" />
    </svg>
  ),
  wall: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <line x1="3" y1="9" x2="21" y2="9" />
      <line x1="3" y1="15" x2="21" y2="15" />
      <line x1="9" y1="3" x2="9" y2="21" />
      <line x1="15" y1="3" x2="15" y2="21" />
    </svg>
  ),
  floor: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 2L2 7l10 5 10-5-10-5z" />
      <path d="M2 17l10 5 10-5" />
      <path d="M2 12l10 5 10-5" />
    </svg>
  ),
  eraser: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M20 20H7L3 16a1 1 0 010-1.41l11-11a1 1 0 011.41 0l5 5a1 1 0 010 1.41L9 21" />
      <line x1="18" y1="13" x2="11" y2="20" />
    </svg>
  ),
  trash: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="3,6 5,6 21,6" />
      <path d="M19,6v14a2,2,0,0,1-2,2H7a2,2,0,0,1-2-2V6m3,0V4a2,2,0,0,1,2-2h4a2,2,0,0,1,2,2V6" />
    </svg>
  ),
  grid: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="7" height="7" />
      <rect x="14" y="3" width="7" height="7" />
      <rect x="14" y="14" width="7" height="7" />
      <rect x="3" y="14" width="7" height="7" />
    </svg>
  ),
  save: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z" />
      <polyline points="17,21 17,13 7,13 7,21" />
      <polyline points="7,3 7,8 15,8" />
    </svg>
  ),
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    padding: '12px',
    background: 'var(--sn-bg-primary, #0f0f19)',
    color: 'var(--sn-text-primary, #e2e8f0)',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    fontSize: '13px',
    height: '100%',
    overflow: 'auto',
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  group: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    padding: '8px',
    borderRadius: '6px',
    border: '1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2))',
    background: 'var(--sn-bg-tertiary, #252538)',
  },
  groupTitle: {
    fontSize: '10px',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.4px',
    color: 'var(--sn-text-secondary, #94a3b8)',
  },
  sectionTitle: {
    fontSize: '11px',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    color: 'var(--sn-text-secondary, #94a3b8)',
    marginBottom: '4px',
  },
  toolGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '6px',
  },
  toolButton: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    padding: '10px 6px',
    border: '1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2))',
    borderRadius: '6px',
    background: 'var(--sn-bg-secondary, #1a1a2e)',
    color: 'var(--sn-text-primary, #e2e8f0)',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  toolButtonActive: {
    background: 'var(--sn-accent-primary, #8b5cf6)',
    borderColor: 'var(--sn-accent-primary, #8b5cf6)',
    color: 'white',
  },
  toolIcon: {
    width: '20px',
    height: '20px',
  },
  toolLabel: {
    fontSize: '10px',
    fontWeight: 500,
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: '12px',
    color: 'var(--sn-text-secondary, #94a3b8)',
  },
  input: {
    width: '80px',
    padding: '4px 8px',
    border: '1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2))',
    borderRadius: '4px',
    background: 'var(--sn-bg-secondary, #1a1a2e)',
    color: 'var(--sn-text-primary, #e2e8f0)',
    fontSize: '12px',
  },
  select: {
    width: '110px',
    padding: '4px 8px',
    border: '1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2))',
    borderRadius: '4px',
    background: 'var(--sn-bg-secondary, #1a1a2e)',
    color: 'var(--sn-text-primary, #e2e8f0)',
    fontSize: '12px',
  },
  colorInput: {
    width: '32px',
    height: '24px',
    padding: '0',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  range: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  rangeInput: {
    width: '110px',
  },
  rangeValue: {
    minWidth: '32px',
    textAlign: 'right',
    fontSize: '11px',
    color: 'var(--sn-text-secondary, #94a3b8)',
  },
  checkbox: {
    accentColor: 'var(--sn-accent-primary, #8b5cf6)',
  },
  button: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '8px 12px',
    border: '1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2))',
    borderRadius: '6px',
    background: 'var(--sn-bg-secondary, #1a1a2e)',
    color: 'var(--sn-text-primary, #e2e8f0)',
    cursor: 'pointer',
    fontSize: '12px',
    fontWeight: 500,
    transition: 'all 0.15s ease',
  },
  buttonDanger: {
    borderColor: 'var(--sn-error, #ef4444)',
    color: 'var(--sn-error, #ef4444)',
  },
  stats: {
    display: 'flex',
    gap: '12px',
    padding: '8px',
    background: 'var(--sn-bg-tertiary, #252538)',
    borderRadius: '6px',
    fontSize: '11px',
  },
  stat: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    fontSize: '16px',
    fontWeight: 600,
    color: 'var(--sn-accent-primary, #8b5cf6)',
  },
  statLabel: {
    color: 'var(--sn-text-secondary, #94a3b8)',
  },
  hint: {
    padding: '8px',
    background: 'var(--sn-bg-tertiary, #252538)',
    borderRadius: '6px',
    fontSize: '11px',
    color: 'var(--sn-text-secondary, #94a3b8)',
    lineHeight: 1.4,
  },
};

interface BuildingControlsProps {
  onExport?: (data: object) => void;
  onImport?: () => void;
}

export function BuildingControls({ onExport, onImport }: BuildingControlsProps) {
  const mode = useBuildingMode();
  const walls = useWalls();
  const floors = useFloors();
  const selection = useSelectionState();
  const grid = useGridConfig();

  const setMode = useBuildingStore((s) => s.setMode);
  const setGrid = useBuildingStore((s) => s.setGrid);
  const setWallHeight = useBuildingStore((s) => s.setWallHeight);
  const setWallMaterial = useBuildingStore((s) => s.setWallMaterial);
  const setFloorMaterial = useBuildingStore((s) => s.setFloorMaterial);
  const deleteSelected = useBuildingStore((s) => s.deleteSelected);
  const clearAll = useBuildingStore((s) => s.clearAll);
  const exportBuilding = useBuildingStore((s) => s.exportBuilding);
  const wallHeight = useBuildingStore((s) => s.wallHeight);
  const wallMaterial = useBuildingStore((s) => s.wallMaterial);
  const floorMaterial = useBuildingStore((s) => s.floorMaterial);

  const toNumber = (value: string, fallback: number) => {
    const next = parseFloat(value);
    return Number.isFinite(next) ? next : fallback;
  };

  const toInt = (value: string, fallback: number) => {
    const next = parseInt(value, 10);
    return Number.isFinite(next) ? next : fallback;
  };

  const tools: { mode: BuildingMode; icon: React.ReactNode; label: string }[] = [
    { mode: 'select', icon: Icons.cursor, label: 'Select' },
    { mode: 'wall', icon: Icons.wall, label: 'Wall' },
    { mode: 'floor', icon: Icons.floor, label: 'Floor' },
    { mode: 'erase', icon: Icons.eraser, label: 'Erase' },
  ];

  const handleExport = () => {
    const data = exportBuilding();
    if (onExport) {
      onExport(data);
    } else {
      // Fallback: download as JSON
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `building-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const getModeHint = () => {
    switch (mode) {
      case 'wall':
        return 'Click to set start point, click again to place wall. Right-click or Escape to cancel.';
      case 'floor':
        return 'Click to add corner points. Double-click or press Enter when done (min 3 points). Right-click to cancel.';
      case 'erase':
        return 'Click on walls or floors to delete them.';
      case 'select':
        return 'Click to select elements. Use Delete key to remove selected.';
      default:
        return '';
    }
  };

  return (
    <div style={styles.container}>
      {/* Stats */}
      <div style={styles.stats}>
        <div style={styles.stat}>
          <span style={styles.statValue}>{walls.length}</span>
          <span style={styles.statLabel}>Walls</span>
        </div>
        <div style={styles.stat}>
          <span style={styles.statValue}>{floors.length}</span>
          <span style={styles.statLabel}>Floors</span>
        </div>
        <div style={styles.stat}>
          <span style={styles.statValue}>{selection.selectedIds.length}</span>
          <span style={styles.statLabel}>Selected</span>
        </div>
      </div>

      {/* Tools */}
      <div style={styles.section}>
        <div style={styles.sectionTitle}>Tools</div>
        <div style={styles.toolGrid}>
          {tools.map((tool) => (
            <button
              key={tool.mode}
              style={{
                ...styles.toolButton,
                ...(mode === tool.mode ? styles.toolButtonActive : {}),
              }}
              onClick={() => setMode(tool.mode)}
            >
              <div style={styles.toolIcon}>{tool.icon}</div>
              <span style={styles.toolLabel}>{tool.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Mode hint */}
      {getModeHint() && <div style={styles.hint}>{getModeHint()}</div>}

      {/* Wall Settings */}
      <div style={styles.section}>
        <div style={styles.sectionTitle}>Wall Settings</div>
        <div style={styles.row}>
          <span style={styles.label}>Height (m)</span>
          <input
            type="number"
            style={styles.input}
            value={wallHeight}
            min={0.5}
            max={10}
            step={0.1}
            onChange={(e) => setWallHeight(parseFloat(e.target.value) || 2.5)}
          />
        </div>
        <div style={styles.row}>
          <span style={styles.label}>Color</span>
          <input
            type="color"
            style={styles.colorInput}
            value={wallMaterial.color}
            onChange={(e) => setWallMaterial({ color: e.target.value })}
          />
        </div>
      </div>

      {/* Floor Settings */}
      <div style={styles.section}>
        <div style={styles.sectionTitle}>Floor Settings</div>
        <div style={styles.row}>
          <span style={styles.label}>Color</span>
          <input
            type="color"
            style={styles.colorInput}
            value={floorMaterial.color}
            onChange={(e) => setFloorMaterial({ color: e.target.value })}
          />
        </div>
      </div>

      {/* Grid Settings */}
      <div style={styles.section}>
        <div style={styles.sectionTitle}>Grid</div>
        <div style={styles.group}>
          <div style={styles.groupTitle}>Behavior</div>
          <div style={styles.row}>
            <span style={styles.label}>Snap to Grid</span>
            <input
              type="checkbox"
              style={styles.checkbox}
              checked={grid.enabled}
              onChange={(e) => setGrid({ enabled: e.target.checked })}
            />
          </div>
          <div style={styles.row}>
            <span style={styles.label}>Show Grid</span>
            <input
              type="checkbox"
              style={styles.checkbox}
              checked={grid.visible}
              onChange={(e) => setGrid({ visible: e.target.checked })}
            />
          </div>
        </div>
        <div style={styles.group}>
          <div style={styles.groupTitle}>Spacing</div>
          <div style={styles.row}>
            <span style={styles.label}>Cell Size (m)</span>
            <input
              type="number"
              style={styles.input}
              value={grid.cellSize}
              min={0.1}
              max={5}
              step={0.05}
              onChange={(e) => setGrid({ cellSize: toNumber(e.target.value, grid.cellSize) })}
            />
          </div>
          <div style={styles.row}>
            <span style={styles.label}>Extent (m)</span>
            <input
              type="number"
              style={styles.input}
              value={grid.extent}
              min={2}
              max={50}
              step={1}
              onChange={(e) => setGrid({ extent: toNumber(e.target.value, grid.extent) })}
            />
          </div>
        </div>
        <div style={styles.group}>
          <div style={styles.groupTitle}>Appearance</div>
          <div style={styles.row}>
            <span style={styles.label}>Type</span>
            <select
              style={styles.select}
              value={grid.type}
              onChange={(e) => setGrid({ type: e.target.value as 'fancy' | 'simple' })}
            >
              <option value="fancy">Detailed</option>
              <option value="simple">Simple</option>
            </select>
          </div>
          <div style={styles.row}>
            <span style={styles.label}>Color</span>
            <input
              type="color"
              style={styles.colorInput}
              value={grid.color}
              onChange={(e) => setGrid({ color: e.target.value })}
            />
          </div>
          <div style={styles.row}>
            <span style={styles.label}>Opacity</span>
            <div style={styles.range}>
              <input
                type="range"
                style={styles.rangeInput}
                min={0}
                max={1}
                step={0.05}
                value={grid.opacity}
                onChange={(e) => setGrid({ opacity: toNumber(e.target.value, grid.opacity) })}
              />
              <span style={styles.rangeValue}>{grid.opacity.toFixed(2)}</span>
            </div>
          </div>
          <div style={styles.row}>
            <span style={styles.label}>Line Thickness</span>
            <input
              type="number"
              style={styles.input}
              value={grid.lineThickness}
              min={0.1}
              max={5}
              step={0.1}
              onChange={(e) => setGrid({ lineThickness: toNumber(e.target.value, grid.lineThickness) })}
            />
          </div>
        </div>
        <div style={styles.group}>
          <div style={styles.groupTitle}>Sections</div>
          <div style={styles.row}>
            <span style={styles.label}>Show Sections</span>
            <input
              type="checkbox"
              style={styles.checkbox}
              checked={grid.showSections}
              onChange={(e) => setGrid({ showSections: e.target.checked })}
            />
          </div>
          <div style={styles.row}>
            <span style={styles.label}>Section Size</span>
            <input
              type="number"
              style={styles.input}
              value={grid.sectionSize}
              min={2}
              max={12}
              step={1}
              disabled={!grid.showSections}
              onChange={(e) => setGrid({ sectionSize: toInt(e.target.value, grid.sectionSize) })}
            />
          </div>
          <div style={styles.row}>
            <span style={styles.label}>Section Thickness</span>
            <input
              type="number"
              style={styles.input}
              value={grid.sectionThickness}
              min={0.1}
              max={8}
              step={0.1}
              disabled={!grid.showSections}
              onChange={(e) => setGrid({ sectionThickness: toNumber(e.target.value, grid.sectionThickness) })}
            />
          </div>
        </div>
      </div>

      {/* Actions */}
      <div style={styles.section}>
        <div style={styles.sectionTitle}>Actions</div>
        {selection.selectedIds.length > 0 && (
          <button
            style={{ ...styles.button, ...styles.buttonDanger }}
            onClick={deleteSelected}
          >
            <div style={{ width: 14, height: 14 }}>{Icons.trash}</div>
            Delete Selected ({selection.selectedIds.length})
          </button>
        )}
        <button style={styles.button} onClick={handleExport}>
          <div style={{ width: 14, height: 14 }}>{Icons.save}</div>
          Export Building
        </button>
        <button
          style={{ ...styles.button, ...styles.buttonDanger }}
          onClick={() => {
            if (confirm('Clear all walls and floors?')) {
              clearAll();
            }
          }}
        >
          <div style={{ width: 14, height: 14 }}>{Icons.trash}</div>
          Clear All
        </button>
      </div>
    </div>
  );
}
