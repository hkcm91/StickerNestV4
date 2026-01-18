/**
 * Haptics Library
 * ===============
 * Advanced haptic feedback patterns for Quest controllers
 *
 * Features:
 * - Pre-defined haptic patterns
 * - Custom pattern builder
 * - Context-aware haptics (grab, hover, collision)
 * - Haptic scheduling and queuing
 * - Intensity scaling
 */

import { EventEmitter } from 'events';

// =============================================================================
// TYPES
// =============================================================================

export type HandednessType = 'left' | 'right' | 'both';

export interface HapticPulse {
  intensity: number; // 0-1
  duration: number; // ms
  delay?: number; // ms before this pulse
}

export interface HapticPattern {
  id: string;
  name: string;
  pulses: HapticPulse[];
  loop?: boolean;
  description?: string;
}

export interface HapticContext {
  category: 'ui' | 'grab' | 'collision' | 'notification' | 'ambient';
  intensity: number; // 0-1 multiplier
}

export interface PlayingHaptic {
  id: string;
  patternId: string;
  handedness: HandednessType;
  startTime: number;
  currentPulseIndex: number;
  loop: boolean;
  context: HapticContext;
  cancelled: boolean;
}

export interface HapticActuatorInterface {
  pulse(intensity: number, duration: number): Promise<void>;
}

// =============================================================================
// PRE-DEFINED PATTERNS
// =============================================================================

