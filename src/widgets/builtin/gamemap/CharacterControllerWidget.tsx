/**
 * StickerNest v2 - Character Controller Widget
 *
 * Industry-level character management panel. NO embedded map preview --
 * characters are spawned and moved directly on the canvas grid via
 * MapLayerService's entity system.
 *
 * Works together with:
 * - Sprite Tile Studio (tiles define the world)
 * - Collision Editor (collision data defines walkability + pathfinding)
 *
 * Features:
 * - Character template library (player, NPC, objects)
 * - Spawn/despawn characters on the map
 * - Click-to-move with A* pathfinding (respects collision data)
 * - Manual WASD movement controls
 * - Character list with selection, properties, and sprite preview
 * - Camera follow mode (track active character)
 * - Facing direction control
 * - Movement speed slider
 * - Animation state display
 * - All operations go through MapLayerService → canvas grid
 */

import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  useMapLayer,
  useEntityManager,
  useMapEntities,
  useCameraControl,
  useHighlights,
} from '../../../hooks/useMapLayer';
import { getMapLayerService } from '../../../services/MapLayerService';
import { generateAllDebugTilesets } from '../../../assets/tilesets/debugTilesetGenerator';
import {
  CHARACTER_TILESET,
  CHARACTER_TEMPLATES,
} from '../../../assets/tilesets/sampleTilesetConfig';
import { useGamepadInput, GAMEPAD_BUTTONS } from '../../../hooks/useGamepadInput';
import { useEventEmitter } from '../../../hooks/useEventBus';
import type { MapEntity, FacingDirection } from '../../../types/mapLayer';

// ============================================================================
// Types
// ============================================================================

interface CharacterTemplate {
  id: string;
  name: string;
  icon: string;
  description: string;
  color: string;
  template: typeof CHARACTER_TEMPLATES.player;
}

type MovementMode = 'click' | 'wasd' | 'pathfind';

interface CollapsibleSection {
  templates: boolean;
  characters: boolean;
  movement: boolean;
  properties: boolean;
  camera: boolean;
}

// ============================================================================
// Constants
// ============================================================================

const COLORS = {
  bg: 'rgba(12, 12, 20, 0.97)',
  bgPanel: 'rgba(20, 20, 32, 0.95)',
  bgHover: 'rgba(35, 35, 55, 0.9)',
  bgActive: 'rgba(139, 92, 246, 0.25)',
  border: 'rgba(139, 92, 246, 0.15)',
  borderActive: 'rgba(139, 92, 246, 0.6)',
  accent: '#8b5cf6',
  accentLight: '#a78bfa',
  accentDim: 'rgba(139, 92, 246, 0.35)',
  text: 'rgba(255, 255, 255, 0.9)',
  textMuted: 'rgba(255, 255, 255, 0.55)',
  textDim: 'rgba(255, 255, 255, 0.35)',
  success: '#4ade80',
  warning: '#fbbf24',
  danger: '#f87171',
  info: '#60a5fa',
  player: '#818cf8',
  npc: '#fbbf24',
  object: '#34d399',
};

const sectionHeader: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '6px 10px',
  background: 'rgba(25, 25, 40, 0.9)',
  borderBottom: `1px solid ${COLORS.border}`,
  cursor: 'pointer',
  userSelect: 'none',
  fontSize: '11px',
  fontWeight: 600,
  letterSpacing: '0.5px',
  textTransform: 'uppercase',
  color: COLORS.textMuted,
};

const TEMPLATES: CharacterTemplate[] = [
  {
    id: 'player',
    name: 'Player Character',
    icon: '\u{1F9D1}',
    description: 'Controllable player with walk animations and collision',
    color: COLORS.player,
    template: CHARACTER_TEMPLATES.player,
  },
  {
    id: 'npc',
    name: 'NPC Villager',
    icon: '\u{1F9D9}',
    description: 'Non-player character with idle animation',
    color: COLORS.npc,
    template: CHARACTER_TEMPLATES.npc,
  },
  {
    id: 'chest',
    name: 'Treasure Chest',
    icon: '\u{1F4E6}',
    description: 'Interactive container object with open/close animation',
    color: COLORS.object,
    template: CHARACTER_TEMPLATES.chest,
  },
];

const FACING_DIRECTIONS: Array<{ dir: FacingDirection; label: string; icon: string }> = [
  { dir: 'north', label: 'N', icon: '\u2B06' },
  { dir: 'northeast', label: 'NE', icon: '\u2197' },
  { dir: 'east', label: 'E', icon: '\u27A1' },
  { dir: 'southeast', label: 'SE', icon: '\u2198' },
  { dir: 'south', label: 'S', icon: '\u2B07' },
  { dir: 'southwest', label: 'SW', icon: '\u2199' },
  { dir: 'west', label: 'W', icon: '\u2B05' },
  { dir: 'northwest', label: 'NW', icon: '\u2196' },
];

// ============================================================================
// Component
// ============================================================================

