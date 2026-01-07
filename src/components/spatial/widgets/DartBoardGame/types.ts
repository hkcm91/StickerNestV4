import * as THREE from 'three';

export interface DartConfig {
    id: string;
    color: string;
    weight: number; // kg, standard dart ~20-26g
    length: number; // m
}

export interface DartFlightState {
    position: THREE.Vector3;
    velocity: THREE.Vector3;
    rotation: THREE.Quaternion;
    angularVelocity: THREE.Vector3;
    isStuck: boolean;
    stuckPoint?: THREE.Vector3;
    stuckNormal?: THREE.Vector3;
}

export interface DartData {
    id: string;
    config: DartConfig;
    flight: DartFlightState;
    scoreValue?: number; // once landed
}

export interface GrabState {
    isGrabbed: boolean;
    hand?: 'left' | 'right';
    grabTime: number;
    positionHistory: Array<{ position: THREE.Vector3; time: number }>;
    rotationHistory: Array<{ rotation: THREE.Quaternion; time: number }>;
}

export interface ThrowData {
    velocity: THREE.Vector3;
    position: THREE.Vector3;
    rotation: THREE.Quaternion;
    timestamp: number;
}