export const HapticPatterns: Record<string, HapticPattern> = {
  // UI Interactions
  click: {
    id: 'click',
    name: 'Click',
    pulses: [{ intensity: 0.5, duration: 30 }],
    description: 'Quick click feedback for buttons',
  },

  doubleClick: {
    id: 'doubleClick',
    name: 'Double Click',
    pulses: [
      { intensity: 0.5, duration: 25 },
      { intensity: 0.5, duration: 25, delay: 50 },
    ],
    description: 'Double tap feedback',
  },

  hover: {
    id: 'hover',
    name: 'Hover',
    pulses: [{ intensity: 0.15, duration: 20 }],
    description: 'Subtle hover feedback',
  },

  toggle: {
    id: 'toggle',
    name: 'Toggle',
    pulses: [{ intensity: 0.6, duration: 40 }],
    description: 'Toggle switch feedback',
  },

  // Grab Interactions
  grabStart: {
    id: 'grabStart',
    name: 'Grab Start',
    pulses: [
      { intensity: 0.4, duration: 30 },
      { intensity: 0.7, duration: 50, delay: 10 },
    ],
    description: 'Object pickup feedback',
  },

  grabEnd: {
    id: 'grabEnd',
    name: 'Grab End',
    pulses: [{ intensity: 0.3, duration: 40 }],
    description: 'Object release feedback',
  },

  grabDeny: {
    id: 'grabDeny',
    name: 'Grab Denied',
    pulses: [
      { intensity: 0.2, duration: 20 },
      { intensity: 0.4, duration: 30, delay: 30 },
      { intensity: 0.2, duration: 20, delay: 30 },
    ],
    description: 'Cannot grab feedback',
  },

  // Snap Interactions
  snapApproach: {
    id: 'snapApproach',
    name: 'Snap Approach',
    pulses: [{ intensity: 0.25, duration: 30 }],
    description: 'Approaching snap zone',
  },

  snapAttach: {
    id: 'snapAttach',
    name: 'Snap Attach',
    pulses: [
      { intensity: 0.3, duration: 20 },
      { intensity: 0.8, duration: 60, delay: 10 },
    ],
    description: 'Object snapped into place',
  },

  snapDetach: {
    id: 'snapDetach',
    name: 'Snap Detach',
    pulses: [{ intensity: 0.5, duration: 40 }],
    description: 'Object removed from snap zone',
  },

  // Collision Feedback
  collisionLight: {
    id: 'collisionLight',
    name: 'Light Collision',
    pulses: [{ intensity: 0.2, duration: 25 }],
    description: 'Light impact feedback',
  },

  collisionMedium: {
    id: 'collisionMedium',
    name: 'Medium Collision',
    pulses: [{ intensity: 0.5, duration: 40 }],
    description: 'Medium impact feedback',
  },

  collisionHeavy: {
    id: 'collisionHeavy',
    name: 'Heavy Collision',
    pulses: [
      { intensity: 0.8, duration: 60 },
      { intensity: 0.4, duration: 40, delay: 20 },
    ],
    description: 'Heavy impact feedback',
  },

  // Notifications
  notificationSuccess: {
    id: 'notificationSuccess',
    name: 'Success',
    pulses: [
      { intensity: 0.3, duration: 30 },
      { intensity: 0.5, duration: 50, delay: 50 },
      { intensity: 0.7, duration: 70, delay: 50 },
    ],
    description: 'Success confirmation',
  },

  notificationError: {
    id: 'notificationError',
    name: 'Error',
    pulses: [
      { intensity: 0.6, duration: 100 },
      { intensity: 0.3, duration: 50, delay: 80 },
      { intensity: 0.6, duration: 100, delay: 50 },
    ],
    description: 'Error feedback',
  },

  notificationWarning: {
    id: 'notificationWarning',
    name: 'Warning',
    pulses: [
      { intensity: 0.4, duration: 60 },
      { intensity: 0.4, duration: 60, delay: 100 },
    ],
    description: 'Warning feedback',
  },

  // Ambient/Continuous
  heartbeat: {
    id: 'heartbeat',
    name: 'Heartbeat',
    pulses: [
      { intensity: 0.4, duration: 80 },
      { intensity: 0.6, duration: 100, delay: 100 },
    ],
    loop: true,
    description: 'Heartbeat pattern (looping)',
  },

  pulse: {
    id: 'pulse',
    name: 'Pulse',
    pulses: [
      { intensity: 0.2, duration: 50 },
      { intensity: 0.4, duration: 100, delay: 50 },
      { intensity: 0.2, duration: 50, delay: 100 },
    ],
    loop: true,
    description: 'Gentle pulse pattern (looping)',
  },

  buzz: {
    id: 'buzz',
    name: 'Buzz',
    pulses: [{ intensity: 0.3, duration: 200 }],
    description: 'Continuous buzz',
  },

  // Texture/Surface
  textureRough: {
    id: 'textureRough',
    name: 'Rough Texture',
    pulses: [
      { intensity: 0.2, duration: 10 },
      { intensity: 0.1, duration: 5, delay: 5 },
      { intensity: 0.25, duration: 10, delay: 5 },
      { intensity: 0.15, duration: 8, delay: 5 },
    ],
    loop: true,
    description: 'Simulates rough surface',
  },

  textureSmooth: {
    id: 'textureSmooth',
    name: 'Smooth Texture',
    pulses: [{ intensity: 0.1, duration: 50 }],
    loop: true,
    description: 'Simulates smooth surface',
  },

  // Resistance/Force Feedback
  resistance: {
    id: 'resistance',
    name: 'Resistance',
    pulses: [{ intensity: 0.3, duration: 100 }],
    loop: true,
    description: 'Simulates resistance',
  },

  boundary: {
    id: 'boundary',
    name: 'Boundary',
    pulses: [
      { intensity: 0.5, duration: 30 },
      { intensity: 0.3, duration: 20, delay: 20 },
    ],
    description: 'Hit boundary feedback',
  },
};

// =============================================================================
// HAPTICS LIBRARY
// =============================================================================

export class HapticsLibrary extends EventEmitter {
  private customPatterns: Map<string, HapticPattern> = new Map();
  private playingHaptics: Map<string, PlayingHaptic> = new Map();
  private actuators: Map<HandednessType, HapticActuatorInterface | null> = new Map([
    ['left', null],
    ['right', null],
  ]);

  private globalIntensity: number = 1.0;
  private contextIntensities: Map<string, number> = new Map();
  private enabled: boolean = true;

  private updateInterval: ReturnType<typeof setInterval> | null = null;
  private readonly UPDATE_RATE = 10; // ms

  constructor() {
    super();
    this.startUpdateLoop();
  }

  // ===========================================================================
  // ACTUATOR MANAGEMENT
  // ===========================================================================

  setActuator(handedness: HandednessType, actuator: HapticActuatorInterface | null): void {
    if (handedness === 'both') {
      this.actuators.set('left', actuator);
      this.actuators.set('right', actuator);
    } else {
      this.actuators.set(handedness, actuator);
    }
  }

  // ===========================================================================
  // PATTERN MANAGEMENT
  // ===========================================================================

