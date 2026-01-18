/**
 * ModelBrowser3D - Types
 */

import type { Vector3 } from 'three';

export interface Model3DEntry {
  id: string;
  name: string;
  thumbnailUrl: string;
  previewUrl?: string;
  modelUrl: string;
  format: 'glb' | 'gltf';
  source: 'polyhaven' | 'polypizza' | 'local';
  category: string;
  author?: string;
  license: string;
}

export interface PlacedModel {
  id: string;
  modelId: string;
  name: string;
  url: string;
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
  scale: { x: number; y: number; z: number };
  locked: boolean;
  visible: boolean;
}

export interface ModelCategory {
  id: string;
  name: string;
  icon?: string;
}

export const MODEL_CATEGORIES: ModelCategory[] = [
  { id: 'all', name: 'All' },
  { id: 'furniture', name: 'Furniture' },
  { id: 'decorations', name: 'Decor' },
  { id: 'nature', name: 'Nature' },
  { id: 'props', name: 'Props' },
  { id: 'electronics', name: 'Electronics' },
  { id: 'vehicles', name: 'Vehicles' },
  { id: 'characters', name: 'Characters' },
];
