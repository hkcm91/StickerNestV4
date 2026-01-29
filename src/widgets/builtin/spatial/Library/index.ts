/**
 * Book3D Widget - Main Exports
 */

export { Book3D, useBook3D } from './Book3D';
export type { BookData, Book3DRef, Book3DProps } from './Book3D';
export { Book3DWidgetManifest } from './manifest';

import { Book3D } from './Book3D';
import { Book3DWidgetManifest } from './manifest';
import type { BuiltinWidget } from '../../types';

export const Book3DWidget: BuiltinWidget = {
  manifest: Book3DWidgetManifest,
  component: Book3D,
};

export default Book3DWidget;
