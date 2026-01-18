/**
 * Quest Runtime Bridge
 * ====================
 * Connects StickerNest to Quest VR headset via WebXR
 *
 * Handles:
 * - WebXR session management
 * - Controller input abstraction
 * - Hand tracking
 * - Haptics
 * - Passthrough mode
 * - Performance monitoring
 */

import { EventEmitter } from 'events';

// =============================================================================
// TYPES
// =============================================================================

export type XRSessionMode = 'immersive-vr' | 'immersive-ar' | 'inline';

export type HandednessType = 'left' | 'right' | 'none';

export interface ControllerState {
  handedness: HandednessType;
  connected: boolean;
  position: [number, number, number];
  rotation: [number, number, number, number]; // quaternion
  buttons: {
    trigger: { pressed: boolean; value: number };
    grip: { pressed: boolean; value: number };
    thumbstick: { pressed: boolean; x: number; y: number };
    a: { pressed: boolean };
    b: { pressed: boolean };
    menu: { pressed: boolean };
  };
  hapticActuator: GamepadHapticActuator | null;
}

export interface HandState {
  handedness: HandednessType;
  connected: boolean;
  joints: Map<XRHandJoint, {
    position: [number, number, number];
    rotation: [number, number, number, number];
    radius: number;
  }>;
  pinchStrength: number;
  gripStrength: number;
}

export interface QuestCapabilities {
  supportsVR: boolean;
  supportsAR: boolean;
  supportsHandTracking: boolean;
  supportsPassthrough: boolean;
  supportsBoundedReference: boolean;
  supportsLocalFloor: boolean;
  deviceName: string;
}

export interface SessionOptions {
  mode: XRSessionMode;
  requiredFeatures?: string[];
  optionalFeatures?: string[];
  enableHandTracking?: boolean;
  enablePassthrough?: boolean;
}

export interface HapticOptions {
  handedness: HandednessType;
  intensity?: number; // 0-1
  duration?: number; // ms
  pattern?: 'click' | 'buzz' | 'pulse';
}

export type QuestEventType =
  | 'session:start'
  | 'session:end'
  | 'session:error'
  | 'controller:connected'
  | 'controller:disconnected'
  | 'controller:update'
  | 'hand:connected'
  | 'hand:disconnected'
  | 'hand:update'
  | 'hand:pinch:start'
  | 'hand:pinch:end'
  | 'hand:grip:start'
  | 'hand:grip:end'
  | 'input:select'
  | 'input:squeeze'
  | 'passthrough:toggle'
  | 'reference:reset';

// =============================================================================
// QUEST RUNTIME BRIDGE
// =============================================================================

export class QuestRuntimeBridge extends EventEmitter {
  private xrSession: XRSession | null = null;
  private xrReferenceSpace: XRReferenceSpace | null = null;
  private controllers: Map<HandednessType, ControllerState> = new Map();
  private hands: Map<HandednessType, HandState> = new Map();
  private capabilities: QuestCapabilities | null = null;
  private isPassthroughEnabled = false;
  private frameCallback: ((time: number, frame: XRFrame) => void) | null = null;
  private animationFrameId: number | null = null;

  // Pinch detection thresholds
  private readonly PINCH_THRESHOLD = 0.7;
  private readonly GRIP_THRESHOLD = 0.5;
  private pinchState: Map<HandednessType, boolean> = new Map([
    ['left', false],
    ['right', false],
  ]);
  private gripState: Map<HandednessType, boolean> = new Map([
    ['left', false],
    ['right', false],
  ]);

  constructor() {
    super();
    this.initControllerStates();
  }

  private initControllerStates(): void {
    const defaultController = (handedness: HandednessType): ControllerState => ({
      handedness,
      connected: false,
      position: [0, 0, 0],
      rotation: [0, 0, 0, 1],
      buttons: {
        trigger: { pressed: false, value: 0 },
        grip: { pressed: false, value: 0 },
        thumbstick: { pressed: false, x: 0, y: 0 },
        a: { pressed: false },
        b: { pressed: false },
        menu: { pressed: false },
      },
      hapticActuator: null,
    });

    this.controllers.set('left', defaultController('left'));
    this.controllers.set('right', defaultController('right'));
  }

  // ===========================================================================
  // CAPABILITY DETECTION
  // ===========================================================================

