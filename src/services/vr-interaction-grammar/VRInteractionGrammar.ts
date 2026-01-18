/**
 * VR Interaction Grammar
 * ======================
 * Standardizes VR interactions across StickerNest
 *
 * Supported Interactions:
 * - Grab: Pick up and move objects
 * - Snap: Attach objects to snap points
 * - Resize: Scale objects with two hands
 * - Poke: Touch/press buttons and surfaces
 * - Hover: Highlight on proximity
 * - Gaze: Look-based selection
 * - Proximity: Distance-based triggers
 * - Throw: Release with velocity
 * - Rotate: Twist objects
 * - Gesture: Custom hand poses
 */

import { EventEmitter } from 'events';

// =============================================================================
// TYPES
// =============================================================================

export type InteractionType =
  | 'grab'
  | 'snap'
  | 'resize'
  | 'poke'
  | 'hover'
  | 'gaze'
  | 'proximity'
  | 'throw'
  | 'rotate'
  | 'gesture';

export type HandednessType = 'left' | 'right' | 'both';

export type GestureType =
  | 'point'
  | 'fist'
  | 'open'
  | 'thumbs_up'
  | 'thumbs_down'
  | 'peace'
  | 'pinch'
  | 'grip';

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Quaternion {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface InteractableConfig {
  id: string;
  interactions: InteractionType[];

  // Grab settings
  grabbable?: boolean;
  grabPoints?: Vector3[];
  twoHandedGrab?: boolean;
  grabDistance?: number;

  // Snap settings
  snappable?: boolean;
  snapTags?: string[];
  snapRadius?: number;

  // Resize settings
  resizable?: boolean;
  minScale?: Vector3;
  maxScale?: Vector3;
  uniformScale?: boolean;

  // Poke settings
  pokeable?: boolean;
  pokeDepth?: number;
  pokeAxis?: 'x' | 'y' | 'z';

  // Physics
  usePhysics?: boolean;
  mass?: number;
  throwable?: boolean;

  // Hover/Gaze
  hoverDistance?: number;
  gazeTime?: number;

  // Proximity
  proximityRadius?: number;
  proximityLayers?: string[];
}

export interface GrabState {
  objectId: string;
  handedness: HandednessType;
  grabPoint: Vector3;
  initialPosition: Vector3;
  initialRotation: Quaternion;
  isTwoHanded: boolean;
  startTime: number;
}

export interface SnapZone {
  id: string;
  position: Vector3;
  rotation: Quaternion;
  radius: number;
  acceptTags: string[];
  occupied: boolean;
  occupantId: string | null;
}

export interface ResizeState {
  objectId: string;
  initialScale: Vector3;
  leftHandStart: Vector3;
  rightHandStart: Vector3;
  initialDistance: number;
}

export interface PokeState {
  objectId: string;
  handedness: HandednessType;
  startPosition: Vector3;
  currentDepth: number;
  maxDepth: number;
  activated: boolean;
}

export interface ProximityEvent {
  objectId: string;
  distance: number;
  handedness: HandednessType;
  entered: boolean;
}

export interface ThrowData {
  objectId: string;
  velocity: Vector3;
  angularVelocity: Vector3;
  releasePosition: Vector3;
}

export type InteractionEvent =
  | { type: 'grab:start'; data: GrabState }
  | { type: 'grab:move'; data: { objectId: string; position: Vector3; rotation: Quaternion } }
  | { type: 'grab:end'; data: { objectId: string; thrown: boolean; throwData?: ThrowData } }
  | { type: 'snap:enter'; data: { objectId: string; zoneId: string } }
  | { type: 'snap:attach'; data: { objectId: string; zoneId: string } }
  | { type: 'snap:detach'; data: { objectId: string; zoneId: string } }
  | { type: 'resize:start'; data: ResizeState }
  | { type: 'resize:update'; data: { objectId: string; scale: Vector3 } }
  | { type: 'resize:end'; data: { objectId: string; finalScale: Vector3 } }
  | { type: 'poke:start'; data: PokeState }
  | { type: 'poke:press'; data: { objectId: string; depth: number } }
  | { type: 'poke:activate'; data: { objectId: string } }
  | { type: 'poke:release'; data: { objectId: string } }
  | { type: 'hover:enter'; data: { objectId: string; handedness: HandednessType } }
  | { type: 'hover:exit'; data: { objectId: string; handedness: HandednessType } }
  | { type: 'gaze:enter'; data: { objectId: string } }
  | { type: 'gaze:dwell'; data: { objectId: string; progress: number } }
  | { type: 'gaze:activate'; data: { objectId: string } }
  | { type: 'gaze:exit'; data: { objectId: string } }
  | { type: 'proximity:enter'; data: ProximityEvent }
  | { type: 'proximity:exit'; data: ProximityEvent }
  | { type: 'gesture:detected'; data: { gesture: GestureType; handedness: HandednessType; confidence: number } };

// =============================================================================
// INTERACTABLE CLASS
// =============================================================================

export class Interactable {
  readonly id: string;
  readonly config: InteractableConfig;

  private _position: Vector3 = { x: 0, y: 0, z: 0 };
  private _rotation: Quaternion = { x: 0, y: 0, z: 0, w: 1 };
  private _scale: Vector3 = { x: 1, y: 1, z: 1 };
  private _isGrabbed: boolean = false;
  private _isHovered: boolean = false;
  private _grabbedBy: HandednessType | null = null;

  constructor(config: InteractableConfig) {
    this.id = config.id;
    this.config = {
      grabDistance: 0.3,
      snapRadius: 0.1,
      minScale: { x: 0.1, y: 0.1, z: 0.1 },
      maxScale: { x: 10, y: 10, z: 10 },
      uniformScale: true,
      pokeDepth: 0.02,
      pokeAxis: 'z',
      hoverDistance: 0.5,
      gazeTime: 1.5,
      proximityRadius: 1.0,
      ...config,
    };
  }

  get position(): Vector3 { return { ...this._position }; }
  get rotation(): Quaternion { return { ...this._rotation }; }
  get scale(): Vector3 { return { ...this._scale }; }
  get isGrabbed(): boolean { return this._isGrabbed; }
  get isHovered(): boolean { return this._isHovered; }
  get grabbedBy(): HandednessType | null { return this._grabbedBy; }

  setPosition(pos: Vector3): void { this._position = { ...pos }; }
  setRotation(rot: Quaternion): void { this._rotation = { ...rot }; }
  setScale(scale: Vector3): void { this._scale = { ...scale }; }

  setGrabbed(grabbed: boolean, hand?: HandednessType): void {
    this._isGrabbed = grabbed;
    this._grabbedBy = grabbed ? (hand || null) : null;
  }

  setHovered(hovered: boolean): void {
    this._isHovered = hovered;
  }

  supportsInteraction(type: InteractionType): boolean {
    return this.config.interactions.includes(type);
  }
}

// =============================================================================
// VR INTERACTION GRAMMAR SERVICE
// =============================================================================

export class VRInteractionGrammar extends EventEmitter {
  private interactables: Map<string, Interactable> = new Map();
  private snapZones: Map<string, SnapZone> = new Map();

  // Active states
  private activeGrabs: Map<HandednessType, GrabState> = new Map();
  private activeResize: ResizeState | null = null;
  private activePokes: Map<string, PokeState> = new Map();
  private hoveredObjects: Map<HandednessType, string> = new Map();
  private gazeTarget: { objectId: string; startTime: number } | null = null;

  // Velocity tracking for throws
  private velocityBuffer: Map<string, Vector3[]> = new Map();
  private readonly VELOCITY_BUFFER_SIZE = 5;

  constructor() {
    super();
  }

  // ===========================================================================
  // INTERACTABLE MANAGEMENT
  // ===========================================================================

  registerInteractable(config: InteractableConfig): Interactable {
    const interactable = new Interactable(config);
    this.interactables.set(config.id, interactable);
    return interactable;
  }

  unregisterInteractable(id: string): boolean {
    return this.interactables.delete(id);
  }

  getInteractable(id: string): Interactable | undefined {
    return this.interactables.get(id);
  }

  // ===========================================================================
  // SNAP ZONES
  // ===========================================================================

  registerSnapZone(zone: SnapZone): void {
    this.snapZones.set(zone.id, zone);
  }

  unregisterSnapZone(id: string): boolean {
    return this.snapZones.delete(id);
  }

  findNearestSnapZone(
    position: Vector3,
    tags: string[]
  ): { zone: SnapZone; distance: number } | null {
    let nearest: SnapZone | null = null;
    let nearestDistance = Infinity;

    for (const zone of this.snapZones.values()) {
      if (zone.occupied) continue;

      // Check tag compatibility
      const hasMatchingTag = tags.some(tag => zone.acceptTags.includes(tag));
      if (!hasMatchingTag && zone.acceptTags.length > 0) continue;

      const distance = this.distance3D(position, zone.position);
      if (distance < zone.radius && distance < nearestDistance) {
        nearest = zone;
        nearestDistance = distance;
      }
    }

    return nearest ? { zone: nearest, distance: nearestDistance } : null;
  }

  // ===========================================================================
  // GRAB INTERACTION
  // ===========================================================================

  tryGrab(
    handPosition: Vector3,
    handRotation: Quaternion,
    handedness: HandednessType
  ): boolean {
    // Already grabbing?
    if (this.activeGrabs.has(handedness)) return false;

    // Find nearest grabbable object
    let nearest: Interactable | null = null;
    let nearestDistance = Infinity;

    for (const obj of this.interactables.values()) {
      if (!obj.supportsInteraction('grab') || obj.isGrabbed) continue;

      const distance = this.distance3D(handPosition, obj.position);
      const grabDist = obj.config.grabDistance || 0.3;

      if (distance < grabDist && distance < nearestDistance) {
        nearest = obj;
        nearestDistance = distance;
      }
    }

    if (!nearest) return false;

    // Check for two-handed grab
    const isTwoHanded = nearest.config.twoHandedGrab &&
      this.activeGrabs.size === 1 &&
      this.activeGrabs.values().next().value?.objectId === nearest.id;

    const grabState: GrabState = {
      objectId: nearest.id,
      handedness,
      grabPoint: { ...handPosition },
      initialPosition: nearest.position,
      initialRotation: nearest.rotation,
      isTwoHanded,
      startTime: Date.now(),
    };

    this.activeGrabs.set(handedness, grabState);
    nearest.setGrabbed(true, isTwoHanded ? 'both' : handedness);
    this.velocityBuffer.set(nearest.id, []);

    this.emitEvent({ type: 'grab:start', data: grabState });
    return true;
  }

  updateGrab(
    handPosition: Vector3,
    handRotation: Quaternion,
    handedness: HandednessType
  ): void {
    const grabState = this.activeGrabs.get(handedness);
    if (!grabState) return;

    const obj = this.interactables.get(grabState.objectId);
    if (!obj) return;

    // Calculate new position based on hand movement
    const deltaX = handPosition.x - grabState.grabPoint.x;
    const deltaY = handPosition.y - grabState.grabPoint.y;
    const deltaZ = handPosition.z - grabState.grabPoint.z;

    const newPosition: Vector3 = {
      x: grabState.initialPosition.x + deltaX,
      y: grabState.initialPosition.y + deltaY,
      z: grabState.initialPosition.z + deltaZ,
    };

    // Track velocity for throwing
    const buffer = this.velocityBuffer.get(grabState.objectId) || [];
    const lastPos = buffer.length > 0 ? buffer[buffer.length - 1] : obj.position;
    const velocity: Vector3 = {
      x: newPosition.x - lastPos.x,
      y: newPosition.y - lastPos.y,
      z: newPosition.z - lastPos.z,
    };
    buffer.push(velocity);
    if (buffer.length > this.VELOCITY_BUFFER_SIZE) buffer.shift();
    this.velocityBuffer.set(grabState.objectId, buffer);

    obj.setPosition(newPosition);
    obj.setRotation(handRotation);

    this.emitEvent({
      type: 'grab:move',
      data: { objectId: grabState.objectId, position: newPosition, rotation: handRotation },
    });
  }

  releaseGrab(handedness: HandednessType): ThrowData | null {
    const grabState = this.activeGrabs.get(handedness);
    if (!grabState) return null;

    const obj = this.interactables.get(grabState.objectId);
    if (!obj) return null;

    this.activeGrabs.delete(handedness);

    // Check if still held by other hand (two-handed)
    const stillHeld = Array.from(this.activeGrabs.values())
      .some(g => g.objectId === grabState.objectId);

    if (!stillHeld) {
      obj.setGrabbed(false);

      // Calculate throw velocity
      const buffer = this.velocityBuffer.get(grabState.objectId) || [];
      let throwData: ThrowData | null = null;

      if (buffer.length > 0 && obj.config.throwable) {
        const avgVelocity: Vector3 = {
          x: buffer.reduce((sum, v) => sum + v.x, 0) / buffer.length * 60,
          y: buffer.reduce((sum, v) => sum + v.y, 0) / buffer.length * 60,
          z: buffer.reduce((sum, v) => sum + v.z, 0) / buffer.length * 60,
        };

        const speed = Math.sqrt(avgVelocity.x ** 2 + avgVelocity.y ** 2 + avgVelocity.z ** 2);
        const isThrow = speed > 1.0; // threshold for throw detection

        if (isThrow) {
          throwData = {
            objectId: grabState.objectId,
            velocity: avgVelocity,
            angularVelocity: { x: 0, y: 0, z: 0 },
            releasePosition: obj.position,
          };
        }
      }

      this.velocityBuffer.delete(grabState.objectId);

      // Check for snap
      if (obj.config.snappable) {
        const snapResult = this.findNearestSnapZone(
          obj.position,
          obj.config.snapTags || []
        );
        if (snapResult) {
          this.snapToZone(obj, snapResult.zone);
          throwData = null; // Don't throw if snapping
        }
      }

      this.emitEvent({
        type: 'grab:end',
        data: { objectId: grabState.objectId, thrown: !!throwData, throwData },
      });

      return throwData;
    }

    return null;
  }

  // ===========================================================================
  // SNAP INTERACTION
  // ===========================================================================

  private snapToZone(obj: Interactable, zone: SnapZone): void {
    zone.occupied = true;
    zone.occupantId = obj.id;
    obj.setPosition(zone.position);
    obj.setRotation(zone.rotation);

    this.emitEvent({ type: 'snap:attach', data: { objectId: obj.id, zoneId: zone.id } });
  }

  detachFromZone(objectId: string): boolean {
    for (const zone of this.snapZones.values()) {
      if (zone.occupantId === objectId) {
        zone.occupied = false;
        zone.occupantId = null;
        this.emitEvent({ type: 'snap:detach', data: { objectId, zoneId: zone.id } });
        return true;
      }
    }
    return false;
  }

  // ===========================================================================
  // RESIZE INTERACTION (Two-handed)
  // ===========================================================================

  tryStartResize(
    leftHandPos: Vector3,
    rightHandPos: Vector3,
    objectId: string
  ): boolean {
    const obj = this.interactables.get(objectId);
    if (!obj || !obj.supportsInteraction('resize')) return false;
    if (this.activeResize) return false;

    const initialDistance = this.distance3D(leftHandPos, rightHandPos);

    this.activeResize = {
      objectId,
      initialScale: obj.scale,
      leftHandStart: { ...leftHandPos },
      rightHandStart: { ...rightHandPos },
      initialDistance,
    };

    this.emitEvent({ type: 'resize:start', data: this.activeResize });
    return true;
  }

  updateResize(leftHandPos: Vector3, rightHandPos: Vector3): void {
    if (!this.activeResize) return;

    const obj = this.interactables.get(this.activeResize.objectId);
    if (!obj) return;

    const currentDistance = this.distance3D(leftHandPos, rightHandPos);
    const scaleFactor = currentDistance / this.activeResize.initialDistance;

    let newScale: Vector3;
    if (obj.config.uniformScale) {
      newScale = {
        x: this.activeResize.initialScale.x * scaleFactor,
        y: this.activeResize.initialScale.y * scaleFactor,
        z: this.activeResize.initialScale.z * scaleFactor,
      };
    } else {
      newScale = {
        x: this.activeResize.initialScale.x * scaleFactor,
        y: this.activeResize.initialScale.y * scaleFactor,
        z: this.activeResize.initialScale.z * scaleFactor,
      };
    }

    // Clamp to min/max
    const min = obj.config.minScale!;
    const max = obj.config.maxScale!;
    newScale.x = Math.max(min.x, Math.min(max.x, newScale.x));
    newScale.y = Math.max(min.y, Math.min(max.y, newScale.y));
    newScale.z = Math.max(min.z, Math.min(max.z, newScale.z));

    obj.setScale(newScale);

    this.emitEvent({ type: 'resize:update', data: { objectId: obj.id, scale: newScale } });
  }

  endResize(): void {
    if (!this.activeResize) return;

    const obj = this.interactables.get(this.activeResize.objectId);
    if (obj) {
      this.emitEvent({
        type: 'resize:end',
        data: { objectId: obj.id, finalScale: obj.scale },
      });
    }

    this.activeResize = null;
  }

  // ===========================================================================
  // POKE INTERACTION
  // ===========================================================================

  tryPoke(
    fingerPosition: Vector3,
    handedness: HandednessType,
    objectId: string
  ): boolean {
    const obj = this.interactables.get(objectId);
    if (!obj || !obj.supportsInteraction('poke')) return false;

    const pokeState: PokeState = {
      objectId,
      handedness,
      startPosition: { ...fingerPosition },
      currentDepth: 0,
      maxDepth: obj.config.pokeDepth || 0.02,
      activated: false,
    };

    this.activePokes.set(objectId, pokeState);
    this.emitEvent({ type: 'poke:start', data: pokeState });
    return true;
  }

  updatePoke(fingerPosition: Vector3, objectId: string): void {
    const pokeState = this.activePokes.get(objectId);
    if (!pokeState) return;

    const obj = this.interactables.get(objectId);
    if (!obj) return;

    // Calculate depth along poke axis
    const axis = obj.config.pokeAxis || 'z';
    const startVal = pokeState.startPosition[axis];
    const currentVal = fingerPosition[axis];
    const depth = Math.abs(currentVal - startVal);

    pokeState.currentDepth = depth;

    this.emitEvent({ type: 'poke:press', data: { objectId, depth } });

    // Check for activation
    if (depth >= pokeState.maxDepth && !pokeState.activated) {
      pokeState.activated = true;
      this.emitEvent({ type: 'poke:activate', data: { objectId } });
    }
  }

  endPoke(objectId: string): void {
    const pokeState = this.activePokes.get(objectId);
    if (!pokeState) return;

    this.activePokes.delete(objectId);
    this.emitEvent({ type: 'poke:release', data: { objectId } });
  }

  // ===========================================================================
  // HOVER INTERACTION
  // ===========================================================================

  updateHover(handPosition: Vector3, handedness: HandednessType): void {
    const currentHovered = this.hoveredObjects.get(handedness);

    let newHovered: string | null = null;
    let nearestDistance = Infinity;

    for (const obj of this.interactables.values()) {
      if (!obj.supportsInteraction('hover')) continue;

      const distance = this.distance3D(handPosition, obj.position);
      const hoverDist = obj.config.hoverDistance || 0.5;

      if (distance < hoverDist && distance < nearestDistance) {
        newHovered = obj.id;
        nearestDistance = distance;
      }
    }

    // Exit previous hover
    if (currentHovered && currentHovered !== newHovered) {
      const prevObj = this.interactables.get(currentHovered);
      if (prevObj) {
        prevObj.setHovered(false);
        this.emitEvent({ type: 'hover:exit', data: { objectId: currentHovered, handedness } });
      }
    }

    // Enter new hover
    if (newHovered && newHovered !== currentHovered) {
      const newObj = this.interactables.get(newHovered);
      if (newObj) {
        newObj.setHovered(true);
        this.emitEvent({ type: 'hover:enter', data: { objectId: newHovered, handedness } });
      }
    }

    if (newHovered) {
      this.hoveredObjects.set(handedness, newHovered);
    } else {
      this.hoveredObjects.delete(handedness);
    }
  }

  // ===========================================================================
  // GAZE INTERACTION
  // ===========================================================================

  updateGaze(gazeOrigin: Vector3, gazeDirection: Vector3): void {
    // Simple raycast for gaze
    let hitObject: string | null = null;
    let nearestT = Infinity;

    for (const obj of this.interactables.values()) {
      if (!obj.supportsInteraction('gaze')) continue;

      // Simple sphere intersection test
      const t = this.raySphereIntersect(
        gazeOrigin,
        gazeDirection,
        obj.position,
        obj.config.hoverDistance || 0.5
      );

      if (t !== null && t < nearestT) {
        hitObject = obj.id;
        nearestT = t;
      }
    }

    // Handle gaze state changes
    if (hitObject !== this.gazeTarget?.objectId) {
      // Exit previous
      if (this.gazeTarget) {
        this.emitEvent({ type: 'gaze:exit', data: { objectId: this.gazeTarget.objectId } });
      }

      // Enter new
      if (hitObject) {
        this.gazeTarget = { objectId: hitObject, startTime: Date.now() };
        this.emitEvent({ type: 'gaze:enter', data: { objectId: hitObject } });
      } else {
        this.gazeTarget = null;
      }
    } else if (this.gazeTarget) {
      // Update dwell progress
      const obj = this.interactables.get(this.gazeTarget.objectId);
      if (obj) {
        const elapsed = (Date.now() - this.gazeTarget.startTime) / 1000;
        const gazeTime = obj.config.gazeTime || 1.5;
        const progress = Math.min(1, elapsed / gazeTime);

        this.emitEvent({
          type: 'gaze:dwell',
          data: { objectId: this.gazeTarget.objectId, progress },
        });

        if (progress >= 1) {
          this.emitEvent({ type: 'gaze:activate', data: { objectId: this.gazeTarget.objectId } });
          this.gazeTarget.startTime = Date.now(); // Reset for next activation
        }
      }
    }
  }

  // ===========================================================================
  // PROXIMITY INTERACTION
  // ===========================================================================

  updateProximity(handPosition: Vector3, handedness: HandednessType): void {
    for (const obj of this.interactables.values()) {
      if (!obj.supportsInteraction('proximity')) continue;

      const distance = this.distance3D(handPosition, obj.position);
      const radius = obj.config.proximityRadius || 1.0;

      // This is simplified - real implementation would track enter/exit state
      if (distance < radius) {
        this.emitEvent({
          type: 'proximity:enter',
          data: { objectId: obj.id, distance, handedness, entered: true },
        });
      }
    }
  }

  // ===========================================================================
  // GESTURE DETECTION
  // ===========================================================================

  detectGesture(
    handJoints: Map<string, Vector3>,
    handedness: HandednessType
  ): GestureType | null {
    // Get key joints
    const wrist = handJoints.get('wrist');
    const thumbTip = handJoints.get('thumb-tip');
    const indexTip = handJoints.get('index-finger-tip');
    const middleTip = handJoints.get('middle-finger-tip');
    const ringTip = handJoints.get('ring-finger-tip');
    const pinkyTip = handJoints.get('pinky-finger-tip');

    if (!wrist || !thumbTip || !indexTip || !middleTip) return null;

    // Pinch detection
    const pinchDist = this.distance3D(thumbTip, indexTip);
    if (pinchDist < 0.03) {
      this.emitEvent({
        type: 'gesture:detected',
        data: { gesture: 'pinch', handedness, confidence: 1 - pinchDist / 0.03 },
      });
      return 'pinch';
    }

    // Point detection (index extended, others curled)
    const indexExtended = this.distance3D(wrist, indexTip) > 0.1;
    const middleCurled = middleTip ? this.distance3D(wrist, middleTip) < 0.08 : true;
    if (indexExtended && middleCurled) {
      this.emitEvent({
        type: 'gesture:detected',
        data: { gesture: 'point', handedness, confidence: 0.8 },
      });
      return 'point';
    }

    // Fist detection (all fingers curled)
    const allCurled = [indexTip, middleTip, ringTip, pinkyTip]
      .filter(Boolean)
      .every(tip => this.distance3D(wrist, tip!) < 0.07);
    if (allCurled) {
      this.emitEvent({
        type: 'gesture:detected',
        data: { gesture: 'fist', handedness, confidence: 0.9 },
      });
      return 'fist';
    }

    // Open hand detection
    const allExtended = [indexTip, middleTip, ringTip, pinkyTip]
      .filter(Boolean)
      .every(tip => this.distance3D(wrist, tip!) > 0.1);
    if (allExtended) {
      this.emitEvent({
        type: 'gesture:detected',
        data: { gesture: 'open', handedness, confidence: 0.85 },
      });
      return 'open';
    }

    return null;
  }

  // ===========================================================================
  // UTILITIES
  // ===========================================================================

  private distance3D(a: Vector3, b: Vector3): number {
    return Math.sqrt(
      (a.x - b.x) ** 2 +
      (a.y - b.y) ** 2 +
      (a.z - b.z) ** 2
    );
  }

  private raySphereIntersect(
    origin: Vector3,
    direction: Vector3,
    center: Vector3,
    radius: number
  ): number | null {
    const dx = origin.x - center.x;
    const dy = origin.y - center.y;
    const dz = origin.z - center.z;

    const a = direction.x ** 2 + direction.y ** 2 + direction.z ** 2;
    const b = 2 * (dx * direction.x + dy * direction.y + dz * direction.z);
    const c = dx ** 2 + dy ** 2 + dz ** 2 - radius ** 2;

    const discriminant = b ** 2 - 4 * a * c;
    if (discriminant < 0) return null;

    const t = (-b - Math.sqrt(discriminant)) / (2 * a);
    return t > 0 ? t : null;
  }

  private emitEvent(event: InteractionEvent): void {
    this.emit(event.type, event.data);
    this.emit('interaction', event);
  }

  // ===========================================================================
  // CLEANUP
  // ===========================================================================

  dispose(): void {
    this.interactables.clear();
    this.snapZones.clear();
    this.activeGrabs.clear();
    this.activeResize = null;
    this.activePokes.clear();
    this.hoveredObjects.clear();
    this.gazeTarget = null;
    this.velocityBuffer.clear();
    this.removeAllListeners();
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let grammarInstance: VRInteractionGrammar | null = null;

export function getVRInteractionGrammar(): VRInteractionGrammar {
  if (!grammarInstance) {
    grammarInstance = new VRInteractionGrammar();
  }
  return grammarInstance;
}

export function disposeVRInteractionGrammar(): void {
  if (grammarInstance) {
    grammarInstance.dispose();
    grammarInstance = null;
  }
}
