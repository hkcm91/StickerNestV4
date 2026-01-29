/**
 * Book3D Widget - Manifest
 */

import type { WidgetManifest } from '../../../../types/manifest';

export const Book3DWidgetManifest: WidgetManifest = {
  id: 'stickernest.book3d',
  name: 'Book 3D',
  version: '1.1.0',
  kind: '3d',
  category: 'spatial',
  entry: 'index.tsx',
  description: 'A fully customizable 3D book with cover image, spine text, back cover metadata, auto color extraction, and dynamic thickness based on page count.',
  author: 'StickerNest',
  tags: ['spatial', '3d', 'vr', 'ar', 'book', 'library', 'reading', 'literature', 'data-driven', 'customizable'],
  inputs: {
    coverUrl: { type: 'string', description: 'URL of the book cover image' },
    title: { type: 'string', description: 'Book title' },
    author: { type: 'string', description: 'Book author' },
    summary: { type: 'string', description: 'Book description/summary' },
    rating: { type: 'number', description: 'Star rating (0-5)' },
    genre: { type: 'string', description: 'Book genre/category' },
    isbn: { type: 'string', description: 'ISBN number' },
    pageCount: { type: 'number', description: 'Number of pages (affects book thickness)' },
    spineColor: { type: 'string', description: 'Spine color (hex)' },
    backColor: { type: 'string', description: 'Back cover color (hex)' },
    autoExtractColors: { type: 'boolean', description: 'Auto-extract spine/back colors from cover image' },
  },
  outputs: {},
  capabilities: {
    draggable: true,
    resizable: false,
    rotatable: true,
    supports3d: true,
    supportsDataBinding: true,
  },
  io: {
    inputs: [
      { name: 'coverUrl', type: 'string', description: 'Cover image URL' },
      { name: 'title', type: 'string', description: 'Book title' },
      { name: 'author', type: 'string', description: 'Author name' },
      { name: 'summary', type: 'text', description: 'Book summary' },
      { name: 'rating', type: 'number', description: 'Rating (0-5)' },
      { name: 'genre', type: 'string', description: 'Genre' },
      { name: 'isbn', type: 'string', description: 'ISBN' },
      { name: 'pageCount', type: 'number', description: 'Page count' },
      { name: 'autoExtractColors', type: 'boolean', description: 'Auto-extract colors' },
    ],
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
