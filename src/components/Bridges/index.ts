/**
 * Bridges Components Index
 *
 * Components for integrating external data sources (Notion, Obsidian, etc.)
 */

// Main connection component
export { NotionConnect, NotionConnectButton } from './NotionConnect';
export type { NotionConnectProps, NotionConnectButtonProps } from './NotionConnect';

// Database picker
export { DatabasePicker } from './DatabasePicker';
export type { DatabasePickerProps, DatabasePickerView } from './DatabasePicker';

// Schema mapper
export { SchemaMapper } from './SchemaMapper';
export type { SchemaMapperProps, FieldMapping, SchemaMappingResult } from './SchemaMapper';

// Field icons
export { NotionFieldIcon, NotionFieldBadge, NOTION_TYPE_LABELS } from './NotionFieldIcon';
export type { NotionFieldIconProps, NotionFieldBadgeProps } from './NotionFieldIcon';
