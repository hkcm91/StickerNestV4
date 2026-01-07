/**
 * Scene Lighting Widget Types
 */

export interface SceneLighting3DProps {
  position?: [number, number, number];
  visible?: boolean;
  onClose?: () => void;
}

export interface LightPreset {
  id: string;
  name: string;
  icon: string;
  ambient: { intensity: number; color: string };
  directional: { intensity: number; color: string };
}

export const LIGHT_PRESETS: LightPreset[] = [
  {
    id: 'default',
    name: 'Default',
    icon: '☀️',
    ambient: { intensity: 0.4, color: '#ffffff' },
    directional: { intensity: 1.0, color: '#ffffff' },
  },
  {
    id: 'warm',
    name: 'Warm',
    icon: '🌅',
    ambient: { intensity: 0.5, color: '#fff5e6' },
    directional: { intensity: 0.9, color: '#ffd699' },
  },
  {
    id: 'cool',
    name: 'Cool',
    icon: '🌙',
    ambient: { intensity: 0.3, color: '#e6f0ff' },
    directional: { intensity: 0.7, color: '#aaccff' },
  },
  {
    id: 'neon',
    name: 'Neon',
    icon: '💜',
    ambient: { intensity: 0.3, color: '#ff00ff' },
    directional: { intensity: 0.6, color: '#00ffff' },
  },
  {
    id: 'dramatic',
    name: 'Dramatic',
    icon: '🎭',
    ambient: { intensity: 0.15, color: '#4444ff' },
    directional: { intensity: 1.2, color: '#ff8844' },
  },
  {
    id: 'dark',
    name: 'Dark',
    icon: '🌑',
    ambient: { intensity: 0.1, color: '#ffffff' },
    directional: { intensity: 0.3, color: '#8888ff' },
  },
];

export const POINT_LIGHT_COLORS = [
  '#ff6b6b', // Red
  '#ffd93d', // Yellow
  '#6bcb77', // Green
  '#4d96ff', // Blue
  '#c56cf0', // Purple
  '#ff9ff3', // Pink
  '#00d2d3', // Cyan
  '#ffffff', // White
];
