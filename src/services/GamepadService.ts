/**
 * GamepadService - Singleton service for gamepad input handling
 *
 * Polls connected gamepads and emits unified input events through EventBus.
 * Supports multiple controllers for local multiplayer scenarios.
 */

import { eventBus } from '../runtime/EventBus';
import {
  InputEvent,
  MoveInputEvent,
  LookInputEvent,
  ActionInputEvent,
  InputConnectionEvent,
  DEFAULT_GAMEPAD_ACTION_MAPPING,
} from '../types/input';
import { GAMEPAD_BUTTONS, GAMEPAD_AXES } from '../hooks/useGamepadInput';

/** Button name to index mapping */
const BUTTON_NAMES: Record<number, string> = {
  [GAMEPAD_BUTTONS.A]: 'a',
  [GAMEPAD_BUTTONS.B]: 'b',
  [GAMEPAD_BUTTONS.X]: 'x',
  [GAMEPAD_BUTTONS.Y]: 'y',
  [GAMEPAD_BUTTONS.LB]: 'lb',
  [GAMEPAD_BUTTONS.RB]: 'rb',
  [GAMEPAD_BUTTONS.LT]: 'lt',
  [GAMEPAD_BUTTONS.RT]: 'rt',
  [GAMEPAD_BUTTONS.SELECT]: 'select',
  [GAMEPAD_BUTTONS.START]: 'start',
  [GAMEPAD_BUTTONS.L3]: 'l3',
  [GAMEPAD_BUTTONS.R3]: 'r3',
  [GAMEPAD_BUTTONS.DPAD_UP]: 'dpad_up',
  [GAMEPAD_BUTTONS.DPAD_DOWN]: 'dpad_down',
  [GAMEPAD_BUTTONS.DPAD_LEFT]: 'dpad_left',
  [GAMEPAD_BUTTONS.DPAD_RIGHT]: 'dpad_right',
};

export interface GamepadServiceConfig {
  deadzone?: number;
  pollRate?: number;
  maxPlayers?: number;
}

interface GamepadSnapshot {
  buttons: boolean[];
  axes: number[];
  id: string;
  connected: boolean;
}

class GamepadServiceImpl {
  private running = false;
  private rafId: number | null = null;
  private lastPollTime = 0;
  private deadzone = 0.15;
  private pollRate = 16; // ~60fps
  private maxPlayers = 4;
  private actionMapping: Record<string, string> = { ...DEFAULT_GAMEPAD_ACTION_MAPPING };
  private previousStates: Map<number, GamepadSnapshot> = new Map();
  private connectedGamepads: Set<number> = new Set();

  constructor() {
    // Bind event handlers
    this.handleConnect = this.handleConnect.bind(this);
    this.handleDisconnect = this.handleDisconnect.bind(this);
  }

  /** Start polling gamepads */
  start(): void {
    if (this.running) return;

    this.running = true;
    this.previousStates.clear();
    this.connectedGamepads.clear();

    // Listen for connection events
    window.addEventListener('gamepadconnected', this.handleConnect);
    window.addEventListener('gamepaddisconnected', this.handleDisconnect);

    // Check for already-connected gamepads
    this.checkInitialGamepads();

    // Start polling loop
    this.lastPollTime = performance.now();
    this.poll(this.lastPollTime);
  }

  /** Stop polling gamepads */
  stop(): void {
    if (!this.running) return;

    this.running = false;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    window.removeEventListener('gamepadconnected', this.handleConnect);
    window.removeEventListener('gamepaddisconnected', this.handleDisconnect);

    // Emit disconnection events for all connected gamepads
    for (const index of this.connectedGamepads) {
      const prev = this.previousStates.get(index);
      if (prev) {
        this.emitConnectionEvent('input:disconnected', index, prev.id);
      }
    }

    this.previousStates.clear();
    this.connectedGamepads.clear();
  }

  /** Check if service is running */
  isRunning(): boolean {
    return this.running;
  }

  /** Set action mapping (button name → action name) */
  setActionMapping(mapping: Record<string, string>): void {
    this.actionMapping = { ...mapping };
  }

  /** Get current action mapping */
  getActionMapping(): Record<string, string> {
    return { ...this.actionMapping };
  }

  /** Set stick deadzone (0-1) */
  setDeadzone(value: number): void {
    this.deadzone = Math.max(0, Math.min(1, value));
  }

  /** Set poll rate in ms */
  setPollRate(ms: number): void {
    this.pollRate = Math.max(1, ms);
  }

  /** Trigger vibration on a gamepad */
  vibrate(playerId: number, duration: number, weak = 0.5, strong = 0.5): void {
    const gamepads = navigator.getGamepads?.() || [];
    const gp = gamepads[playerId];
    if (gp?.vibrationActuator) {
      gp.vibrationActuator.playEffect('dual-rumble', {
        duration,
        weakMagnitude: weak,
        strongMagnitude: strong,
      }).catch(() => {});
    }
  }

  // --- Private methods ---

  private checkInitialGamepads(): void {
    const gamepads = navigator.getGamepads?.() || [];
    for (let i = 0; i < Math.min(gamepads.length, this.maxPlayers); i++) {
      const gp = gamepads[i];
      if (gp && gp.connected) {
        this.connectedGamepads.add(i);
        this.emitConnectionEvent('input:connected', i, gp.id);
      }
    }
  }

