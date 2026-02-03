/**
 * StickerNest v2 - Types Index
 *
 * Central export point for all type definitions
 */

// Domain types (core models)
export * from './domain';

// Runtime types (events, context)
export * from './runtime';

// Manifest types (widget manifests)
export * from './manifest';

// Capability types (I/O, permissions)
export * from './capabilities';

// Entity types (canvas entities)
export * from './entities';

// Skin types (theming)
export * from './skin';

// Widget types (unified widget contract)
export * from './widget';

// Transform types (hierarchical transform system)
export * from './transform';

// Pipeline product types (embeddable selling)
export * from './pipelineProduct';

// Library types (widget taxonomy, categories, badges)
export * from './library';

// Port types (pipeline connection type system)
export * from './portTypes';

// Widget state schema types (typed persistence)
export * from './widgetState';

// Widget category types (7-category taxonomy)
export * from './widgetCategory';

// Connection status types (debug indicators)
export * from './connectionStatus';

// Widget Lab types (AI generation, pipelines)
export * from './widgetLab';

// Slot migration types (versioning, connection migration)
export * from './slotMigration';

// Physics 2D types
export * from './physics2d';

// Scene physics configuration types
export * from './scenePhysics';

// Tile map types (grid coordinates, elevation, cliffs)
export * from './tileMap';

// Map layer API types (widget integration, camera, entities)
export * from './mapLayer';