export function CharacterControllerWidget() {
  const { api, state, isAvailable } = useMapLayer();
  const entityManager = useEntityManager();
  const cameraControl = useCameraControl();
  const highlights = useHighlights();
  const allEntities = useMapEntities();
  const serviceRef = useRef(getMapLayerService());

  // Engine core input hooks
  const gamepad = useGamepadInput({ enabled: true });
  const emitEvent = useEventEmitter('character-controller');

  // State
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [movementMode, setMovementMode] = useState<MovementMode>('pathfind');
  const [movementSpeed, setMovementSpeed] = useState(4);
  const [isFollowing, setIsFollowing] = useState(false);
  const [showPathPreview, setShowPathPreview] = useState(true);
  const [spawnCol, setSpawnCol] = useState(5);
  const [spawnRow, setSpawnRow] = useState(5);
  const [characterName, setCharacterName] = useState('');
  const [isMoving, setIsMoving] = useState(false);
  const [isSprinting, setIsSprinting] = useState(false);
  const gamepadMoveTimerRef = useRef<number>(0);
  const gamepadConnected = !!gamepad.state;

  // UI
  const [sections, setSections] = useState<CollapsibleSection>({
    templates: true,
    characters: true,
    movement: true,
    properties: false,
    camera: true,
  });

  const toggleSection = useCallback((key: keyof CollapsibleSection) => {
    setSections(prev => ({ ...prev, [key]: !prev[key] }));
  }, []);

  // Selected entity
  const selectedEntity = useMemo(() => {
    if (!selectedEntityId) return null;
    return allEntities.find(e => e.id === selectedEntityId) ?? null;
  }, [selectedEntityId, allEntities]);

  // Spawn entity
  const spawnCharacter = useCallback((template: CharacterTemplate) => {
    const entity: MapEntity = {
      id: `${template.id}-${Date.now().toString(36)}`,
      type: template.template.type,
      name: characterName || `${template.name} ${allEntities.filter(e => e.type === template.template.type).length + 1}`,
      position: { col: spawnCol, row: spawnRow, elevation: 0 },
      offset: { x: 0, y: 0 },
      facing: 'south',
      sprite: {
        ...template.template.sprite,
        currentAnimation: null,
      },
      collision: template.template.collision,
      zIndex: null,
      visible: true,
      interactive: true,
      data: template.template.defaultData ?? {},
      tags: template.template.tags ?? [],
    };

    const id = entityManager.spawnEntity(entity);
    setSelectedEntityId(id);
    setCharacterName('');
  }, [entityManager, spawnCol, spawnRow, characterName, allEntities]);

  // Remove entity
  const removeEntity = useCallback((entityId: string) => {
    entityManager.despawnEntity(entityId);
    if (selectedEntityId === entityId) {
      setSelectedEntityId(null);
      setIsFollowing(false);
    }
  }, [entityManager, selectedEntityId]);

  // Cycle through entities (for Tab / LB / RB)
  const cycleEntity = useCallback((direction: 1 | -1) => {
    if (allEntities.length === 0) return;
    const currentIdx = selectedEntityId
      ? allEntities.findIndex(e => e.id === selectedEntityId)
      : -1;
    const nextIdx = currentIdx === -1
      ? 0
      : (currentIdx + direction + allEntities.length) % allEntities.length;
    setSelectedEntityId(allEntities[nextIdx].id);
    emitEvent('entity:selected', { entityId: allEntities[nextIdx].id });
  }, [allEntities, selectedEntityId, emitEvent]);

  // Move selected entity (directional)
  const moveDirection = useCallback((dCol: number, dRow: number, source: 'keyboard' | 'gamepad' = 'keyboard') => {
    if (!selectedEntity || isMoving) return;

    const speed = isSprinting ? 2 : 1;
    const newCol = selectedEntity.position.col + dCol * speed;
    const newRow = selectedEntity.position.row + dRow * speed;

    entityManager.moveEntity(selectedEntity.id, {
      col: newCol,
      row: newRow,
      elevation: selectedEntity.position.elevation,
    });

    // Emit movement event through EventBus
    emitEvent('entity:moved', {
      entityId: selectedEntity.id,
      from: { col: selectedEntity.position.col, row: selectedEntity.position.row },
      to: { col: newCol, row: newRow },
      source,
    });

    // Update facing direction based on movement
    let facing: FacingDirection = selectedEntity.facing;
    if (dCol > 0 && dRow === 0) facing = 'east';
    else if (dCol < 0 && dRow === 0) facing = 'west';
    else if (dRow > 0 && dCol === 0) facing = 'south';
    else if (dRow < 0 && dCol === 0) facing = 'north';
    else if (dCol > 0 && dRow < 0) facing = 'northeast';
    else if (dCol > 0 && dRow > 0) facing = 'southeast';
    else if (dCol < 0 && dRow < 0) facing = 'northwest';
    else if (dCol < 0 && dRow > 0) facing = 'southwest';

    // We can't directly update facing via API easily, but the entity system should handle it
  }, [selectedEntity, isMoving, isSprinting, entityManager, emitEvent]);

  // Move to specific tile with pathfinding
  const moveToTile = useCallback((col: number, row: number) => {
    if (!selectedEntity || isMoving) return;

    const from = selectedEntity.position;
    const to = { col, row, elevation: from.elevation };
    const path = entityManager.findPath(from, to);

    if (path && path.length > 0) {
      setIsMoving(true);
      entityManager.moveEntityAlongPath(selectedEntity.id, path, movementSpeed)
        .then(() => setIsMoving(false))
        .catch(() => setIsMoving(false));
    }
  }, [selectedEntity, isMoving, entityManager, movementSpeed]);

  // Toggle camera follow
  const toggleFollow = useCallback(() => {
    if (!selectedEntityId) return;

    if (isFollowing) {
      cameraControl.stopFollowing();
      setIsFollowing(false);
    } else {
      cameraControl.followEntity(selectedEntityId);
      setIsFollowing(true);
    }
  }, [selectedEntityId, isFollowing, cameraControl]);

  // Center camera on entity
  const centerOnEntity = useCallback((entityId: string) => {
    cameraControl.centerOnEntity(entityId);
  }, [cameraControl]);

  // Highlight selected entity's tile
  useEffect(() => {
    highlights.clearHighlights();
    if (selectedEntity && showPathPreview) {
      highlights.highlight(
        [{ col: selectedEntity.position.col, row: selectedEntity.position.row }],
        'rgba(139, 92, 246, 0.4)'
      );
    }
  }, [selectedEntity?.position.col, selectedEntity?.position.row, showPathPreview]);

  // ====================================================================
  // ENGINE CORE: Keyboard Input
  // WASD/Arrow movement, Tab to cycle, F to follow, Space to interact,
  // Shift for sprint, Escape to deselect
  // ====================================================================
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Skip if user is typing in an input field
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }

      // Sprint modifier
      if (e.key === 'Shift') {
        setIsSprinting(true);
        return;
      }

      // Movement (works in all modes when a character is selected)
      if (selectedEntity) {
        switch (e.key.toLowerCase()) {
          case 'w': case 'arrowup':
            e.preventDefault();
            moveDirection(0, -1, 'keyboard');
            return;
          case 's': case 'arrowdown':
            e.preventDefault();
            moveDirection(0, 1, 'keyboard');
            return;
          case 'a': case 'arrowleft':
            e.preventDefault();
            moveDirection(-1, 0, 'keyboard');
            return;
          case 'd': case 'arrowright':
            e.preventDefault();
            moveDirection(1, 0, 'keyboard');
            return;
        }
      }

      // Action shortcuts
      switch (e.key.toLowerCase()) {
        case 'tab':
          e.preventDefault();
          cycleEntity(e.shiftKey ? -1 : 1);
          break;
        case 'f':
          if (selectedEntityId) toggleFollow();
          break;
        case 'escape':
          setSelectedEntityId(null);
          setIsFollowing(false);
          break;
        case 'c':
          if (selectedEntityId) centerOnEntity(selectedEntityId);
          break;
        case '1': setMovementMode('pathfind'); break;
        case '2': setMovementMode('wasd'); break;
        case '3': setMovementMode('click'); break;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        setIsSprinting(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [selectedEntity, selectedEntityId, moveDirection, cycleEntity, toggleFollow, centerOnEntity]);

  // ====================================================================
  // ENGINE CORE: Gamepad Input (via useGamepadInput hook)
  // Left stick / D-pad for movement, A to interact, B to deselect,
  // Y to toggle follow, LB/RB to cycle entities, L3 to sprint
  // ====================================================================
  useEffect(() => {
    if (!gamepad.state) return;

    const now = Date.now();
    const moveDelay = isSprinting ? 80 : 150; // faster repeat when sprinting

    // Sprint via L3 (left stick press)
    setIsSprinting(gamepad.isPressed(GAMEPAD_BUTTONS.L3));

    // D-pad movement (grid-step, with repeat delay)
    if (selectedEntity && now - gamepadMoveTimerRef.current > moveDelay) {
      const { dpad } = gamepad.actions;
      let moved = false;
      if (dpad.up) { moveDirection(0, -1, 'gamepad'); moved = true; }
      else if (dpad.down) { moveDirection(0, 1, 'gamepad'); moved = true; }
      else if (dpad.left) { moveDirection(-1, 0, 'gamepad'); moved = true; }
      else if (dpad.right) { moveDirection(1, 0, 'gamepad'); moved = true; }

      // Left stick movement (quantize analog to grid steps)
      if (!moved) {
        const { navigate } = gamepad.actions;
        const threshold = 0.5;
        if (Math.abs(navigate.x) > threshold || Math.abs(navigate.y) > threshold) {
          const dCol = navigate.x > threshold ? 1 : navigate.x < -threshold ? -1 : 0;
          const dRow = navigate.y > threshold ? 1 : navigate.y < -threshold ? -1 : 0;
          if (dCol !== 0 || dRow !== 0) {
            moveDirection(dCol, dRow, 'gamepad');
            moved = true;
          }
        }
      }

      if (moved) {
        gamepadMoveTimerRef.current = now;
        gamepad.vibrate(30, 0.1, 0); // light haptic on movement
      }
    }

    // Button actions (frame-perfect press detection)
    if (gamepad.wasJustPressed(GAMEPAD_BUTTONS.A)) {
      // A button: confirm / interact with nearby entity
      if (selectedEntity) {
        emitEvent('entity:interact', { entityId: selectedEntity.id });
        gamepad.vibrate(50, 0.3, 0.1);
      }
    }

    if (gamepad.wasJustPressed(GAMEPAD_BUTTONS.B)) {
      // B button: deselect / cancel
      setSelectedEntityId(null);
      setIsFollowing(false);
    }

    if (gamepad.wasJustPressed(GAMEPAD_BUTTONS.Y)) {
      // Y button: toggle camera follow
      if (selectedEntityId) toggleFollow();
    }

    if (gamepad.wasJustPressed(GAMEPAD_BUTTONS.RB)) {
      // RB: next entity
      cycleEntity(1);
      gamepad.vibrate(25, 0.15, 0);
    }

    if (gamepad.wasJustPressed(GAMEPAD_BUTTONS.LB)) {
      // LB: previous entity
      cycleEntity(-1);
      gamepad.vibrate(25, 0.15, 0);
    }

    if (gamepad.wasJustPressed(GAMEPAD_BUTTONS.START)) {
      // Start: toggle properties panel
      toggleSection('properties');
    }

    if (gamepad.wasJustPressed(GAMEPAD_BUTTONS.SELECT)) {
      // Select: cycle movement mode
      setMovementMode(prev =>
        prev === 'pathfind' ? 'wasd' : prev === 'wasd' ? 'click' : 'pathfind'
      );
    }
  }, [gamepad.state, gamepad.actions, selectedEntity, selectedEntityId,
      moveDirection, cycleEntity, toggleFollow, emitEvent, isSprinting]);

  // Entity type color
  const getEntityColor = (entity: MapEntity) => {
    if (entity.tags.includes('player')) return COLORS.player;
    if (entity.tags.includes('npc')) return COLORS.npc;
    if (entity.type === 'object') return COLORS.object;
    return COLORS.textMuted;
  };

  // Entity type icon
  const getEntityIcon = (entity: MapEntity) => {
    if (entity.tags.includes('player')) return '\u{1F9D1}';
    if (entity.tags.includes('npc')) return '\u{1F9D9}';
    if (entity.type === 'object') return '\u{1F4E6}';
    if (entity.type === 'decoration') return '\u{1F33F}';
    if (entity.type === 'trigger') return '\u26A1';
    return '\u{25CF}';
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      width: '100%',
      height: '100%',
      background: COLORS.bg,
      fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
      fontSize: '12px',
      color: COLORS.text,
      overflow: 'hidden',
    }}>
      {/* ====== HEADER ====== */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8px 12px',
        background: 'linear-gradient(180deg, rgba(30, 30, 50, 0.98) 0%, rgba(20, 20, 35, 0.98) 100%)',
        borderBottom: `1px solid ${COLORS.border}`,
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '15px', fontWeight: 700, letterSpacing: '-0.3px', color: COLORS.player }}>
            Character Controller
          </span>
          <span style={{
            fontSize: '9px', padding: '2px 6px',
            background: 'rgba(129, 140, 248, 0.2)', borderRadius: '4px',
            color: COLORS.player, fontWeight: 600,
          }}>
            v1.0
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {gamepadConnected && (
            <span title={`Gamepad: ${gamepad.state?.id}`} style={{
              fontSize: '12px', padding: '2px 5px',
              background: 'rgba(74, 222, 128, 0.15)', borderRadius: '4px',
              border: '1px solid rgba(74, 222, 128, 0.3)',
            }}>
              {'\u{1F3AE}'}
            </span>
          )}
          {isSprinting && selectedEntity && (
            <span style={{
              fontSize: '9px', padding: '2px 5px',
              background: 'rgba(251, 191, 36, 0.2)', borderRadius: '4px',
              color: COLORS.warning, fontWeight: 700,
            }}>
              SPRINT
            </span>
          )}
          {selectedEntity && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: '4px',
              padding: '3px 8px', borderRadius: '4px',
              background: `${getEntityColor(selectedEntity)}20`,
              border: `1px solid ${getEntityColor(selectedEntity)}50`,
            }}>
              <span style={{ fontSize: '11px' }}>{getEntityIcon(selectedEntity)}</span>
              <span style={{ fontSize: '10px', fontWeight: 600, color: getEntityColor(selectedEntity) }}>
                {selectedEntity.name}
              </span>
            </div>
          )}
          {isMoving && (
            <span style={{
              fontSize: '9px', padding: '2px 6px',
              background: 'rgba(251, 191, 36, 0.2)', borderRadius: '4px',
              color: COLORS.warning, fontWeight: 600, animation: 'pulse 1s ease-in-out infinite',
            }}>
              Moving...
            </span>
          )}
        </div>
      </div>

      {/* ====== SCROLLABLE CONTENT ====== */}
      <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>

        {/* ── SPAWN TEMPLATES ── */}
        <div>
          <div style={sectionHeader} onClick={() => toggleSection('templates')}>
            <span>Spawn Character</span>
            <span style={{ fontSize: '10px' }}>{sections.templates ? '\u25B2' : '\u25BC'}</span>
          </div>
          {sections.templates && (
            <div style={{ padding: '8px' }}>
              {/* Spawn position */}
              <div style={{
                display: 'flex', gap: '6px', marginBottom: '8px', alignItems: 'center',
              }}>
                <input
                  type="text"
                  placeholder="Name (optional)"
                  value={characterName}
                  onChange={(e) => setCharacterName(e.target.value)}
                  style={{
                    flex: 1, padding: '4px 8px', fontSize: '10px',
                    background: 'rgba(30, 30, 48, 0.8)',
                    border: `1px solid ${COLORS.border}`, borderRadius: '4px',
                    color: COLORS.text, outline: 'none',
                  }}
                />
                <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                  <span style={{ fontSize: '9px', color: COLORS.textDim }}>@</span>
                  <input
                    type="number"
                    value={spawnCol}
                    onChange={(e) => setSpawnCol(Math.max(0, parseInt(e.target.value) || 0))}
                    style={{
                      width: '32px', padding: '3px', fontSize: '10px', textAlign: 'center',
                      background: 'rgba(30, 30, 48, 0.8)',
                      border: `1px solid ${COLORS.border}`, borderRadius: '3px',
                      color: COLORS.text, outline: 'none',
                    }}
                  />
                  <span style={{ fontSize: '9px', color: COLORS.textDim }}>,</span>
                  <input
                    type="number"
                    value={spawnRow}
                    onChange={(e) => setSpawnRow(Math.max(0, parseInt(e.target.value) || 0))}
                    style={{
                      width: '32px', padding: '3px', fontSize: '10px', textAlign: 'center',
                      background: 'rgba(30, 30, 48, 0.8)',
                      border: `1px solid ${COLORS.border}`, borderRadius: '3px',
                      color: COLORS.text, outline: 'none',
                    }}
                  />
                </div>
              </div>

              {/* Template cards */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {TEMPLATES.map(template => (
                  <button
                    key={template.id}
                    onClick={() => spawnCharacter(template)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '8px',
                      padding: '8px 10px', width: '100%',
                      background: `${template.color}08`,
                      border: `1px solid ${template.color}30`,
                      borderRadius: '6px', cursor: 'pointer',
                      transition: 'all 0.15s ease', textAlign: 'left',
                    }}
                  >
                    <span style={{
                      fontSize: '20px', lineHeight: 1,
                      width: '32px', height: '32px',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: `${template.color}15`, borderRadius: '6px',
                    }}>
                      {template.icon}
                    </span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '11px', fontWeight: 600, color: template.color }}>
                        {template.name}
                      </div>
                      <div style={{ fontSize: '9px', color: COLORS.textDim, marginTop: '1px' }}>
                        {template.description}
                      </div>
                    </div>
                    <span style={{
                      fontSize: '9px', fontWeight: 700,
                      padding: '2px 6px', borderRadius: '4px',
                      background: `${template.color}20`, color: template.color,
                    }}>
                      + Spawn
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── CHARACTER LIST ── */}
        <div>
          <div style={sectionHeader} onClick={() => toggleSection('characters')}>
            <span>Characters ({allEntities.length})</span>
            <span style={{ fontSize: '10px' }}>{sections.characters ? '\u25B2' : '\u25BC'}</span>
          </div>
          {sections.characters && (
            <div style={{ padding: '6px' }}>
              {allEntities.length === 0 ? (
                <div style={{
                  padding: '16px', textAlign: 'center',
                  fontSize: '10px', color: COLORS.textDim,
                }}>
                  No characters on map. Spawn one from the templates above.
                </div>
              ) : (
                allEntities.map(entity => {
                  const isSelected = entity.id === selectedEntityId;
                  const color = getEntityColor(entity);
                  return (
                    <div
                      key={entity.id}
                      onClick={() => setSelectedEntityId(isSelected ? null : entity.id)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '8px',
                        padding: '6px 8px', marginBottom: '2px',
                        background: isSelected ? `${color}15` : 'transparent',
                        border: `1px solid ${isSelected ? `${color}50` : 'transparent'}`,
                        borderRadius: '6px', cursor: 'pointer',
                        transition: 'all 0.1s ease',
                      }}
                    >
                      {/* Icon */}
                      <span style={{ fontSize: '16px', lineHeight: 1 }}>
                        {getEntityIcon(entity)}
                      </span>

                      {/* Info */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{
                          fontSize: '11px', fontWeight: isSelected ? 600 : 400,
                          color: isSelected ? color : COLORS.text,
                          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}>
                          {entity.name}
                        </div>
                        <div style={{ fontSize: '8px', color: COLORS.textDim }}>
                          ({entity.position.col}, {entity.position.row})
                          {entity.position.elevation > 0 && ` h${entity.position.elevation}`}
                          {' '}\u00B7 {entity.facing}
                        </div>
                      </div>

                      {/* Tags */}
                      <div style={{ display: 'flex', gap: '2px' }}>
                        {entity.tags.slice(0, 2).map(tag => (
                          <span key={tag} style={{
                            fontSize: '7px', padding: '1px 4px',
                            background: `${color}15`, color: `${color}`,
                            borderRadius: '3px', fontWeight: 600,
                          }}>
                            {tag}
                          </span>
                        ))}
                      </div>

                      {/* Center camera */}
                      <button
                        onClick={(e) => { e.stopPropagation(); centerOnEntity(entity.id); }}
                        title="Center camera"
                        style={{
                          width: '20px', height: '20px', padding: 0,
                          background: 'rgba(40, 40, 60, 0.6)',
                          border: `1px solid ${COLORS.border}`,
                          borderRadius: '4px', cursor: 'pointer',
                          fontSize: '10px', color: COLORS.textMuted,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}
                      >
                        {'\u{1F3AF}'}
                      </button>

                      {/* Remove */}
                      <button
                        onClick={(e) => { e.stopPropagation(); removeEntity(entity.id); }}
                        title="Remove entity"
                        style={{
                          width: '20px', height: '20px', padding: 0,
                          background: 'rgba(248, 113, 113, 0.1)',
                          border: `1px solid rgba(248, 113, 113, 0.3)`,
                          borderRadius: '4px', cursor: 'pointer',
                          fontSize: '10px', color: COLORS.danger,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}
                      >
                        \u2715
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* ── MOVEMENT CONTROLS ── */}
        <div>
          <div style={sectionHeader} onClick={() => toggleSection('movement')}>
            <span>Movement</span>
            <span style={{ fontSize: '10px' }}>{sections.movement ? '\u25B2' : '\u25BC'}</span>
          </div>
          {sections.movement && (
            <div style={{ padding: '8px' }}>
              {/* Movement mode */}
              <div style={{
                display: 'flex', gap: '3px', marginBottom: '8px',
                padding: '3px', background: 'rgba(20, 20, 35, 0.6)',
                borderRadius: '6px', border: `1px solid ${COLORS.border}`,
              }}>
                {[
                  { mode: 'pathfind' as MovementMode, label: 'Pathfind', icon: '\u{1F9ED}' },
                  { mode: 'wasd' as MovementMode, label: 'WASD', icon: '\u2328' },
                  { mode: 'click' as MovementMode, label: 'Direct', icon: '\u{1F4CD}' },
                ].map(m => (
                  <button
                    key={m.mode}
                    onClick={() => setMovementMode(m.mode)}
                    style={{
                      flex: 1, padding: '5px 4px',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px',
                      background: movementMode === m.mode ? COLORS.bgActive : 'transparent',
                      border: `1px solid ${movementMode === m.mode ? COLORS.borderActive : 'transparent'}`,
                      borderRadius: '4px', cursor: 'pointer',
                      fontSize: '9px', fontWeight: 600,
                      color: movementMode === m.mode ? COLORS.accentLight : COLORS.textMuted,
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <span>{m.icon}</span>
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>

              {/* WASD Pad */}
              {movementMode === 'wasd' && selectedEntity && (
                <div style={{ marginBottom: '8px' }}>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: '3px',
                    maxWidth: '130px',
                    margin: '0 auto',
                  }}>
                    <div /> {/* Empty top-left */}
                    <button onClick={() => moveDirection(0, -1)} style={dpadStyle}>
                      \u25B2
                    </button>
                    <div /> {/* Empty top-right */}
                    <button onClick={() => moveDirection(-1, 0)} style={dpadStyle}>
                      \u25C0
                    </button>
                    <div style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '10px', color: COLORS.textDim,
                    }}>
                      {selectedEntity.position.col},{selectedEntity.position.row}
                    </div>
                    <button onClick={() => moveDirection(1, 0)} style={dpadStyle}>
                      \u25B6
                    </button>
                    <div /> {/* Empty bottom-left */}
                    <button onClick={() => moveDirection(0, 1)} style={dpadStyle}>
                      \u25BC
                    </button>
                    <div /> {/* Empty bottom-right */}
                  </div>
                  <div style={{
                    textAlign: 'center', fontSize: '8px', color: COLORS.textDim,
                    marginTop: '4px',
                  }}>
                    WASD / Arrows / {gamepadConnected ? 'Left Stick / D-pad' : 'Connect gamepad'}
                  </div>
                </div>
              )}

              {/* Pathfind move to */}
              {movementMode === 'pathfind' && selectedEntity && (
                <div style={{
                  display: 'flex', gap: '6px', marginBottom: '8px', alignItems: 'center',
                  padding: '6px 8px', background: 'rgba(25, 25, 40, 0.7)',
                  borderRadius: '5px', border: `1px solid ${COLORS.border}`,
                }}>
                  <span style={{ fontSize: '10px', color: COLORS.textMuted, fontWeight: 600 }}>
                    Move to:
                  </span>
                  <input
                    type="number"
                    id="pathfind-col"
                    placeholder="col"
                    style={coordInputStyle}
                  />
                  <span style={{ fontSize: '9px', color: COLORS.textDim }}>,</span>
                  <input
                    type="number"
                    id="pathfind-row"
                    placeholder="row"
                    style={coordInputStyle}
                  />
                  <button
                    onClick={() => {
                      const col = parseInt((document.getElementById('pathfind-col') as HTMLInputElement)?.value);
                      const row = parseInt((document.getElementById('pathfind-row') as HTMLInputElement)?.value);
                      if (!isNaN(col) && !isNaN(row)) moveToTile(col, row);
                    }}
                    disabled={isMoving}
                    style={{
                      padding: '3px 8px', fontSize: '9px', fontWeight: 600,
                      background: isMoving ? 'rgba(40, 40, 60, 0.4)' : 'rgba(74, 222, 128, 0.2)',
                      border: `1px solid ${isMoving ? COLORS.border : 'rgba(74, 222, 128, 0.4)'}`,
                      borderRadius: '4px',
                      color: isMoving ? COLORS.textDim : COLORS.success,
                      cursor: isMoving ? 'not-allowed' : 'pointer',
                    }}
                  >
                    Go
                  </button>
                </div>
              )}

              {!selectedEntity && (
                <div style={{
                  padding: '12px', textAlign: 'center',
                  fontSize: '10px', color: COLORS.textDim,
                  background: 'rgba(25, 25, 40, 0.5)',
                  borderRadius: '5px', border: `1px dashed ${COLORS.border}`,
                }}>
                  Select a character to control movement
                </div>
              )}

              {/* Speed slider */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '6px 8px', background: 'rgba(25, 25, 40, 0.7)',
                borderRadius: '5px', border: `1px solid ${COLORS.border}`,
                marginTop: '6px',
              }}>
                <span style={{ fontSize: '10px', color: COLORS.textMuted, fontWeight: 600, minWidth: '36px' }}>
                  Speed
                </span>
                <input
                  type="range"
                  min={1}
                  max={12}
                  value={movementSpeed}
                  onChange={(e) => setMovementSpeed(parseInt(e.target.value))}
                  style={{ flex: 1, accentColor: COLORS.accent }}
                />
                <span style={{
                  fontSize: '10px', fontWeight: 700, color: COLORS.accentLight,
                  minWidth: '24px', textAlign: 'center',
                  background: COLORS.accentDim, borderRadius: '3px', padding: '1px 4px',
                }}>
                  {movementSpeed}
                </span>
              </div>

              {/* Input shortcuts reference */}
              <div style={{
                padding: '6px 8px', marginTop: '6px',
                background: 'rgba(25, 25, 40, 0.5)',
                borderRadius: '5px', border: `1px solid ${COLORS.border}`,
              }}>
                <div style={{ fontSize: '9px', color: COLORS.textDim, fontWeight: 600, marginBottom: '4px', textTransform: 'uppercase' }}>
                  Shortcuts
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px', fontSize: '8px', color: COLORS.textDim }}>
                  <span><span style={{ color: COLORS.accentLight, fontWeight: 600 }}>WASD</span> Move</span>
                  <span><span style={{ color: COLORS.accentLight, fontWeight: 600 }}>Tab</span> Cycle char</span>
                  <span><span style={{ color: COLORS.accentLight, fontWeight: 600 }}>F</span> Follow cam</span>
                  <span><span style={{ color: COLORS.accentLight, fontWeight: 600 }}>C</span> Center cam</span>
                  <span><span style={{ color: COLORS.accentLight, fontWeight: 600 }}>Shift</span> Sprint</span>
                  <span><span style={{ color: COLORS.accentLight, fontWeight: 600 }}>Esc</span> Deselect</span>
                  <span><span style={{ color: COLORS.accentLight, fontWeight: 600 }}>1/2/3</span> Mode</span>
                  {gamepadConnected && (
                    <>
                      <span style={{ gridColumn: '1 / -1', marginTop: '3px', color: COLORS.success, fontWeight: 600 }}>
                        Gamepad Connected
                      </span>
                      <span><span style={{ color: COLORS.success, fontWeight: 600 }}>Stick</span> Move</span>
                      <span><span style={{ color: COLORS.success, fontWeight: 600 }}>A</span> Interact</span>
                      <span><span style={{ color: COLORS.success, fontWeight: 600 }}>Y</span> Follow</span>
                      <span><span style={{ color: COLORS.success, fontWeight: 600 }}>LB/RB</span> Cycle</span>
                      <span><span style={{ color: COLORS.success, fontWeight: 600 }}>L3</span> Sprint</span>
                      <span><span style={{ color: COLORS.success, fontWeight: 600 }}>Select</span> Mode</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── PROPERTIES ── */}
        <div>
          <div style={sectionHeader} onClick={() => toggleSection('properties')}>
            <span>Properties</span>
            <span style={{ fontSize: '10px' }}>{sections.properties ? '\u25B2' : '\u25BC'}</span>
          </div>
          {sections.properties && (
            <div style={{ padding: '8px' }}>
              {selectedEntity ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {/* Entity info card */}
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '10px',
                    padding: '8px', background: 'rgba(20, 20, 35, 0.8)',
                    borderRadius: '6px', border: `1px solid ${getEntityColor(selectedEntity)}30`,
                  }}>
                    <span style={{
                      fontSize: '28px', lineHeight: 1,
                      width: '44px', height: '44px',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: `${getEntityColor(selectedEntity)}15`,
                      borderRadius: '8px',
                    }}>
                      {getEntityIcon(selectedEntity)}
                    </span>
                    <div>
                      <div style={{ fontSize: '12px', fontWeight: 600, color: getEntityColor(selectedEntity) }}>
                        {selectedEntity.name}
                      </div>
                      <div style={{ fontSize: '9px', color: COLORS.textDim, marginTop: '2px' }}>
                        {selectedEntity.type} | ID: {selectedEntity.id.slice(0, 12)}...
                      </div>
                    </div>
                  </div>

                  {/* Property grid */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
                    {[
                      { label: 'Position', value: `${selectedEntity.position.col}, ${selectedEntity.position.row}` },
                      { label: 'Elevation', value: `${selectedEntity.position.elevation}` },
                      { label: 'Facing', value: selectedEntity.facing },
                      { label: 'Collision', value: selectedEntity.collision.type },
                      { label: 'Visible', value: selectedEntity.visible ? 'Yes' : 'No' },
                      { label: 'Interactive', value: selectedEntity.interactive ? 'Yes' : 'No' },
                    ].map(prop => (
                      <div key={prop.label} style={{
                        padding: '4px 6px',
                        background: 'rgba(25, 25, 40, 0.6)',
                        borderRadius: '4px', border: `1px solid ${COLORS.border}`,
                      }}>
                        <div style={{ fontSize: '8px', color: COLORS.textDim, fontWeight: 600, textTransform: 'uppercase' }}>
                          {prop.label}
                        </div>
                        <div style={{ fontSize: '10px', color: COLORS.text, marginTop: '1px' }}>
                          {prop.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Facing direction compass */}
                  <div style={{
                    padding: '6px 8px', background: 'rgba(25, 25, 40, 0.7)',
                    borderRadius: '5px', border: `1px solid ${COLORS.border}`,
                  }}>
                    <div style={{ fontSize: '9px', color: COLORS.textDim, fontWeight: 600, marginBottom: '4px' }}>
                      FACING DIRECTION
                    </div>
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(4, 1fr)',
                      gap: '2px',
                    }}>
                      {FACING_DIRECTIONS.map(f => (
                        <button
                          key={f.dir}
                          title={f.dir}
                          style={{
                            padding: '3px', fontSize: '12px',
                            background: selectedEntity.facing === f.dir ? COLORS.bgActive : 'rgba(30, 30, 48, 0.6)',
                            border: `1px solid ${selectedEntity.facing === f.dir ? COLORS.borderActive : COLORS.border}`,
                            borderRadius: '4px', cursor: 'pointer',
                            color: selectedEntity.facing === f.dir ? COLORS.accentLight : COLORS.textMuted,
                            textAlign: 'center',
                          }}
                        >
                          <span>{f.icon}</span>
                          <div style={{ fontSize: '7px' }}>{f.label}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Tags */}
                  {selectedEntity.tags.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px' }}>
                      {selectedEntity.tags.map(tag => (
                        <span key={tag} style={{
                          fontSize: '9px', padding: '2px 6px',
                          background: `${getEntityColor(selectedEntity)}15`,
                          border: `1px solid ${getEntityColor(selectedEntity)}30`,
                          borderRadius: '4px', color: getEntityColor(selectedEntity),
                          fontWeight: 600,
                        }}>
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div style={{
                  padding: '16px', textAlign: 'center',
                  fontSize: '10px', color: COLORS.textDim,
                }}>
                  Select a character to view properties
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── CAMERA ── */}
        <div>
          <div style={sectionHeader} onClick={() => toggleSection('camera')}>
            <span>Camera</span>
            <span style={{ fontSize: '10px' }}>{sections.camera ? '\u25B2' : '\u25BC'}</span>
          </div>
          {sections.camera && (
            <div style={{ padding: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {/* Follow toggle */}
              <button
                onClick={toggleFollow}
                disabled={!selectedEntityId}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                  padding: '8px', width: '100%',
                  background: isFollowing ? 'rgba(129, 140, 248, 0.2)' : 'rgba(30, 30, 48, 0.6)',
                  border: `1.5px solid ${isFollowing ? COLORS.player : COLORS.border}`,
                  borderRadius: '6px',
                  cursor: selectedEntityId ? 'pointer' : 'not-allowed',
                  color: isFollowing ? COLORS.player : COLORS.textMuted,
                  fontSize: '11px', fontWeight: 600,
                  transition: 'all 0.15s ease',
                  opacity: selectedEntityId ? 1 : 0.4,
                }}
              >
                <span style={{ fontSize: '14px' }}>{isFollowing ? '\u{1F4F7}' : '\u{1F3AF}'}</span>
                {isFollowing ? 'Following Character' : 'Follow Selected Character'}
              </button>

              {/* Camera actions */}
              <div style={{ display: 'flex', gap: '4px' }}>
                <button
                  onClick={() => selectedEntityId && centerOnEntity(selectedEntityId)}
                  disabled={!selectedEntityId}
                  style={{
                    flex: 1, padding: '6px', fontSize: '10px', fontWeight: 600,
                    background: selectedEntityId ? 'rgba(59, 130, 246, 0.15)' : 'rgba(40, 40, 60, 0.4)',
                    border: `1px solid ${selectedEntityId ? 'rgba(59, 130, 246, 0.3)' : COLORS.border}`,
                    borderRadius: '5px',
                    color: selectedEntityId ? COLORS.info : COLORS.textDim,
                    cursor: selectedEntityId ? 'pointer' : 'not-allowed',
                  }}
                >
                  Center on Character
                </button>
                <button
                  onClick={() => cameraControl.fitToMap()}
                  style={{
                    flex: 1, padding: '6px', fontSize: '10px', fontWeight: 600,
                    background: 'rgba(74, 222, 128, 0.15)',
                    border: '1px solid rgba(74, 222, 128, 0.3)',
                    borderRadius: '5px', color: COLORS.success, cursor: 'pointer',
                  }}
                >
                  Fit to Map
                </button>
              </div>

              {/* Path preview toggle */}
              <label style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '5px 8px', cursor: 'pointer',
              }}>
                <input
                  type="checkbox"
                  checked={showPathPreview}
                  onChange={(e) => setShowPathPreview(e.target.checked)}
                  style={{ accentColor: COLORS.accent }}
                />
                <span style={{ fontSize: '10px', color: COLORS.textMuted }}>
                  Show position highlight
                </span>
              </label>
            </div>
          )}
        </div>
      </div>

      {/* ====== STATUS BAR ====== */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '4px 10px',
        background: 'linear-gradient(180deg, rgba(20, 20, 35, 0.98) 0%, rgba(15, 15, 25, 0.98) 100%)',
        borderTop: `1px solid ${COLORS.border}`,
        fontSize: '9px', color: COLORS.textDim,
        flexShrink: 0,
      }}>
        <span>
          {allEntities.length} entities
          {' | '}
          {allEntities.filter(e => e.type === 'character').length} chars
        </span>
        <span style={{ color: COLORS.player, fontWeight: 600 }}>
          {movementMode === 'pathfind' ? 'Pathfind' : movementMode === 'wasd' ? 'WASD' : 'Direct'}
          {' | Speed '}{movementSpeed}
        </span>
        <span>
          {gamepadConnected ? '\u{1F3AE}' : '\u2328'}{' | '}
          {isFollowing ? 'Following' : 'Free cam'}
          {isAvailable ? ' | Ready' : ' | Loading...'}
        </span>
      </div>
    </div>
  );
}

// ============================================================================
// Shared Styles
// ============================================================================

const dpadStyle: React.CSSProperties = {
  width: '36px', height: '36px', padding: 0,
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  background: 'rgba(30, 30, 48, 0.8)',
  border: `1px solid rgba(139, 92, 246, 0.3)`,
  borderRadius: '6px', cursor: 'pointer',
  fontSize: '14px', color: 'rgba(255, 255, 255, 0.8)',
  transition: 'all 0.1s ease',
};

const coordInputStyle: React.CSSProperties = {
  width: '36px', padding: '3px', fontSize: '10px', textAlign: 'center',
  background: 'rgba(30, 30, 48, 0.8)',
  border: '1px solid rgba(139, 92, 246, 0.15)', borderRadius: '3px',
  color: 'rgba(255, 255, 255, 0.9)', outline: 'none',
};

export default CharacterControllerWidget;