  async checkCapabilities(): Promise<QuestCapabilities> {
    if (this.capabilities) return this.capabilities;

    const nav = navigator as Navigator & { xr?: XRSystem };

    if (!nav.xr) {
      this.capabilities = {
        supportsVR: false,
        supportsAR: false,
        supportsHandTracking: false,
        supportsPassthrough: false,
        supportsBoundedReference: false,
        supportsLocalFloor: false,
        deviceName: 'No XR Support',
      };
      return this.capabilities;
    }

    const [supportsVR, supportsAR] = await Promise.all([
      nav.xr.isSessionSupported('immersive-vr').catch(() => false),
      nav.xr.isSessionSupported('immersive-ar').catch(() => false),
    ]);

    // Quest-specific feature detection
    const userAgent = navigator.userAgent.toLowerCase();
    const isQuest = userAgent.includes('quest') || userAgent.includes('oculus');

    this.capabilities = {
      supportsVR,
      supportsAR,
      supportsHandTracking: isQuest, // Quest supports hand tracking
      supportsPassthrough: supportsAR, // Passthrough via AR mode
      supportsBoundedReference: true,
      supportsLocalFloor: true,
      deviceName: this.detectDeviceName(userAgent),
    };

    return this.capabilities;
  }

  private detectDeviceName(userAgent: string): string {
    if (userAgent.includes('quest 3')) return 'Meta Quest 3';
    if (userAgent.includes('quest 2')) return 'Meta Quest 2';
    if (userAgent.includes('quest pro')) return 'Meta Quest Pro';
    if (userAgent.includes('quest')) return 'Meta Quest';
    if (userAgent.includes('oculus')) return 'Oculus Device';
    return 'Unknown XR Device';
  }

  // ===========================================================================
  // SESSION MANAGEMENT
  // ===========================================================================

  async startSession(options: SessionOptions): Promise<XRSession> {
    const nav = navigator as Navigator & { xr?: XRSystem };

    if (!nav.xr) {
      throw new Error('WebXR not supported');
    }

    const caps = await this.checkCapabilities();

    if (options.mode === 'immersive-vr' && !caps.supportsVR) {
      throw new Error('Immersive VR not supported on this device');
    }

    if (options.mode === 'immersive-ar' && !caps.supportsAR) {
      throw new Error('Immersive AR not supported on this device');
    }

    // Build feature arrays
    const requiredFeatures = options.requiredFeatures || ['local-floor'];
    const optionalFeatures = options.optionalFeatures || [
      'bounded-floor',
      'hand-tracking',
    ];

    if (options.enableHandTracking && caps.supportsHandTracking) {
      if (!optionalFeatures.includes('hand-tracking')) {
        optionalFeatures.push('hand-tracking');
      }
    }

    // Request session
    try {
      this.xrSession = await nav.xr.requestSession(options.mode, {
        requiredFeatures,
        optionalFeatures,
      });

      // Get reference space
      this.xrReferenceSpace = await this.xrSession.requestReferenceSpace(
        'local-floor'
      );

      // Set up event listeners
      this.setupSessionListeners();

      // Start frame loop
      this.startFrameLoop();

      this.emit('session:start', {
        mode: options.mode,
        capabilities: caps,
      });

      return this.xrSession;
    } catch (error) {
      this.emit('session:error', { error });
      throw error;
    }
  }

  async endSession(): Promise<void> {
    if (this.xrSession) {
      await this.xrSession.end();
      this.xrSession = null;
      this.xrReferenceSpace = null;
      this.emit('session:end');
    }
  }

  private setupSessionListeners(): void {
    if (!this.xrSession) return;

    this.xrSession.addEventListener('end', () => {
      this.xrSession = null;
      this.xrReferenceSpace = null;
      this.controllers.forEach((c) => (c.connected = false));
      this.hands.forEach((h) => (h.connected = false));
      this.emit('session:end');
    });

    this.xrSession.addEventListener('inputsourceschange', (event) => {
      const xrEvent = event as XRInputSourceChangeEvent;

      // Handle added sources
      for (const source of xrEvent.added) {
        if (source.hand) {
          this.emit('hand:connected', { handedness: source.handedness });
        } else {
          this.emit('controller:connected', { handedness: source.handedness });
        }
      }

      // Handle removed sources
      for (const source of xrEvent.removed) {
        if (source.hand) {
          this.emit('hand:disconnected', { handedness: source.handedness });
        } else {
          this.emit('controller:disconnected', { handedness: source.handedness });
        }
      }
    });

    this.xrSession.addEventListener('select', (event) => {
      const xrEvent = event as XRInputSourceEvent;
      this.emit('input:select', {
        handedness: xrEvent.inputSource.handedness,
      });
    });

    this.xrSession.addEventListener('squeeze', (event) => {
      const xrEvent = event as XRInputSourceEvent;
      this.emit('input:squeeze', {
        handedness: xrEvent.inputSource.handedness,
      });
    });
  }

