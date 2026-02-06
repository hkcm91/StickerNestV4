/**
 * Game Runner Widget - Scenario loader, trigger engine, fog of war, event log
 *
 * The "TEST" widget in the gamemap toolkit:
 *   Sprite Tile Studio  →  CREATE tiles
 *   Collision Editor     →  EDIT walkability
 *   Character Controller →  PLAY entities
 *   Game Runner          →  TEST everything together
 *
 * Features:
 *   - Load pre-built game scenarios into MapLayerService
 *   - Trigger zone engine (fire events when entities enter zones)
 *   - Fog of war controls (reveal radius around player)
 *   - Live event log (see all game events in real-time)
 *   - Objective tracker (scenario goals)
 *   - Game state display (entities, triggers, fog status)
 */

import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  useMapLayer,
  useEntityManager,
  useMapEntities,
  useFogOfWar,
  useHighlights,
  useMapScopeEvents,
} from '../../../hooks/useMapLayer';
import { useEventEmitter, useEventSubscription } from '../../../hooks/useEventBus';
import { createMeadowQuestScenario } from './scenarios/meadowQuest';
import type { GameScenario, TriggerZone } from './scenarios/meadowQuest';

// ============================================================================
// Theme
// ============================================================================

const COLORS = {
  bg: '#12121a',
  bgSection: '#1a1a2e',
  bgHover: '#252540',
  border: '#2a2a4a',
  text: '#e2e2f0',
  textDim: '#8888aa',
  accent: '#6366f1',
  accentLight: '#818cf8',
  accentDim: 'rgba(99, 102, 241, 0.15)',
  success: '#4ade80',
  successDim: 'rgba(74, 222, 128, 0.15)',
  warning: '#fbbf24',
  warningDim: 'rgba(251, 191, 36, 0.15)',
  error: '#f87171',
  errorDim: 'rgba(248, 113, 113, 0.15)',
  info: '#60a5fa',
  infoDim: 'rgba(96, 165, 250, 0.15)',
};

// ============================================================================
// Event Log types
// ============================================================================

interface GameEvent {
  id: number;
  timestamp: number;
  type: 'trigger' | 'entity' | 'objective' | 'system' | 'fog';
  message: string;
  data?: Record<string, unknown>;
}

const EVENT_COLORS: Record<GameEvent['type'], string> = {
  trigger: COLORS.warning,
  entity: COLORS.accentLight,
  objective: COLORS.success,
  system: COLORS.textDim,
  fog: COLORS.info,
};

// ============================================================================
// Available Scenarios
// ============================================================================

const SCENARIOS = [
  {
    id: 'meadow-quest',
    name: 'Meadow Quest',
    description: 'Explore the meadow, talk to NPCs, find the hilltop treasure.',
    create: createMeadowQuestScenario,
  },
];

// ============================================================================
// Widget Component
// ============================================================================

