/**
 * Spatial Widget Transformer
 * ==========================
 * Transform 2D widgets into 3D VR objects
 */

export {
  SpatialWidget,
  SpatialWidgetTransformer,
  getSpatialWidgetTransformer,
  disposeSpatialWidgetTransformer,
} from './SpatialWidgetTransformer';

export type {
  WidgetRenderMode,
  SpatialTransform,
  Widget2DState,
  Widget3DState,
  SpatialWidgetConfig,
  InputMapping,
  SpatialWidgetEvent,
} from './SpatialWidgetTransformer';

export {
  useSpatialWidgets,
  useSpatialWidget,
  useSpatialMode,
} from './useSpatialWidgets';

export type {
  UseSpatialWidgetsReturn,
  UseSpatialWidgetOptions,
  UseSpatialWidgetReturn,
} from './useSpatialWidgets';
