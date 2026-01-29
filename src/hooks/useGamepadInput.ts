/**
 * useGamepadInput - Standard Gamepad Input System for StickerNest
 *
 * Provides unified gamepad input handling for canvas navigation and interactions.
 * Supports Xbox, PlayStation, and standard HID gamepads via the Gamepad API.
 */

import { useState, useEffect, useCallback, useRef } from 'react';

// Standard gamepad button indices (Xbox/PlayStation layout)
export const GAMEPAD_BUTTONS = {
  A: 0,           // Xbox A / PS Cross
  B: 1,           // Xbox B / PS Circle
  X: 2,           // Xbox X / PS Square
  Y: 3,           // Xbox Y / PS Triangle
  LB: 4,          // Left Bumper / L1
  RB: 5,          // Right Bumper / R1
  LT: 6,          // Left Trigger / L2
  RT: 7,          // Right Trigger / R2
  SELECT: 8,      // Back / Share
  START: 9,       // Start / Options
  L3: 10,         // Left Stick Press
  R3: 11,         // Right Stick Press
  DPAD_UP: 12,
  DPAD_DOWN: 13,
  DPAD_LEFT: 14,
  DPAD_RIGHT: 15,
} as const;

// Axis indices
export const GAMEPAD_AXES = {
  LEFT_X: 0,
  LEFT_Y: 1,
  RIGHT_X: 2,
  RIGHT_Y: 3,
} as const;

export interface GamepadState {
  connected: boolean;
  id: string;
  buttons: boolean[];
  axes: number[];
  timestamp: number;
}

export interface GamepadActions {
  select: boolean;        // A button - confirm/select
  cancel: boolean;        // B button - cancel/back
  menu: boolean;          // Start button - open menu
  navigate: { x: number; y: number };  // Left stick - navigation
  look: { x: number; y: number };      // Right stick - camera/pan
  zoomIn: boolean;        // RT - zoom in
  zoomOut: boolean;       // LT - zoom out
  nextItem: boolean;      // RB - next item
  prevItem: boolean;      // LB - previous item
  dpad: { up: boolean; down: boolean; left: boolean; right: boolean };
}

export interface UseGamepadInputOptions {
  deadzone?: number;      // Stick deadzone (0-1), default 0.15
  pollRate?: number;      // Polling interval in ms, default 16 (~60fps)
  gamepadIndex?: number;  // Which gamepad to use, default 0
  enabled?: boolean;      // Enable/disable polling, default true
}

export interface UseGamepadInputReturn {
  state: GamepadState | null;
  actions: GamepadActions;
  gamepads: GamepadState[];
  isPressed: (button: number) => boolean;
  wasJustPressed: (button: number) => boolean;
  wasJustReleased: (button: number) => boolean;
  getAxis: (axis: number) => number;
  vibrate: (duration: number, weakMagnitude?: number, strongMagnitude?: number) => void;
}

const DEFAULT_ACTIONS: GamepadActions = {
  select: false,
  cancel: false,
  menu: false,
  navigate: { x: 0, y: 0 },
  look: { x: 0, y: 0 },
  zoomIn: false,
  zoomOut: false,
  nextItem: false,
  prevItem: false,
  dpad: { up: false, down: false, left: false, right: false },
};

