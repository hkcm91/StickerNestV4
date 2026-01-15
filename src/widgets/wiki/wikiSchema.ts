/**
 * StickerNest Wiki System - Schema Definitions
 */

export type Vec3 = { x: number; y: number; z: number };

export interface WikiPlacement {
  x: number;
  y: number;
  z?: number;
  rotation?: number | Vec3;
  scale?: number | Vec3;
}

export interface WikiPageRelationships {
  parentId?: string;
  childIds?: string[];
  relatedIds?: string[];
}

export interface WikiAccessControl {
  ownerId?: string;
  access?: 'private' | 'shared' | 'public';
  allowedUserIds?: string[];
}

export interface WikiPage {
  id: string;
  slug: string;
  title: string;
  body: string;
  tags: string[];
  backlinks: string[];
  forwardLinks: string[];
  coverImage?: string;
  createdAt: number;
  updatedAt: number;
  placement?: WikiPlacement;
  relationships?: WikiPageRelationships;
  access?: WikiAccessControl;
  canvasId?: string;
}

export interface WikiRegistrySnapshot {
  pages: Record<string, WikiPage>;
  pageOrder: string[];
}
