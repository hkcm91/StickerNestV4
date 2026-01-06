/**
 * StickerNest - 3D Model Browser Types
 */

export type ModelSource = 'polypizza' | 'polyhaven';

export interface Model3D {
  id: string;
  name: string;
  thumbnailUrl: string;
  previewUrl?: string;
  modelUrl: string;
  format: 'glb' | 'gltf';
  source: ModelSource;
  category?: string;
  author?: string;
  license: string;
  downloadCount?: number;
}

export interface ModelCategory {
  id: string;
  name: string;
  icon?: string;
  count?: number;
}

export interface ModelSearchParams {
  query?: string;
  category?: string;
  source?: ModelSource;
  page?: number;
  limit?: number;
}

export interface ModelSearchResult {
  models: Model3D[];
  total: number;
  page: number;
  hasMore: boolean;
}

export interface DraggedModel {
  model: Model3D;
  startX: number;
  startY: number;
}

export interface ModelBrowserState {
  source: ModelSource;
  category: string;
  query: string;
  selectedModel: Model3D | null;
}

export interface TransformOptions {
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
  scale: { x: number; y: number; z: number };
  locked: boolean;
}