  // ===========================================================================
  // FRAME LOOP
  // ===========================================================================

  private startFrameLoop(): void {
    if (!this.xrSession) return;

    const onFrame = (time: number, frame: XRFrame) => {
      if (!this.xrSession || !this.xrReferenceSpace) return;

      // Update input sources
      for (const source of this.xrSession.inputSources) {
        if (source.hand) {
          this.updateHandState(frame, source);
        } else {
          this.updateControllerState(frame, source);
        }
      }

      // Call user callback if set
      if (this.frameCallback) {
        this.frameCallback(time, frame);
      }

      // Continue loop
      this.animationFrameId = this.xrSession.requestAnimationFrame(onFrame);
    };

    this.animationFrameId = this.xrSession.requestAnimationFrame(onFrame);
  }

  setFrameCallback(callback: (time: number, frame: XRFrame) => void): void {
    this.frameCallback = callback;
  }

  private updateControllerState(frame: XRFrame, source: XRInputSource): void {
    if (!this.xrReferenceSpace || !source.gripSpace) return;

    const handedness = source.handedness as HandednessType;
    if (handedness === 'none') return;

    const pose = frame.getPose(source.gripSpace, this.xrReferenceSpace);
    if (!pose) return;

    const controller = this.controllers.get(handedness);
    if (!controller) return;

    controller.connected = true;
    controller.position = [
      pose.transform.position.x,
      pose.transform.position.y,
      pose.transform.position.z,
    ];
    controller.rotation = [
      pose.transform.orientation.x,
      pose.transform.orientation.y,
      pose.transform.orientation.z,
      pose.transform.orientation.w,
    ];

    // Update buttons from gamepad
    if (source.gamepad) {
      const gamepad = source.gamepad;

      // Quest controller mapping
      controller.buttons.trigger = {
        pressed: gamepad.buttons[0]?.pressed || false,
        value: gamepad.buttons[0]?.value || 0,
      };
      controller.buttons.grip = {
        pressed: gamepad.buttons[1]?.pressed || false,
        value: gamepad.buttons[1]?.value || 0,
      };
      controller.buttons.thumbstick = {
        pressed: gamepad.buttons[3]?.pressed || false,
        x: gamepad.axes[2] || 0,
        y: gamepad.axes[3] || 0,
      };
      controller.buttons.a = {
        pressed: gamepad.buttons[4]?.pressed || false,
      };
      controller.buttons.b = {
        pressed: gamepad.buttons[5]?.pressed || false,
      };

      // Haptic actuator
      controller.hapticActuator = gamepad.hapticActuators?.[0] || null;
    }

    this.emit('controller:update', { handedness, controller });
  }

  private updateHandState(frame: XRFrame, source: XRInputSource): void {
    if (!this.xrReferenceSpace || !source.hand) return;

    const handedness = source.handedness as HandednessType;
    if (handedness === 'none') return;

    let hand = this.hands.get(handedness);
    if (!hand) {
      hand = {
        handedness,
        connected: true,
        joints: new Map(),
        pinchStrength: 0,
        gripStrength: 0,
      };
      this.hands.set(handedness, hand);
    }

    hand.connected = true;

    // Update joint positions
    for (const jointName of source.hand.keys()) {
      const jointSpace = source.hand.get(jointName);
      if (!jointSpace) continue;

      const jointPose = frame.getJointPose?.(jointSpace, this.xrReferenceSpace);
      if (jointPose) {
        hand.joints.set(jointName, {
          position: [
            jointPose.transform.position.x,
            jointPose.transform.position.y,
            jointPose.transform.position.z,
          ],
          rotation: [
            jointPose.transform.orientation.x,
            jointPose.transform.orientation.y,
            jointPose.transform.orientation.z,
            jointPose.transform.orientation.w,
          ],
          radius: jointPose.radius || 0.01,
        });
      }
    }

    // Calculate pinch strength (thumb tip to index tip distance)
    const thumbTip = hand.joints.get('thumb-tip');
    const indexTip = hand.joints.get('index-finger-tip');
    if (thumbTip && indexTip) {
      const distance = Math.sqrt(
        (thumbTip.position[0] - indexTip.position[0]) ** 2 +
          (thumbTip.position[1] - indexTip.position[1]) ** 2 +
          (thumbTip.position[2] - indexTip.position[2]) ** 2
      );
      // Normalize: 0.02m = full pinch, 0.08m = no pinch
      hand.pinchStrength = Math.max(0, Math.min(1, (0.08 - distance) / 0.06));

      // Emit pinch events
      const wasPinching = this.pinchState.get(handedness);
      const isPinching = hand.pinchStrength > this.PINCH_THRESHOLD;

      if (isPinching && !wasPinching) {
        this.pinchState.set(handedness, true);
        this.emit('hand:pinch:start', { handedness, strength: hand.pinchStrength });
      } else if (!isPinching && wasPinching) {
        this.pinchState.set(handedness, false);
        this.emit('hand:pinch:end', { handedness });
      }
    }

    // Calculate grip strength (finger curl)
    const palmPos = hand.joints.get('wrist');
    const middleTip = hand.joints.get('middle-finger-tip');
    if (palmPos && middleTip) {
      const distance = Math.sqrt(
        (palmPos.position[0] - middleTip.position[0]) ** 2 +
          (palmPos.position[1] - middleTip.position[1]) ** 2 +
          (palmPos.position[2] - middleTip.position[2]) ** 2
      );
      // Normalize based on typical hand size
      hand.gripStrength = Math.max(0, Math.min(1, (0.12 - distance) / 0.08));

      // Emit grip events
      const wasGripping = this.gripState.get(handedness);
      const isGripping = hand.gripStrength > this.GRIP_THRESHOLD;

      if (isGripping && !wasGripping) {
        this.gripState.set(handedness, true);
        this.emit('hand:grip:start', { handedness, strength: hand.gripStrength });
      } else if (!isGripping && wasGripping) {
        this.gripState.set(handedness, false);
        this.emit('hand:grip:end', { handedness });
      }
    }

    this.emit('hand:update', { handedness, hand });
  }

