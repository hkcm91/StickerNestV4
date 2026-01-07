/**
 * ModelBrowser3D - Widget Manifest
 */

import type { WidgetManifest } from '../../../../types/manifest';

export const ModelBrowser3DManifest: WidgetManifest = {
  id: 'stickernest.model-browser-3d',
  name: '3D Model Browser',
  version: '1.0.0',
  kind: '3d',
  category: 'spatial',
  entry: 'native',
  description: 'Browse and place free 3D models from Poly Haven. Native 3D widget for VR/AR spaces.',
  author: 'StickerNest',
  tags: ['3d', 'models', 'vr', 'ar', 'spatial', 'poly-haven', 'gltf'],
  inputs: {},
  outputs: {
    'model.placed': {
      type: 'event',
      description: 'Emitted when a model is placed in the scene',
    },
    'model.removed': {
      type: 'event',
      description: 'Emitted when a model is removed from the scene',
    },
  },
  capabilities: {
    draggable: false,
    resizable: false,
    rotatable: false,
  },
  io: {
    inputs: [],
    outputs: ['model.placed', 'model.removed'],
  },
  size: {
    width: 500,
    height: 550,
    minWidth: 400,
    minHeight: 450,
    scaleMode: 'scale',
  },
};

export default ModelBrowser3DManifest;
