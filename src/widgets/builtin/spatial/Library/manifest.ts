/**
 * Book3D Widget - Manifest
 */

import type { WidgetManifest } from '../../../../types/manifest';

export const Book3DWidgetManifest: WidgetManifest = {
  id: 'stickernest.book3d',
  name: 'Book 3D',
  version: '1.0.0',
  kind: '3d',
  category: 'spatial',
  entry: 'index.tsx',
  description: 'A data-driven 3D book with customizable cover, spine color, and thickness based on page count.',
  author: 'StickerNest',
  tags: ['spatial', '3d', 'vr', 'ar', 'book', 'library', 'reading', 'literature', 'data-driven'],
  inputs: {},
  outputs: {},
  capabilities: {
    draggable: true,
    resizable: false,
    rotatable: true,
    supports3d: true,
  },
  io: {
    inputs: [],
    outputs: [],
  },
  size: {
    width: 320,
    height: 240,
    minWidth: 240,
    minHeight: 180,
  },
};

export default Book3DWidgetManifest;
