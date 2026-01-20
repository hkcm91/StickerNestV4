/**
 * HomeBuilder Widget - Type Definitions
 */

import type { Vector3 } from 'three';

// ============================================================================
// Material Types
// ============================================================================

export type BuildingMaterial =
  | 'drywall'
  | 'brick'
  | 'concrete'
  | 'wood'
  | 'glass'
  | 'metal';

export interface MaterialConfig {
  type: BuildingMaterial;
  color: string;
  metalness: number;
  roughness: number;
  opacity: number;
}

// ============================================================================
// Wall Types
// ============================================================================

export interface WallSegment {
  id: string;
  startPoint: [number, number, number];
  endPoint: [number, number, number];
  height: number;
  thickness: number;
  material: MaterialConfig;
  hasCollision: boolean;
  visible: boolean;
  openings: WallOpening[];
  createdAt: number;
}

export interface WallOpening {
  id: string;
  type: 'door' | 'window';
  position: number; // 0-1 along wall
  width: number;
  height: number;
  bottomOffset: number;
}

// ============================================================================
// Floor Types
// ============================================================================

export interface FloorSection {
  id: string;
  corners: [number, number, number][];
  thickness: number;
  yPosition: number;
  material: MaterialConfig;
  hasCollision: boolean;
  visible: boolean;
  createdAt: number;
}

// ============================================================================
// Builder State Types
// ============================================================================

export type BuildingMode =
  | 'select'
  | 'wall'
  | 'floor'
  | 'door'
  | 'window'
  | 'erase';

export interface PlacementState {
  isPlacing: boolean;
  startPoint: [number, number, number] | null;
  previewPoint: [number, number, number] | null;
  points: [number, number, number][]; // For floor polygon
}

export interface SelectionState {
  selectedIds: string[];
  hoveredId: string | null;
}

export type GridType = 'fancy' | 'simple';

export interface GridConfig {
  enabled: boolean;
  cellSize: number;
  visible: boolean;
  color: string;
  opacity: number;
  extent: number;
  type: GridType;
  lineThickness: number;
  sectionThickness: number;
  showSections: boolean;
  sectionSize: number;
}

// ============================================================================
// Defaults
// ============================================================================

export const DEFAULT_WALL_MATERIAL: MaterialConfig = {
  type: 'drywall',
  color: '#e8e8e8',
  metalness: 0,
  roughness: 0.9,
  opacity: 1,
};

export const DEFAULT_FLOOR_MATERIAL: MaterialConfig = {
  type: 'wood',
  color: '#8b7355',
  metalness: 0,
  roughness: 0.7,
  opacity: 1,
};

export const DEFAULT_GRID_CONFIG: GridConfig = {
  enabled: true,
  cellSize: 0.5, // 50cm grid
  visible: true,
  color: '#8b5cf6',
  opacity: 0.2,
  extent: 15,
  type: 'fancy',
  lineThickness: 0.6,
  sectionThickness: 1.2,
  showSections: true,
  sectionSize: 4,
};

export const WALL_HEIGHT = 2.5;
export const WALL_THICKNESS = 0.15;
export const FLOOR_THICKNESS = 0.1;

// ============================================================================
// Utilities
// ============================================================================

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function snapToGrid(
  point: [number, number, number],
  gridSize: number
): [number, number, number] {
  return [
    Math.round(point[0] / gridSize) * gridSize,
    Math.round(point[1] / gridSize) * gridSize,
    Math.round(point[2] / gridSize) * gridSize,
  ];
}

export function calculateWallLength(start: [number, number, number], end: [number, number, number]): number {
  const dx = end[0] - start[0];
  const dz = end[2] - start[2];
  return Math.sqrt(dx * dx + dz * dz);
}

export function calculateWallRotation(start: [number, number, number], end: [number, number, number]): number {
  const dx = end[0] - start[0];
  const dz = end[2] - start[2];
  return Math.atan2(dx, dz);
}

export function calculateWallCenter(
  start: [number, number, number],
  end: [number, number, number],
  height: number
): [number, number, number] {
  return [
    (start[0] + end[0]) / 2,
    start[1] + height / 2,
    (start[2] + end[2]) / 2,
  ];
}
