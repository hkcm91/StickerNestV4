/**
 * Aquarium Widget - Main Exports
 */

export { Aquarium3D } from './AquariumWidget';
export type { AquariumProps } from './AquariumWidget';
export { AquariumWidgetManifest } from './manifest';

import { Aquarium3D } from './AquariumWidget';
import { AquariumWidgetManifest } from './manifest';
import type { BuiltinWidget } from '../../types';

export const AquariumWidget: BuiltinWidget = {
  manifest: AquariumWidgetManifest,
  component: Aquarium3D,
};

export default AquariumWidget;