  // ===========================================================================
  // INPUT ACCESSORS
  // ===========================================================================

  getController(handedness: HandednessType): ControllerState | undefined {
    return this.controllers.get(handedness);
  }

  getHand(handedness: HandednessType): HandState | undefined {
    return this.hands.get(handedness);
  }

  get session(): XRSession | null {
    return this.xrSession;
  }

  get referenceSpace(): XRReferenceSpace | null {
    return this.xrReferenceSpace;
  }

  get isSessionActive(): boolean {
    return this.xrSession !== null;
  }

  // ===========================================================================
  // HAPTICS
  // ===========================================================================

  async triggerHaptic(options: HapticOptions): Promise<void> {
    const controller = this.controllers.get(options.handedness);
    if (!controller?.hapticActuator) return;

    const intensity = options.intensity ?? 0.5;
    const duration = options.duration ?? 100;

    let pulsePattern: number[];
    switch (options.pattern) {
      case 'click':
        pulsePattern = [intensity];
        break;
      case 'buzz':
        pulsePattern = [intensity, intensity * 0.5, intensity];
        break;
      case 'pulse':
        pulsePattern = [intensity, 0, intensity * 0.7, 0, intensity * 0.4];
        break;
      default:
        pulsePattern = [intensity];
    }

    try {
      await controller.hapticActuator.pulse(pulsePattern[0], duration);
    } catch (e) {
      console.warn('Haptic feedback failed:', e);
    }
  }

  // ===========================================================================
  // PASSTHROUGH
  // ===========================================================================

  async togglePassthrough(enabled: boolean): Promise<void> {
    if (!this.xrSession) {
      throw new Error('No active XR session');
    }

    // Note: Passthrough requires AR session mode
    // This is a placeholder for the actual implementation
    // which depends on the WebXR AR module support
    this.isPassthroughEnabled = enabled;
    this.emit('passthrough:toggle', { enabled });
  }

  get passthroughEnabled(): boolean {
    return this.isPassthroughEnabled;
  }

  // ===========================================================================
  // REFERENCE SPACE
  // ===========================================================================

  async resetReferenceSpace(): Promise<void> {
    if (!this.xrSession) return;

    try {
      this.xrReferenceSpace = await this.xrSession.requestReferenceSpace(
        'local-floor'
      );
      this.emit('reference:reset');
    } catch (error) {
      console.error('Failed to reset reference space:', error);
    }
  }

  // ===========================================================================
  // CLEANUP
  // ===========================================================================

  dispose(): void {
    if (this.animationFrameId !== null && this.xrSession) {
      this.xrSession.cancelAnimationFrame(this.animationFrameId);
    }

    this.endSession();
    this.removeAllListeners();
    this.frameCallback = null;
  }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

let bridgeInstance: QuestRuntimeBridge | null = null;

export function getQuestRuntime(): QuestRuntimeBridge {
  if (!bridgeInstance) {
    bridgeInstance = new QuestRuntimeBridge();
  }
  return bridgeInstance;
}

export function disposeQuestRuntime(): void {
  if (bridgeInstance) {
    bridgeInstance.dispose();
    bridgeInstance = null;
  }
}
