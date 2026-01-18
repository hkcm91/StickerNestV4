/**
 * Spatial AI Agent
 * ================
 * AI-assisted VR interactions with voice, gestures, and spatial understanding
 */

export {
  SpatialAIAgent,
  getSpatialAIAgent,
  disposeSpatialAIAgent,
} from './SpatialAIAgent';

export type {
  Vector3,
  Quaternion,
  SpatialEntity,
  SpatialContext,
  VoiceCommand,
  GestureIntent,
  AIAction,
  AIActionType,
  AIResponse,
  VisualFeedback,
  ConversationTurn,
  AIEventType,
  AIEvent,
} from './SpatialAIAgent';

export {
  useSpatialAI,
  useVoiceControl,
  useAIContext,
  useAIActions,
  useGestureAI,
  useAIConfirmation,
} from './useSpatialAI';