export const GameRunnerWidget: React.FC = () => {
  const { api, state, isAvailable } = useMapLayer();
  const entityManager = useEntityManager();
  const allEntities = useMapEntities();
  const fogOfWar = useFogOfWar();
  const highlights = useHighlights();
  const emitEvent = useEventEmitter('game-runner');

  // Game state
  const [scenario, setScenario] = useState<GameScenario | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [events, setEvents] = useState<GameEvent[]>([]);
  const [firedTriggers, setFiredTriggers] = useState<Set<string>>(new Set());
  const [objectives, setObjectives] = useState<{ id: string; description: string; completed: boolean }[]>([]);
  const [fogEnabled, setFogEnabled] = useState(true);
  const [fogRadius, setFogRadius] = useState(3);
  const [visibleTiles, setVisibleTiles] = useState<{ col: number; row: number }[]>([]);
  const [exploredTiles, setExploredTiles] = useState<{ col: number; row: number }[]>([]);
  const [triggerHighlightIds, setTriggerHighlightIds] = useState<string[]>([]);
  const [showTriggerZones, setShowTriggerZones] = useState(false);
  const eventIdRef = useRef(0);
  const eventLogRef = useRef<HTMLDivElement>(null);

  // Collapsible sections
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    scenario: true,
    objectives: true,
    fog: false,
    triggers: false,
    events: true,
  });

  const toggleSection = useCallback((key: string) => {
    setExpandedSections(prev => ({ ...prev, [key]: !prev[key] }));
  }, []);

  // ---- Logging ----
  const logEvent = useCallback((type: GameEvent['type'], message: string, data?: Record<string, unknown>) => {
    const event: GameEvent = {
      id: ++eventIdRef.current,
      timestamp: Date.now(),
      type,
      message,
      data,
    };
    setEvents(prev => [...prev.slice(-99), event]); // keep last 100
  }, []);

  // ---- Load scenario ----
  const loadScenario = useCallback((scenarioId: string) => {
    const def = SCENARIOS.find(s => s.id === scenarioId);
    if (!def) return;

    const sc = def.create();
    setScenario(sc);
    setIsRunning(false);
    setEvents([]);
    setFiredTriggers(new Set());
    setObjectives(sc.objectives.map(o => ({ ...o })));
    setFogEnabled(sc.fogOfWar.enabled);
    setFogRadius(sc.fogOfWar.revealRadius);
    setVisibleTiles([]);
    setExploredTiles([]);

    // Load tilemap into MapLayerService
    const map = sc.tileMap;
    for (const layer of map.layers) {
      for (const [key, tileData] of Object.entries(layer.tiles)) {
        const [c, r] = key.split(',').map(Number);
        api.setTile(layer.id, c, r, tileData);
      }
    }

    // Spawn entities
    for (const entity of sc.entities) {
      entityManager.spawnEntity({ ...entity });
    }

    logEvent('system', `Loaded scenario: ${sc.name}`);
    logEvent('system', `Map: ${map.width}x${map.height} | Entities: ${sc.entities.length} | Triggers: ${sc.triggerZones.length}`);

    emitEvent('game:loaded', { scenarioId: sc.id, name: sc.name });
  }, [api, entityManager, logEvent, emitEvent]);

  // ---- Start / Stop game ----
  const startGame = useCallback(() => {
    if (!scenario) return;
    setIsRunning(true);
    logEvent('system', 'Game started!');

    // Initial fog of war reveal around player spawn
    if (fogEnabled) {
      const spawn = scenario.playerSpawn;
      const initial = fogOfWar.revealArea(spawn.col, spawn.row, fogRadius);
      setVisibleTiles(initial);
      setExploredTiles(initial);
      fogOfWar.setVisibleAndExplored(initial, initial);
      logEvent('fog', `Fog of war enabled (radius: ${fogRadius})`);
    }

    emitEvent('game:started', { scenarioId: scenario.id });
  }, [scenario, fogEnabled, fogRadius, fogOfWar, logEvent, emitEvent]);

  const stopGame = useCallback(() => {
    setIsRunning(false);
    logEvent('system', 'Game paused.');
    emitEvent('game:paused', {});
  }, [logEvent, emitEvent]);

  const resetGame = useCallback(() => {
    if (!scenario) return;

    // Despawn all entities
    for (const entity of allEntities) {
      entityManager.despawnEntity(entity.id);
    }

    // Clear fog
    fogOfWar.clearFog();
    highlights.clearHighlights();

    setIsRunning(false);
    setEvents([]);
    setFiredTriggers(new Set());
    setObjectives(scenario.objectives.map(o => ({ ...o, completed: false })));
    setVisibleTiles([]);
    setExploredTiles([]);
    setTriggerHighlightIds([]);

    logEvent('system', 'Game reset.');
    emitEvent('game:reset', { scenarioId: scenario.id });

    // Reload
    loadScenario(scenario.id);
  }, [scenario, allEntities, entityManager, fogOfWar, highlights, logEvent, emitEvent, loadScenario]);

  // ---- Trigger zone checking ----
  useEffect(() => {
    if (!isRunning || !scenario) return;

    const playerEntity = allEntities.find(e => e.tags.includes('player'));
    if (!playerEntity) return;

    const { col, row } = playerEntity.position;

    // Update fog of war
    if (fogEnabled) {
      const newVisible = fogOfWar.revealArea(col, row, fogRadius);
      const newExplored = [...exploredTiles];
      for (const tile of newVisible) {
        if (!newExplored.some(t => t.col === tile.col && t.row === tile.row)) {
          newExplored.push(tile);
        }
      }
      setVisibleTiles(newVisible);
      setExploredTiles(newExplored);
      fogOfWar.setVisibleAndExplored(newVisible, newExplored);
    }

    // Check trigger zones
    for (const trigger of scenario.triggerZones) {
      if (trigger.oneShot && firedTriggers.has(trigger.id)) continue;

      const inZone = trigger.region.some(t => t.col === col && t.row === row);
      if (inZone && !firedTriggers.has(trigger.id)) {
        // Fire trigger!
        setFiredTriggers(prev => new Set([...prev, trigger.id]));
        logEvent('trigger', `[${trigger.name}] ${trigger.message}`, trigger.data);
        emitEvent(trigger.eventType, {
          triggerId: trigger.id,
          message: trigger.message,
          ...trigger.data,
        });

        // Check if this completes an objective
        if (trigger.data?.objective) {
          setObjectives(prev => prev.map(o =>
            o.id === trigger.data!.objective
              ? { ...o, completed: true }
              : o
          ));
          logEvent('objective', `Completed: ${trigger.data.objective}`);
        }
      }
    }
  }, [allEntities, isRunning, scenario, fogEnabled, fogRadius, firedTriggers, exploredTiles, fogOfWar, logEvent, emitEvent]);

  // ---- Listen for entity events from Character Controller ----
  useEventSubscription('entity:interact', (event) => {
    if (!isRunning) return;
    const payload = event.payload as { entityId: string } | undefined;
    if (!payload?.entityId) return;

    const entity = allEntities.find(e => e.id === payload.entityId);
    if (!entity) return;

    logEvent('entity', `Interacted with ${entity.name}`, { entityId: entity.id, type: entity.type });

    // Check NPC dialogue
    if (entity.data?.dialogue && Array.isArray(entity.data.dialogue)) {
      const lines = entity.data.dialogue as string[];
      for (const line of lines) {
        logEvent('entity', `${entity.name}: "${line}"`);
      }
    }

    // Check if talking to sage completes objective
    if (entity.tags.includes('sage')) {
      setObjectives(prev => prev.map(o =>
        o.id === 'talk-sage' ? { ...o, completed: true } : o
      ));
      logEvent('objective', 'Completed: Talk to the Old Sage');
    }
  });

  useEventSubscription('entity:moved', (event) => {
    if (!isRunning) return;
    const payload = event.payload as { entityId: string; from: { col: number; row: number }; to: { col: number; row: number }; source: string } | undefined;
    if (!payload) return;

    const entity = allEntities.find(e => e.id === payload.entityId);
    if (entity?.tags.includes('player')) {
      // Only log occasionally to avoid spam
      if (events.length === 0 || events[events.length - 1].type !== 'entity') {
        logEvent('entity', `Player moved to (${payload.to.col}, ${payload.to.row}) [${payload.source}]`);
      }
    }
  });

  // ---- Toggle trigger zone visualization ----
  useEffect(() => {
    if (!scenario) return;

    // Clear previous highlights
    for (const hId of triggerHighlightIds) {
      highlights.removeHighlight(hId);
    }

    if (showTriggerZones) {
      const newIds: string[] = [];
      for (const trigger of scenario.triggerZones) {
        const color = firedTriggers.has(trigger.id) ? 'rgba(74, 222, 128, 0.3)' : 'rgba(251, 191, 36, 0.3)';
        const hId = highlights.highlight(trigger.region, color);
        newIds.push(hId);
      }
      setTriggerHighlightIds(newIds);
    } else {
      setTriggerHighlightIds([]);
    }
  }, [showTriggerZones, scenario, firedTriggers]);

  // ---- Auto-scroll event log ----
  useEffect(() => {
    if (eventLogRef.current) {
      eventLogRef.current.scrollTop = eventLogRef.current.scrollHeight;
    }
  }, [events]);

  // ---- Check win condition ----
  const allObjectivesComplete = objectives.every(o => o.completed);

  useEffect(() => {
    if (allObjectivesComplete && isRunning && objectives.length > 0) {
      logEvent('system', 'ALL OBJECTIVES COMPLETE! You win!');
      emitEvent('game:won', { scenarioId: scenario?.id });
    }
  }, [allObjectivesComplete, isRunning]);

  // Helpers
  const playerEntity = allEntities.find(e => e.tags.includes('player'));
  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}:${d.getSeconds().toString().padStart(2, '0')}`;
  };

  // ============================================================================
  // Render
  // ============================================================================

  const sectionHeader = (key: string, label: string, badge?: string | number) => (
    <div
      onClick={() => toggleSection(key)}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '6px 8px', cursor: 'pointer',
        background: COLORS.bgSection, borderBottom: `1px solid ${COLORS.border}`,
        userSelect: 'none',
      }}
    >
      <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', color: COLORS.textDim, letterSpacing: '0.5px' }}>
        {expandedSections[key] ? '\u25BC' : '\u25B6'} {label}
      </span>
      {badge !== undefined && (
        <span style={{
          fontSize: '9px', padding: '1px 5px',
          background: COLORS.accentDim, borderRadius: '8px',
          color: COLORS.accentLight, fontWeight: 700,
        }}>
          {badge}
        </span>
      )}
    </div>
  );

  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      height: '100%', background: COLORS.bg, color: COLORS.text,
      fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
      fontSize: '12px', borderRadius: '8px', overflow: 'hidden',
      border: `1px solid ${COLORS.border}`,
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '8px 10px',
        background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
        borderBottom: `1px solid ${COLORS.border}`,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ fontSize: '14px' }}>{'\u{1F3AE}'}</span>
          <span style={{ fontWeight: 700, fontSize: '13px' }}>Game Runner</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {isRunning && (
            <span style={{
              fontSize: '9px', padding: '2px 6px',
              background: allObjectivesComplete ? COLORS.successDim : COLORS.successDim,
              borderRadius: '4px',
              color: allObjectivesComplete ? COLORS.success : COLORS.success,
              fontWeight: 700,
              animation: 'pulse 2s infinite',
            }}>
              {allObjectivesComplete ? 'WIN' : 'RUNNING'}
            </span>
          )}
          {scenario && !isRunning && (
            <span style={{
              fontSize: '9px', padding: '2px 6px',
              background: COLORS.warningDim, borderRadius: '4px',
              color: COLORS.warning, fontWeight: 700,
            }}>
              READY
            </span>
          )}
        </div>
      </div>

      {/* Scrollable content */}
      <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
        {/* ---- Scenario Section ---- */}
        {sectionHeader('scenario', 'Scenario', scenario?.name)}
        {expandedSections.scenario && (
          <div style={{ padding: '8px' }}>
            {!scenario ? (
              <div>
                <div style={{ fontSize: '10px', color: COLORS.textDim, marginBottom: '6px' }}>
                  Select a scenario to load:
                </div>
                {SCENARIOS.map(sc => (
                  <button
                    key={sc.id}
                    onClick={() => loadScenario(sc.id)}
                    style={{
                      display: 'block', width: '100%', textAlign: 'left',
                      padding: '8px 10px', marginBottom: '4px',
                      background: COLORS.bgSection, border: `1px solid ${COLORS.border}`,
                      borderRadius: '6px', color: COLORS.text, cursor: 'pointer',
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: '11px' }}>{sc.name}</div>
                    <div style={{ fontSize: '9px', color: COLORS.textDim, marginTop: '2px' }}>{sc.description}</div>
                  </button>
                ))}
              </div>
            ) : (
              <div>
                <div style={{
                  padding: '6px 8px', marginBottom: '6px',
                  background: COLORS.bgSection, borderRadius: '5px',
                  border: `1px solid ${COLORS.border}`,
                }}>
                  <div style={{ fontWeight: 700, fontSize: '11px' }}>{scenario.name}</div>
                  <div style={{ fontSize: '9px', color: COLORS.textDim, marginTop: '2px' }}>
                    {scenario.description}
                  </div>
                  <div style={{ fontSize: '9px', color: COLORS.textDim, marginTop: '4px' }}>
                    Map: {scenario.tileMap.width}x{scenario.tileMap.height} |
                    Entities: {scenario.entities.length} |
                    Triggers: {scenario.triggerZones.length}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '4px' }}>
                  {!isRunning ? (
                    <button
                      onClick={startGame}
                      style={{
                        flex: 1, padding: '6px', borderRadius: '5px',
                        background: COLORS.success, color: '#000', fontWeight: 700,
                        fontSize: '11px', border: 'none', cursor: 'pointer',
                      }}
                    >
                      {'\u25B6'} Play
                    </button>
                  ) : (
                    <button
                      onClick={stopGame}
                      style={{
                        flex: 1, padding: '6px', borderRadius: '5px',
                        background: COLORS.warning, color: '#000', fontWeight: 700,
                        fontSize: '11px', border: 'none', cursor: 'pointer',
                      }}
                    >
                      {'\u23F8'} Pause
                    </button>
                  )}
                  <button
                    onClick={resetGame}
                    style={{
                      padding: '6px 10px', borderRadius: '5px',
                      background: COLORS.errorDim, color: COLORS.error, fontWeight: 700,
                      fontSize: '11px', border: `1px solid ${COLORS.error}40`, cursor: 'pointer',
                    }}
                  >
                    {'\u21BA'} Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ---- Objectives ---- */}
        {scenario && sectionHeader('objectives', 'Objectives', `${objectives.filter(o => o.completed).length}/${objectives.length}`)}
        {scenario && expandedSections.objectives && (
          <div style={{ padding: '8px' }}>
            {objectives.map(obj => (
              <div
                key={obj.id}
                style={{
                  display: 'flex', alignItems: 'center', gap: '6px',
                  padding: '5px 8px', marginBottom: '3px',
                  background: obj.completed ? COLORS.successDim : COLORS.bgSection,
                  borderRadius: '4px',
                  border: `1px solid ${obj.completed ? COLORS.success + '40' : COLORS.border}`,
                  opacity: obj.completed ? 0.8 : 1,
                }}
              >
                <span style={{
                  width: '14px', height: '14px', borderRadius: '50%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '9px', fontWeight: 700,
                  background: obj.completed ? COLORS.success : COLORS.border,
                  color: obj.completed ? '#000' : COLORS.textDim,
                }}>
                  {obj.completed ? '\u2713' : ' '}
                </span>
                <span style={{
                  fontSize: '10px', fontWeight: 600,
                  color: obj.completed ? COLORS.success : COLORS.text,
                  textDecoration: obj.completed ? 'line-through' : 'none',
                }}>
                  {obj.description}
                </span>
              </div>
            ))}
            {allObjectivesComplete && (
              <div style={{
                marginTop: '6px', padding: '8px', textAlign: 'center',
                background: 'linear-gradient(135deg, rgba(74, 222, 128, 0.2) 0%, rgba(96, 165, 250, 0.2) 100%)',
                borderRadius: '6px', border: `1px solid ${COLORS.success}40`,
              }}>
                <span style={{ fontSize: '14px' }}>{'\u{1F3C6}'}</span>
                <div style={{ fontSize: '11px', fontWeight: 700, color: COLORS.success, marginTop: '2px' }}>
                  All objectives complete!
                </div>
              </div>
            )}
          </div>
        )}

        {/* ---- Fog of War ---- */}
        {scenario && sectionHeader('fog', 'Fog of War', fogEnabled ? 'ON' : 'OFF')}
        {scenario && expandedSections.fog && (
          <div style={{ padding: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontSize: '10px', color: COLORS.textDim }}>Enabled</span>
              <button
                onClick={() => {
                  setFogEnabled(!fogEnabled);
                  if (fogEnabled) {
                    fogOfWar.clearFog();
                    logEvent('fog', 'Fog of war disabled');
                  } else {
                    logEvent('fog', 'Fog of war enabled');
                  }
                }}
                style={{
                  padding: '3px 8px', borderRadius: '4px',
                  background: fogEnabled ? COLORS.successDim : COLORS.bgSection,
                  color: fogEnabled ? COLORS.success : COLORS.textDim,
                  border: `1px solid ${fogEnabled ? COLORS.success + '40' : COLORS.border}`,
                  cursor: 'pointer', fontSize: '10px', fontWeight: 700,
                }}
              >
                {fogEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
              <span style={{ fontSize: '10px', color: COLORS.textDim, minWidth: '50px' }}>Radius</span>
              <input
                type="range" min={1} max={8} value={fogRadius}
                onChange={e => setFogRadius(Number(e.target.value))}
                style={{ flex: 1, accentColor: COLORS.accent }}
              />
              <span style={{
                fontSize: '10px', fontWeight: 700, color: COLORS.accentLight,
                minWidth: '20px', textAlign: 'center',
                background: COLORS.accentDim, borderRadius: '3px', padding: '1px 4px',
              }}>
                {fogRadius}
              </span>
            </div>
            <div style={{ fontSize: '9px', color: COLORS.textDim }}>
              Visible: {visibleTiles.length} tiles | Explored: {exploredTiles.length} tiles
            </div>
            <button
              onClick={() => {
                fogOfWar.clearFog();
                setVisibleTiles([]);
                setExploredTiles([]);
                logEvent('fog', 'Fog cleared - full map visible');
              }}
              style={{
                marginTop: '4px', padding: '4px 8px', borderRadius: '4px',
                background: COLORS.bgSection, color: COLORS.textDim,
                border: `1px solid ${COLORS.border}`,
                cursor: 'pointer', fontSize: '10px', width: '100%',
              }}
            >
              Clear All Fog
            </button>
          </div>
        )}

        {/* ---- Trigger Zones ---- */}
        {scenario && sectionHeader('triggers', 'Trigger Zones', `${firedTriggers.size}/${scenario.triggerZones.length}`)}
        {scenario && expandedSections.triggers && (
          <div style={{ padding: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontSize: '10px', color: COLORS.textDim }}>Show on map</span>
              <button
                onClick={() => setShowTriggerZones(!showTriggerZones)}
                style={{
                  padding: '3px 8px', borderRadius: '4px',
                  background: showTriggerZones ? COLORS.warningDim : COLORS.bgSection,
                  color: showTriggerZones ? COLORS.warning : COLORS.textDim,
                  border: `1px solid ${showTriggerZones ? COLORS.warning + '40' : COLORS.border}`,
                  cursor: 'pointer', fontSize: '10px', fontWeight: 700,
                }}
              >
                {showTriggerZones ? 'VISIBLE' : 'HIDDEN'}
              </button>
            </div>
            {scenario.triggerZones.map(trigger => (
              <div
                key={trigger.id}
                style={{
                  padding: '5px 8px', marginBottom: '3px',
                  background: firedTriggers.has(trigger.id) ? COLORS.successDim : COLORS.bgSection,
                  borderRadius: '4px',
                  border: `1px solid ${firedTriggers.has(trigger.id) ? COLORS.success + '40' : COLORS.border}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '10px', fontWeight: 600 }}>{trigger.name}</span>
                  <span style={{
                    fontSize: '8px', fontWeight: 700,
                    color: firedTriggers.has(trigger.id) ? COLORS.success : COLORS.textDim,
                  }}>
                    {firedTriggers.has(trigger.id) ? 'FIRED' : trigger.oneShot ? 'ONE-SHOT' : 'REPEAT'}
                  </span>
                </div>
                <div style={{ fontSize: '9px', color: COLORS.textDim, marginTop: '2px' }}>
                  Region: {trigger.region.map(t => `(${t.col},${t.row})`).join(' ')}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ---- Event Log ---- */}
        {sectionHeader('events', 'Event Log', events.length)}
        {expandedSections.events && (
          <div style={{ padding: '4px' }}>
            <div
              ref={eventLogRef}
              style={{
                height: '180px', overflowY: 'auto', overflowX: 'hidden',
                background: '#0a0a12', borderRadius: '5px',
                border: `1px solid ${COLORS.border}`,
                fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                fontSize: '9px',
              }}
            >
              {events.length === 0 ? (
                <div style={{
                  padding: '20px', textAlign: 'center',
                  color: COLORS.textDim, fontSize: '10px',
                }}>
                  {scenario ? 'Press Play to start...' : 'Load a scenario to begin.'}
                </div>
              ) : (
                events.map(evt => (
                  <div
                    key={evt.id}
                    style={{
                      padding: '2px 6px',
                      borderBottom: '1px solid #151520',
                      display: 'flex', gap: '6px', alignItems: 'flex-start',
                    }}
                  >
                    <span style={{ color: COLORS.textDim, flexShrink: 0 }}>
                      {formatTime(evt.timestamp)}
                    </span>
                    <span style={{
                      color: EVENT_COLORS[evt.type],
                      fontWeight: 600, flexShrink: 0, minWidth: '42px',
                    }}>
                      [{evt.type.toUpperCase()}]
                    </span>
                    <span style={{ color: COLORS.text, wordBreak: 'break-word' }}>
                      {evt.message}
                    </span>
                  </div>
                ))
              )}
            </div>
            {events.length > 0 && (
              <button
                onClick={() => setEvents([])}
                style={{
                  marginTop: '4px', padding: '3px 8px', borderRadius: '4px',
                  background: COLORS.bgSection, color: COLORS.textDim,
                  border: `1px solid ${COLORS.border}`,
                  cursor: 'pointer', fontSize: '9px', width: '100%',
                }}
              >
                Clear Log
              </button>
            )}
          </div>
        )}
      </div>

      {/* Status bar */}
      <div style={{
        padding: '4px 8px',
        background: COLORS.bgSection, borderTop: `1px solid ${COLORS.border}`,
        display: 'flex', justifyContent: 'space-between',
        fontSize: '9px', color: COLORS.textDim,
      }}>
        <span>
          {playerEntity ? `Player: (${playerEntity.position.col}, ${playerEntity.position.row})` : 'No player'}
        </span>
        <span>
          {allEntities.length} entities | {isAvailable ? 'Ready' : 'Loading...'}
        </span>
      </div>
    </div>
  );
};

export default GameRunnerWidget;
