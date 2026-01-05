/**
 * StickerNest v2 - Canvas Manager Service
 *
 * This file re-exports from the modular canvasManager/ directory
 * for backward compatibility with existing imports.
 *
 * @see ./canvasManager/CanvasManager.ts for the main class
 * @see ./canvasManager/types.ts for type definitions
 * @see ./canvasManager/localStorage.ts for local storage operations
 * @see ./canvasManager/supabaseOperations.ts for Supabase operations
 * @see ./canvasManager/useCanvasManager.ts for the React hook
 */

// Re-export everything from the modular structure
export * from './canvasManagerModule';
