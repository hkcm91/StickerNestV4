/**
 * Environment Scene Renderer
 *
 * Central component that renders the active ambient scene based on store state.
 * Supports switching between different environment themes:
 * - cosmos: Purple geometric meshes, aurora, nebulae (default)
 * - forest: Procedural trees, grass, nature atmosphere
 * - galaxy: Deep space with milky way and cosmic dust
 * - interior: Cozy room interior with furniture silhouettes
 */

export { AmbientSceneRenderer } from './AmbientSceneRenderer';
export { CosmosEnvironment } from './CosmosEnvironment';
export { ForestEnvironment } from './ForestEnvironment';
export { GalaxyEnvironment } from './GalaxyEnvironment';
export { InteriorEnvironment } from './InteriorEnvironment';