  registerPattern(pattern: HapticPattern): void {
    this.customPatterns.set(pattern.id, pattern);
  }

  unregisterPattern(id: string): boolean {
    return this.customPatterns.delete(id);
  }

  getPattern(id: string): HapticPattern | undefined {
    return this.customPatterns.get(id) || HapticPatterns[id];
  }

  getAllPatterns(): HapticPattern[] {
    return [
      ...Object.values(HapticPatterns),
      ...Array.from(this.customPatterns.values()),
    ];
  }

  // ===========================================================================
  // PATTERN BUILDER
  // ===========================================================================

  buildPattern(name: string): HapticPatternBuilder {
    return new HapticPatternBuilder(name, this);
  }

  // ===========================================================================
  // PLAYBACK
  // ===========================================================================

  play(
    patternId: string,
    handedness: HandednessType = 'right',
    context?: Partial<HapticContext>
  ): string {
    if (!this.enabled) return '';

    const pattern = this.getPattern(patternId);
    if (!pattern) {
      console.warn(`Haptic pattern not found: ${patternId}`);
      return '';
    }

    const playId = `haptic-${Date.now()}-${Math.random().toString(36).slice(2)}`;

    const playing: PlayingHaptic = {
      id: playId,
      patternId,
      handedness,
      startTime: Date.now(),
      currentPulseIndex: 0,
      loop: pattern.loop ?? false,
      context: {
        category: context?.category ?? 'ui',
        intensity: context?.intensity ?? 1.0,
      },
      cancelled: false,
    };

    this.playingHaptics.set(playId, playing);
    this.emit('play', { playId, patternId, handedness });

    return playId;
  }

  stop(playId: string): void {
    const playing = this.playingHaptics.get(playId);
    if (playing) {
      playing.cancelled = true;
      this.playingHaptics.delete(playId);
      this.emit('stop', { playId });
    }
  }

  stopAll(handedness?: HandednessType): void {
    for (const [playId, playing] of this.playingHaptics) {
      if (!handedness || playing.handedness === handedness || playing.handedness === 'both') {
        playing.cancelled = true;
        this.playingHaptics.delete(playId);
      }
    }
    this.emit('stopAll', { handedness });
  }

  // ===========================================================================
  // QUICK PLAY METHODS
  // ===========================================================================

  click(handedness: HandednessType = 'right'): void {
    this.play('click', handedness, { category: 'ui' });
  }

  hover(handedness: HandednessType = 'right'): void {
    this.play('hover', handedness, { category: 'ui' });
  }

  grab(handedness: HandednessType = 'right'): void {
    this.play('grabStart', handedness, { category: 'grab' });
  }

  release(handedness: HandednessType = 'right'): void {
    this.play('grabEnd', handedness, { category: 'grab' });
  }

  snap(handedness: HandednessType = 'right'): void {
    this.play('snapAttach', handedness, { category: 'grab' });
  }

  collision(handedness: HandednessType = 'right', intensity: number = 0.5): void {
    let patternId: string;
    if (intensity < 0.33) patternId = 'collisionLight';
    else if (intensity < 0.66) patternId = 'collisionMedium';
    else patternId = 'collisionHeavy';

    this.play(patternId, handedness, { category: 'collision', intensity });
  }

  success(handedness: HandednessType = 'both'): void {
    this.play('notificationSuccess', handedness, { category: 'notification' });
  }

  error(handedness: HandednessType = 'both'): void {
    this.play('notificationError', handedness, { category: 'notification' });
  }

  // ===========================================================================
  // INTENSITY CONTROL
  // ===========================================================================

  setGlobalIntensity(intensity: number): void {
    this.globalIntensity = Math.max(0, Math.min(1, intensity));
  }

