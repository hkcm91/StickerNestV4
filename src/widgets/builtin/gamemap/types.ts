/**
 * StickerNest v2 - Game Map Widget Types
 * Simplified types that sync with canvas grid settings
 */

export type TerrainType =
  | 'grass'
  | 'water'
  | 'sand'
  | 'stone'
  | 'forest'
  | 'mountain'
  | 'road'
  | 'lava'
  | 'ice'
  | 'empty';

export interface TerrainConfig {
  id: TerrainType;
  name: string;
  color: string;
  emoji: string;
}

export interface MapCell {
  row: number;
  col: number;
  terrain: TerrainType;
}

export interface GameMapWidgetProps {
  showToolbar?: boolean;
  readOnly?: boolean;
}

export const TERRAIN_PALETTE: TerrainConfig[] = [
  { id: 'grass', name: 'Grass', color: '#4ade80', emoji: '🌿' },
  { id: 'water', name: 'Water', color: '#38bdf8', emoji: '💧' },
  { id: 'sand', name: 'Sand', color: '#fcd34d', emoji: '🏖️' },
  { id: 'stone', name: 'Stone', color: '#94a3b8', emoji: '🪨' },
  { id: 'forest', name: 'Forest', color: '#22c55e', emoji: '🌲' },
  { id: 'mountain', name: 'Mountain', color: '#78716c', emoji: '⛰️' },
  { id: 'road', name: 'Road', color: '#a8a29e', emoji: '🛤️' },
  { id: 'lava', name: 'Lava', color: '#ef4444', emoji: '🌋' },
  { id: 'ice', name: 'Ice', color: '#e0f2fe', emoji: '❄️' },
  { id: 'empty', name: 'Eraser', color: 'transparent', emoji: '⬜' },
];
