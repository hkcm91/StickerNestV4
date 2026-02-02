/**
 * StickerNest Widget Lab - AI Transparency Components
 *
 * UI components for AI widget transparency, capability disclosure,
 * and data access reporting.
 */

// Capability badges and lists
export {
    AICapabilityBadge,
    AICapabilityList,
    AIRiskSummary,
    CAPABILITY_INFO,
    getRiskColor,
    getCategoryColor,
} from './AICapabilityBadge';
export type { AICapabilityType, CapabilityInfo } from './AICapabilityBadge';

// Disclosure card for marketplace
export { AIDisclosureCard } from './AIDisclosureCard';
export type { AIWidgetDisclosure, DataAccessDeclaration } from './AIDisclosureCard';

// Data access report
export { AIDataAccessReport } from './AIDataAccessReport';
export type { DataAccessEvent } from './AIDataAccessReport';

// Inspector panel
export { AICapabilityInspector } from './AICapabilityInspector';
export type { AIWidgetInspection } from './AICapabilityInspector';