  setContextIntensity(category: HapticContext['category'], intensity: number): void {
    this.contextIntensities.set(category, Math.max(0, Math.min(1, intensity)));
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stopAll();
    }
  }

  // ===========================================================================
  // UPDATE LOOP
  // ===========================================================================

  private startUpdateLoop(): void {
    this.updateInterval = setInterval(() => {
      this.update();
    }, this.UPDATE_RATE);
  }

  private update(): void {
    const now = Date.now();

    for (const [playId, playing] of this.playingHaptics) {
      if (playing.cancelled) {
        this.playingHaptics.delete(playId);
        continue;
      }

      const pattern = this.getPattern(playing.patternId);
      if (!pattern) continue;

      // Calculate elapsed time since pattern start
      const elapsed = now - playing.startTime;

      // Find current pulse
      let totalTime = 0;
      let foundPulse = false;

      for (let i = 0; i < pattern.pulses.length; i++) {
        const pulse = pattern.pulses[i];
        const pulseStart = totalTime + (pulse.delay || 0);
        const pulseEnd = pulseStart + pulse.duration;

        if (elapsed >= pulseStart && elapsed < pulseEnd) {
          // Trigger this pulse if it's new
          if (playing.currentPulseIndex !== i) {
            playing.currentPulseIndex = i;
            this.triggerPulse(playing, pulse);
          }
          foundPulse = true;
          break;
        }

        totalTime = pulseEnd;
      }

      // Check if pattern is complete
      if (!foundPulse && elapsed >= totalTime) {
        if (playing.loop) {
          // Restart pattern
          playing.startTime = now;
          playing.currentPulseIndex = -1;
        } else {
          // Pattern complete
          this.playingHaptics.delete(playId);
          this.emit('complete', { playId, patternId: playing.patternId });
        }
      }
    }
  }

  private async triggerPulse(playing: PlayingHaptic, pulse: HapticPulse): Promise<void> {
    // Calculate final intensity
    let intensity = pulse.intensity;
    intensity *= this.globalIntensity;
    intensity *= playing.context.intensity;

    const contextMultiplier = this.contextIntensities.get(playing.context.category);
    if (contextMultiplier !== undefined) {
      intensity *= contextMultiplier;
    }

    intensity = Math.max(0, Math.min(1, intensity));

    // Trigger on appropriate hand(s)
    if (playing.handedness === 'both') {
      const left = this.actuators.get('left');
      const right = this.actuators.get('right');
      if (left) left.pulse(intensity, pulse.duration);
      if (right) right.pulse(intensity, pulse.duration);
    } else {
      const actuator = this.actuators.get(playing.handedness);
      if (actuator) {
        await actuator.pulse(intensity, pulse.duration);
      }
    }
  }

  // ===========================================================================
  // CLEANUP
  // ===========================================================================

  dispose(): void {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }

    this.stopAll();
    this.playingHaptics.clear();
    this.customPatterns.clear();
    this.actuators.clear();
    this.removeAllListeners();
  }
}

// =============================================================================
// PATTERN BUILDER
// =============================================================================

export class HapticPatternBuilder {
  private pattern: HapticPattern;
  private library: HapticsLibrary;

  constructor(name: string, library: HapticsLibrary) {
    this.library = library;
    this.pattern = {
      id: name.toLowerCase().replace(/\s+/g, '-'),
      name,
      pulses: [],
    };
  }

  addPulse(intensity: number, duration: number, delay?: number): this {
    this.pattern.pulses.push({ intensity, duration, delay });
    return this;
  }

  click(intensity: number = 0.5): this {
    return this.addPulse(intensity, 30);
  }

  buzz(intensity: number = 0.3, duration: number = 100): this {
    return this.addPulse(intensity, duration);
  }

  pause(duration: number): this {
    // Add a zero-intensity pulse as a pause
    return this.addPulse(0, 1, duration);
  }

  ramp(startIntensity: number, endIntensity: number, duration: number, steps: number = 5): this {
    const stepDuration = duration / steps;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const intensity = startIntensity + (endIntensity - startIntensity) * t;
      this.addPulse(intensity, stepDuration);
    }
    return this;
  }

  setLoop(loop: boolean): this {
    this.pattern.loop = loop;
    return this;
  }

  setDescription(description: string): this {
    this.pattern.description = description;
    return this;
  }

  build(): HapticPattern {
    return this.pattern;
  }

  register(): HapticPattern {
    this.library.registerPattern(this.pattern);
    return this.pattern;
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let hapticsInstance: HapticsLibrary | null = null;

export function getHapticsLibrary(): HapticsLibrary {
  if (!hapticsInstance) {
    hapticsInstance = new HapticsLibrary();
  }
  return hapticsInstance;
}

export function disposeHapticsLibrary(): void {
  if (hapticsInstance) {
    hapticsInstance.dispose();
    hapticsInstance = null;
  }
}