  private handleConnect(event: GamepadEvent): void {
    const index = event.gamepad.index;
    if (index >= this.maxPlayers) return;

    this.connectedGamepads.add(index);
    this.emitConnectionEvent('input:connected', index, event.gamepad.id);
  }

  private handleDisconnect(event: GamepadEvent): void {
    const index = event.gamepad.index;
    this.connectedGamepads.delete(index);
    this.previousStates.delete(index);
    this.emitConnectionEvent('input:disconnected', index, event.gamepad.id);
  }

  private poll = (timestamp: number): void => {
    if (!this.running) return;

    if (timestamp - this.lastPollTime >= this.pollRate) {
      this.processGamepads();
      this.lastPollTime = timestamp;
    }

    this.rafId = requestAnimationFrame(this.poll);
  };

  private processGamepads(): void {
    const gamepads = navigator.getGamepads?.() || [];

    for (let i = 0; i < Math.min(gamepads.length, this.maxPlayers); i++) {
      const gp = gamepads[i];
      if (!gp || !gp.connected) continue;

      const current = this.snapshotGamepad(gp);
      const previous = this.previousStates.get(i);

      // Process stick inputs
      this.processSticks(i, current);

      // Process button changes
      if (previous) {
        this.processButtons(i, current, previous);
      }

      // Store current state for next frame
      this.previousStates.set(i, current);
    }
  }

  private snapshotGamepad(gp: Gamepad): GamepadSnapshot {
    return {
      buttons: gp.buttons.map(b => b.pressed),
      axes: gp.axes.map(a => this.applyDeadzone(a)),
      id: gp.id,
      connected: gp.connected,
    };
  }

  private applyDeadzone(value: number): number {
    if (Math.abs(value) < this.deadzone) return 0;
    const sign = value > 0 ? 1 : -1;
    return sign * ((Math.abs(value) - this.deadzone) / (1 - this.deadzone));
  }

  private processSticks(playerId: number, state: GamepadSnapshot): void {
    const leftX = state.axes[GAMEPAD_AXES.LEFT_X] ?? 0;
    const leftY = state.axes[GAMEPAD_AXES.LEFT_Y] ?? 0;
    const rightX = state.axes[GAMEPAD_AXES.RIGHT_X] ?? 0;
    const rightY = state.axes[GAMEPAD_AXES.RIGHT_Y] ?? 0;

    // Emit move event if left stick has input
    const moveMagnitude = Math.min(1, Math.sqrt(leftX * leftX + leftY * leftY));
    if (moveMagnitude > 0) {
      const moveEvent: MoveInputEvent = {
        type: 'input:move',
        source: 'gamepad',
        direction: { x: leftX, y: leftY },
        magnitude: moveMagnitude,
        playerId,
        timestamp: Date.now(),
      };
      this.emit(moveEvent);
    }

    // Emit look event if right stick has input
    if (rightX !== 0 || rightY !== 0) {
      const lookEvent: LookInputEvent = {
        type: 'input:look',
        source: 'gamepad',
        delta: { x: rightX, y: rightY },
        playerId,
        timestamp: Date.now(),
      };
      this.emit(lookEvent);
    }
  }

  private processButtons(
    playerId: number,
    current: GamepadSnapshot,
    previous: GamepadSnapshot
  ): void {
    for (let i = 0; i < current.buttons.length; i++) {
      const wasPressed = previous.buttons[i] ?? false;
      const isPressed = current.buttons[i] ?? false;

      // Only emit on state change
      if (wasPressed !== isPressed) {
        const buttonName = BUTTON_NAMES[i] || `button${i}`;
        const action = this.actionMapping[buttonName] || buttonName;

        const actionEvent: ActionInputEvent = {
          type: 'input:action',
          source: 'gamepad',
          action,
          button: buttonName,
          pressed: isPressed,
          playerId,
          timestamp: Date.now(),
        };
        this.emit(actionEvent);
      }
    }
  }

  private emitConnectionEvent(
    type: 'input:connected' | 'input:disconnected',
    index: number,
    deviceId: string
  ): void {
    const event: InputConnectionEvent = {
      type,
      source: 'gamepad',
      deviceId,
      deviceName: deviceId,
      playerId: index,
      timestamp: Date.now(),
    };
    this.emit(event);
  }

  private emit(event: InputEvent): void {
    eventBus.emitSimple(event.type, event);
  }
}

// Singleton instance
let instance: GamepadServiceImpl | null = null;

/** Get or create the GamepadService singleton */
export function getGamepadService(): GamepadServiceImpl {
  if (!instance) {
    instance = new GamepadServiceImpl();
  }
  return instance;
}

/** GamepadService interface for external use */
export interface GamepadService {
  start(): void;
  stop(): void;
  isRunning(): boolean;
  setActionMapping(mapping: Record<string, string>): void;
  getActionMapping(): Record<string, string>;
  setDeadzone(value: number): void;
  setPollRate(ms: number): void;
  vibrate(playerId: number, duration: number, weak?: number, strong?: number): void;
}

export default getGamepadService;
