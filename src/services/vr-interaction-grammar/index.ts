/**
 * VR Interaction Grammar
 * ======================
 * Standardized VR interactions for StickerNest
 */

export {
  VRInteractionGrammar,
  Interactable,
  getVRInteractionGrammar,
  disposeVRInteractionGrammar,
} from './VRInteractionGrammar';

export type {
  InteractionType,
  HandednessType,
  GestureType,
  Vector3,
  Quaternion,
  InteractableConfig,
  GrabState,
  SnapZone,
  ResizeState,
  PokeState,
  ProximityEvent,
  ThrowData,
  InteractionEvent,
} from './VRInteractionGrammar';

export {
  useVRInteractionGrammar,
  useInteractable,
  useGrabInteraction,
  useGestureDetection,
  useSnapZones,
  useGazeInteraction,
} from './useVRInteractions';

export type {
  UseInteractableOptions,
  UseGrabOptions,
  UseGestureOptions,
  UseGazeOptions,
} from './useVRInteractions';
