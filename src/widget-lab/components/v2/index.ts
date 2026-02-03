/**
 * StickerNest Widget Lab V2 Components
 *
 * Enhanced Widget Lab with node graph, inspector, preview, and debug tools.
 */

export { LabHeader } from './LabHeader';
export { LabOutliner } from './LabOutliner';
export { NodeGraphView } from './NodeGraphView';
export { LabInspector } from './LabInspector';
export { PreviewCanvas } from './PreviewCanvas';
export { DebugConsole } from './DebugConsole';
export { PlannedNodeEditor } from './PlannedNodeEditor';
export { AIAssistantPanel } from './AIAssistantPanel';
export { Preview3D } from './Preview3D';
export { WidgetTemplateLibrary } from './WidgetTemplateLibrary';
export type { WidgetTemplate, TemplateCategory } from './WidgetTemplateLibrary';
export { KeyboardShortcutsPanel } from './KeyboardShortcutsPanel';
export type { KeyboardShortcutsPanelProps } from './KeyboardShortcutsPanel';

// Testing components
export { WidgetTestingPanel } from './testing';

// AI Memory components
export { AIMemoryViewer, AIMemoryCard, AIMemoryStats } from './ai-memory';

// AI Transparency components
export {
    AICapabilityBadge,
    AICapabilityList,
    AIRiskSummary,
    AIDisclosureCard,
    AIDataAccessReport,
    AICapabilityInspector,
} from './ai-transparency';

// Permission components
export {
    PermissionRequestDialog,
    PermissionAuditPanel,
    AITrustSettings,
} from './permissions';
