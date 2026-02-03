/**
 * StickerNest v2 - Services Index
 *
 * Central export point for all service modules
 */

// Tile depth sorting (isometric rendering order)
export * from './TileDepthSorter';

// Auto-tile service (bitmask-based tile selection)
export * from './AutoTileService';

// Cliff service (elevation-based cliff face detection)
export * from './CliffService';

// Map Layer System (core map engine)
export * from './MapLayerService';
export * from './SpatialEventBus';
export * from './MapCameraService';
export * from './MapEntitySystem';
export * from './TilesetLoader';

// Transform service
export * from './TransformService';

// Scene graph service
export * from './SceneGraphService';

// Schema registry service
export * from './SchemaRegistryService';

// Collaboration service
export * from './CollaborationService';

// AI Memory service
export * from './AIMemoryService';

// Content tag service
export * from './ContentTagService';

// Vacuum service
export * from './VacuumService';

// Data API service
export * from './DataAPIService';

// Field auto mapper
export * from './FieldAutoMapper';

// Widget services
export * from './widgetInstanceService';
export * from './widgetInstallService';
export * from './widgetExporter';
export * from './widgetTemplateEngine';

// Pipeline services
export * from './pipelinesClient';
export * from './pipelineTemplateService';

// Storage services
export * from './stickerStorageService';
export * from './sharedWidgetsClient';

// External API services
export * from './externalStickerAPIs';
export * from './GoogleBooksService';
export * from './sketchfabAPI';
export * from './polyHavenApi';

// Auth services
export * from './auth';
export * from './inviteCodeService';

// Workspace compiler
export * from './workspaceCompiler';

// User key manager
export * from './UserKeyManager';

// Bridge access service
export * from './BridgeAccessService';

// Sub-module re-exports
export * from './api';
export * from './learning';
export * from './sceneGraph';
export * from './physics-2d';
export * from './vr-physics';
export * from './vr-performance-governor';
export * from './vr-interaction-grammar';
export * from './haptics-library';
export * from './spatial-ai-agent';
export * from './quest-runtime';
export * from './workflow';
export * from './stream';
