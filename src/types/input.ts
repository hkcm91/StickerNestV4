/**
 * Unified Input Types for StickerNest
 *
 * Provides a common event interface for all input sources:
 * keyboard, mouse, touch, and gamepad controllers.
 * All input events flow through EventBus for unified handling.
 */

/** Input device sources */
export type InputSource = 'keyboard' | 'mouse' | 'touch' | 'gamepad';

/**
 * Movement input event (WASD, arrow keys, left stick, swipe)
 * Normalized direction vector for consistent handling.
 */
export interface MoveInputEvent {
  type: 'input:move';
  source: InputSource;
  /** Direction vector, each axis normalized -1 to 1 */
  direction: { x: number; y: number };
  /** Overall magnitude 0 to 1 (useful for analog stick intensity) */
  magnitude: number;
  /** Player/controller index for local multiplayer */
  playerId?: number;
  timestamp: number;
}

/**
 * Look/camera input event (mouse delta, right stick)
 * For panning, rotating camera, or cursor movement.
 */
export interface LookInputEvent {
  type: 'input:look';
  source: 'mouse' | 'gamepad';
  /** Delta movement since last frame */
  delta: { x: number; y: number };
  /** Player/controller index for local multiplayer */
  playerId?: number;
  timestamp: number;
}

/**
 * Action input event (button press/release)
 * Maps physical buttons to semantic actions.
 */
export interface ActionInputEvent {
  type: 'input:action';
  source: InputSource;
  /** Semantic action name: 'confirm', 'cancel', 'menu', 'jump', 'attack', etc. */
  action: string;
  /** Original button identifier: 'a', 'b', 'space', 'leftClick', 'enter', etc. */
  button: string;
  /** True if pressed, false if released */
  pressed: boolean;
  /** Player/controller index for local multiplayer */
  playerId?: number;
  timestamp: number;
}

/**
 * Input device connection event
 * Fired when devices connect or disconnect.
 */
export interface InputConnectionEvent {
  type: 'input:connected' | 'input:disconnected';
  source: InputSource;
  /** Unique device identifier */
  deviceId: string;
  /** Human-readable device name */
  deviceName: string;
  /** Player/controller index assigned */
  playerId?: number;
  timestamp: number;
}

/** Union of all input event types */
export type InputEvent =
  | MoveInputEvent
  | LookInputEvent
  | ActionInputEvent
  | InputConnectionEvent;

/**
 * Default action mappings for gamepad buttons
 * Maps button names to semantic actions.
 */
export const DEFAULT_GAMEPAD_ACTION_MAPPING: Record<string, string> = {
  a: 'confirm',
  b: 'cancel',
  x: 'action1',
  y: 'action2',
  lb: 'prevItem',
  rb: 'nextItem',
  lt: 'zoomOut',
  rt: 'zoomIn',
  start: 'menu',
  select: 'inventory',
  l3: 'sprint',
  r3: 'look',
  dpad_up: 'up',
  dpad_down: 'down',
  dpad_left: 'left',
  dpad_right: 'right',
};

/**
 * Type guard to check if an event is a MoveInputEvent
 */
export function isMoveInputEvent(event: InputEvent): event is MoveInputEvent {
  return event.type === 'input:move';
}

/**
 * Type guard to check if an event is a LookInputEvent
 */
export function isLookInputEvent(event: InputEvent): event is LookInputEvent {
  return event.type === 'input:look';
}

/**
 * Type guard to check if an event is an ActionInputEvent
 */
export function isActionInputEvent(event: InputEvent): event is ActionInputEvent {
  return event.type === 'input:action';
}

/**
 * Type guard to check if an event is an InputConnectionEvent
 */
export function isInputConnectionEvent(event: InputEvent): event is InputConnectionEvent {
  return event.type === 'input:connected' || event.type === 'input:disconnected';
}