export function useGamepadInput(options: UseGamepadInputOptions = {}): UseGamepadInputReturn {
  const {
    deadzone = 0.15,
    pollRate = 16,
    gamepadIndex = 0,
    enabled = true,
  } = options;

  const [state, setState] = useState<GamepadState | null>(null);
  const [gamepads, setGamepads] = useState<GamepadState[]>([]);
  const prevButtonsRef = useRef<boolean[]>([]);
  const rafRef = useRef<number>();

  // Apply deadzone to axis value
  const applyDeadzone = useCallback((value: number): number => {
    if (Math.abs(value) < deadzone) return 0;
    const sign = value > 0 ? 1 : -1;
    return sign * ((Math.abs(value) - deadzone) / (1 - deadzone));
  }, [deadzone]);

  // Convert raw gamepad to state
  const gamepadToState = useCallback((gp: Gamepad | null): GamepadState | null => {
    if (!gp) return null;
    return {
      connected: gp.connected,
      id: gp.id,
      buttons: gp.buttons.map(b => b.pressed),
      axes: gp.axes.map(a => applyDeadzone(a)),
      timestamp: gp.timestamp,
    };
  }, [applyDeadzone]);

  // Poll gamepad state
  const pollGamepads = useCallback(() => {
    if (!enabled) return;

    const rawGamepads = navigator.getGamepads?.() || [];
    const activeGamepads: GamepadState[] = [];

    for (const gp of rawGamepads) {
      const gpState = gamepadToState(gp);
      if (gpState) activeGamepads.push(gpState);
    }

    setGamepads(activeGamepads);
    setState(activeGamepads[gamepadIndex] || null);
  }, [enabled, gamepadIndex, gamepadToState]);

  // Set up polling loop
  useEffect(() => {
    if (!enabled) return;

    let lastPoll = 0;
    const poll = (timestamp: number) => {
      if (timestamp - lastPoll >= pollRate) {
        pollGamepads();
        lastPoll = timestamp;
      }
      rafRef.current = requestAnimationFrame(poll);
    };

    rafRef.current = requestAnimationFrame(poll);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [enabled, pollRate, pollGamepads]);

  // Connection events
  useEffect(() => {
    const handleConnect = () => pollGamepads();
    const handleDisconnect = () => pollGamepads();

    window.addEventListener('gamepadconnected', handleConnect);
    window.addEventListener('gamepaddisconnected', handleDisconnect);

    return () => {
      window.removeEventListener('gamepadconnected', handleConnect);
      window.removeEventListener('gamepaddisconnected', handleDisconnect);
    };
  }, [pollGamepads]);

  // Update previous buttons after state change
  useEffect(() => {
    if (state) {
      prevButtonsRef.current = [...state.buttons];
    }
  }, [state]);

  // Button state helpers
  const isPressed = useCallback((button: number): boolean => {
    return state?.buttons[button] ?? false;
  }, [state]);

  const wasJustPressed = useCallback((button: number): boolean => {
    const current = state?.buttons[button] ?? false;
    const prev = prevButtonsRef.current[button] ?? false;
    return current && !prev;
  }, [state]);

  const wasJustReleased = useCallback((button: number): boolean => {
    const current = state?.buttons[button] ?? false;
    const prev = prevButtonsRef.current[button] ?? false;
    return !current && prev;
  }, [state]);

  const getAxis = useCallback((axis: number): number => {
    return state?.axes[axis] ?? 0;
  }, [state]);

  // Vibration/haptic feedback
  const vibrate = useCallback((duration: number, weakMagnitude = 0.5, strongMagnitude = 0.5) => {
    const rawGamepads = navigator.getGamepads?.() || [];
    const gp = rawGamepads[gamepadIndex];
    if (gp?.vibrationActuator) {
      gp.vibrationActuator.playEffect('dual-rumble', {
        duration,
        weakMagnitude,
        strongMagnitude,
      }).catch(() => {});
    }
  }, [gamepadIndex]);

  // Compute semantic actions from raw state
  const actions: GamepadActions = state ? {
    select: state.buttons[GAMEPAD_BUTTONS.A] ?? false,
    cancel: state.buttons[GAMEPAD_BUTTONS.B] ?? false,
    menu: state.buttons[GAMEPAD_BUTTONS.START] ?? false,
    navigate: { x: state.axes[GAMEPAD_AXES.LEFT_X] ?? 0, y: state.axes[GAMEPAD_AXES.LEFT_Y] ?? 0 },
    look: { x: state.axes[GAMEPAD_AXES.RIGHT_X] ?? 0, y: state.axes[GAMEPAD_AXES.RIGHT_Y] ?? 0 },
    zoomIn: state.buttons[GAMEPAD_BUTTONS.RT] ?? false,
    zoomOut: state.buttons[GAMEPAD_BUTTONS.LT] ?? false,
    nextItem: state.buttons[GAMEPAD_BUTTONS.RB] ?? false,
    prevItem: state.buttons[GAMEPAD_BUTTONS.LB] ?? false,
    dpad: {
      up: state.buttons[GAMEPAD_BUTTONS.DPAD_UP] ?? false,
      down: state.buttons[GAMEPAD_BUTTONS.DPAD_DOWN] ?? false,
      left: state.buttons[GAMEPAD_BUTTONS.DPAD_LEFT] ?? false,
      right: state.buttons[GAMEPAD_BUTTONS.DPAD_RIGHT] ?? false,
    },
  } : DEFAULT_ACTIONS;

  return {
    state,
    actions,
    gamepads,
    isPressed,
    wasJustPressed,
    wasJustReleased,
    getAxis,
    vibrate,
  };
}

export default useGamepadInput;
