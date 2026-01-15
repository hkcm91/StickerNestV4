/**
 * StickerNest v2 - Collaboration Components
 *
 * Components for real-time multi-user collaboration on canvases.
 */

export { CursorOverlay } from './CursorOverlay';
export { SelectionHighlight } from './SelectionHighlight';
export { CollaboratorAvatars } from './CollaboratorAvatars';
export { PresenceBadge } from './PresenceBadge';
export { ConnectionStatusIndicator } from './ConnectionStatusIndicator';

// Conflict UI
export { ConflictToast, ConflictToastContainer } from './ConflictToast';
export type { CollaborationConflict, ConflictType } from './ConflictToast';
export {
  CollaborationConflictProvider,
  useCollaborationConflictContext,
} from './CollaborationConflictProvider';
