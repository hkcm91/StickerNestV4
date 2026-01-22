/**
 * StickerNest v2 - Imaging Widgets Module
 *
 * AI-powered image generation and manipulation widgets.
 */

export { AIImageStudioWidget, AIImageStudioManifest, AIImageStudioHTML } from './AIImageStudioWidget';
export type { AIImageProvider, KeyStatus, StylePreset, ModelConfig, GenerationHistoryItem } from './AIImageStudioWidget';

// Re-export as a collection for easy registration
import { AIImageStudioWidget } from './AIImageStudioWidget';

export const IMAGING_WIDGETS = {
  'stickernest.ai-image-studio': AIImageStudioWidget,
};
