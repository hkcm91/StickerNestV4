/**
 * Aquarium Widget - Manifest
 */

import type { WidgetManifest } from '../../../../types/manifest';

export const AquariumWidgetManifest: WidgetManifest = {
  id: 'stickernest.aquarium',
  name: 'Aquarium',
  version: '1.0.0',
  kind: '3d',
  category: 'spatial',
  entry: 'index.tsx',
  description: 'A stylized aquarium tank with animated fish and bubbles.',
  author: 'StickerNest',
  tags: ['spatial', '3d', 'vr', 'ar', 'aquarium', 'fish', 'water', 'ambient', 'decor'],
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
    width: 360,
    height: 280,
    minWidth: 240,
    minHeight: 180,
  },
};

export default AquariumWidgetManifest;
