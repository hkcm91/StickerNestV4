/**
 * Library Manager Widget - Main Exports
 */

export { LibraryManager } from './LibraryManager';
export { LibraryManagerManifest } from './manifest';

import { LibraryManager } from './LibraryManager';
import { LibraryManagerManifest } from './manifest';
import type { BuiltinWidget } from '../builtin/types';

export const LibraryManagerWidget: BuiltinWidget = {
  manifest: LibraryManagerManifest,
  component: LibraryManager,
};

export default LibraryManagerWidget;
