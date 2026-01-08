/**
 * StickerNest v2 - Widget Icon Registry
 *
 * Centralized icon mapping, category gradients, and source configurations
 * for widget cards and previews. Eliminates duplicate definitions across components.
 */

import React from 'react';
import {
  Type,
  Image,
  Clock,
  MessageSquare,
  Settings,
  BarChart3,
  CheckSquare,
  Quote,
  Bookmark,
  Users,
  Bell,
  Radio,
  Palette,
  Box,
  Eye,
  Send,
  Download,
  Calendar,
  Hash,
  FileText,
  Globe,
  Music,
  Video,
  Mic,
  Camera,
  Map,
  Grid3x3,
  Database,
  Terminal,
  Code,
  Cpu,
  Wifi,
  Cloud,
  Activity,
  Target,
  Compass,
  PenTool,
  Filter,
  Flag,
  Gift,
  Heart,
  Home,
  Key,
  Lock,
  Mail,
  Package,
  RefreshCw,
  Search,
  Shield,
  Sliders,
  Smile,
  Thermometer,
  Trophy,
  Upload,
  Watch,
  Wrench,
  Sparkles,
  Wand2,
  Rocket,
  Lightbulb,
  Gauge,
  Fingerprint,
  Bot,
  Hexagon,
  CircleDot,
  MousePointer2,
  Move,
  Maximize2,
  Minimize2,
  AlignCenter,
  Binary,
  Braces,
  Network,
  Share2,
  Workflow,
  Layers,
} from 'lucide-react';
import type { WidgetManifest } from '../types/manifest';
import type { WidgetSource } from '../types/library';

// ============================================
// Types
// ============================================

export interface WidgetIconProps {
  size?: number;
  className?: string;
}

export type WidgetIconComponent = React.FC<WidgetIconProps>;

export interface CategoryGradient {
  from: string;
  to: string;
  glow: string;
}

export interface SourceConfig {
  label: string;
  color: string;
  bg: string;
}

// ============================================
// Widget Icon Mapping
// ============================================

export const WIDGET_ICONS: Record<string, WidgetIconComponent> = {
  // Display widgets
  'basic-text': ({ size = 20 }) => <Type size={size} strokeWidth={1.5} />,
  'text': ({ size = 20 }) => <FileText size={size} strokeWidth={1.5} />,
  'notes': ({ size = 20 }) => <PenTool size={size} strokeWidth={1.5} />,
  'data-display': ({ size = 20 }) => <BarChart3 size={size} strokeWidth={1.5} />,
  'label': ({ size = 20 }) => <Type size={size} strokeWidth={1.5} />,
  'markdown': ({ size = 20 }) => <Hash size={size} strokeWidth={1.5} />,
  'code': ({ size = 20 }) => <Code size={size} strokeWidth={1.5} />,
  'terminal': ({ size = 20 }) => <Terminal size={size} strokeWidth={1.5} />,

  // Media
  'image': ({ size = 20 }) => <Image size={size} strokeWidth={1.5} />,
  'image-sticker': ({ size = 20 }) => <Camera size={size} strokeWidth={1.5} />,
  'lottie': ({ size = 20 }) => <Sparkles size={size} strokeWidth={1.5} />,
  'video': ({ size = 20 }) => <Video size={size} strokeWidth={1.5} />,
  'audio': ({ size = 20 }) => <Music size={size} strokeWidth={1.5} />,
  'music': ({ size = 20 }) => <Music size={size} strokeWidth={1.5} />,
  'microphone': ({ size = 20 }) => <Mic size={size} strokeWidth={1.5} />,
  'camera': ({ size = 20 }) => <Camera size={size} strokeWidth={1.5} />,

  // Time
  'clock': ({ size = 20 }) => <Clock size={size} strokeWidth={1.5} />,
  'timer': ({ size = 20 }) => <Watch size={size} strokeWidth={1.5} />,
  'calendar': ({ size = 20 }) => <Calendar size={size} strokeWidth={1.5} />,
  'stopwatch': ({ size = 20 }) => <Activity size={size} strokeWidth={1.5} />,

  // Interactive
  'todo': ({ size = 20 }) => <CheckSquare size={size} strokeWidth={1.5} />,
  'counter': ({ size = 20 }) => <Hash size={size} strokeWidth={1.5} />,
  'progress': ({ size = 20 }) => <Gauge size={size} strokeWidth={1.5} />,
  'slider': ({ size = 20 }) => <Sliders size={size} strokeWidth={1.5} />,
  'button': ({ size = 20 }) => <MousePointer2 size={size} strokeWidth={1.5} />,
  'toggle': ({ size = 20 }) => <CircleDot size={size} strokeWidth={1.5} />,
  'input': ({ size = 20 }) => <Type size={size} strokeWidth={1.5} />,

  // Content
  'quote': ({ size = 20 }) => <Quote size={size} strokeWidth={1.5} />,
  'bookmark': ({ size = 20 }) => <Bookmark size={size} strokeWidth={1.5} />,
  'weather': ({ size = 20 }) => <Cloud size={size} strokeWidth={1.5} />,
  'map': ({ size = 20 }) => <Map size={size} strokeWidth={1.5} />,
  'location': ({ size = 20 }) => <Compass size={size} strokeWidth={1.5} />,
  'search': ({ size = 20 }) => <Search size={size} strokeWidth={1.5} />,
  'filter': ({ size = 20 }) => <Filter size={size} strokeWidth={1.5} />,

  // Social
  'comment': ({ size = 20 }) => <MessageSquare size={size} strokeWidth={1.5} />,
  'live-feed': ({ size = 20 }) => <Activity size={size} strokeWidth={1.5} />,
  'user-card': ({ size = 20 }) => <Users size={size} strokeWidth={1.5} />,
  'presence': ({ size = 20 }) => <CircleDot size={size} strokeWidth={1.5} />,
  'notification': ({ size = 20 }) => <Bell size={size} strokeWidth={1.5} />,
  'live-chat': ({ size = 20 }) => <Send size={size} strokeWidth={1.5} />,
  'profile': ({ size = 20 }) => <Fingerprint size={size} strokeWidth={1.5} />,
  'avatar': ({ size = 20 }) => <Smile size={size} strokeWidth={1.5} />,
  'mail': ({ size = 20 }) => <Mail size={size} strokeWidth={1.5} />,

  // Cross-canvas
  'broadcaster': ({ size = 20 }) => <Radio size={size} strokeWidth={1.5} />,
  'listener': ({ size = 20 }) => <Wifi size={size} strokeWidth={1.5} />,
  'color-sync': ({ size = 20 }) => <Palette size={size} strokeWidth={1.5} />,
  'sync': ({ size = 20 }) => <RefreshCw size={size} strokeWidth={1.5} />,
  'share': ({ size = 20 }) => <Share2 size={size} strokeWidth={1.5} />,
  'network': ({ size = 20 }) => <Network size={size} strokeWidth={1.5} />,

  // Data & Analytics
  'chart': ({ size = 20 }) => <BarChart3 size={size} strokeWidth={1.5} />,
  'analytics': ({ size = 20 }) => <Activity size={size} strokeWidth={1.5} />,
  'database': ({ size = 20 }) => <Database size={size} strokeWidth={1.5} />,
  'table': ({ size = 20 }) => <Grid3x3 size={size} strokeWidth={1.5} />,
  'json': ({ size = 20 }) => <Braces size={size} strokeWidth={1.5} />,
  'binary': ({ size = 20 }) => <Binary size={size} strokeWidth={1.5} />,

  // AI & Smart
  'ai': ({ size = 20 }) => <Bot size={size} strokeWidth={1.5} />,
  'smart': ({ size = 20 }) => <Lightbulb size={size} strokeWidth={1.5} />,
  'magic': ({ size = 20 }) => <Wand2 size={size} strokeWidth={1.5} />,
  'automation': ({ size = 20 }) => <Workflow size={size} strokeWidth={1.5} />,
  'suggestion': ({ size = 20 }) => <Sparkles size={size} strokeWidth={1.5} />,

  // System & Utility
  'container': ({ size = 20 }) => <Hexagon size={size} strokeWidth={1.5} />,
  'form': ({ size = 20 }) => <Settings size={size} strokeWidth={1.5} />,
  'layout': ({ size = 20 }) => <Layers size={size} strokeWidth={1.5} />,
  'pipeline': ({ size = 20 }) => <Workflow size={size} strokeWidth={1.5} />,
  'preview': ({ size = 20 }) => <Eye size={size} strokeWidth={1.5} />,
  'export': ({ size = 20 }) => <Download size={size} strokeWidth={1.5} />,
  'import': ({ size = 20 }) => <Upload size={size} strokeWidth={1.5} />,
  'settings': ({ size = 20 }) => <Wrench size={size} strokeWidth={1.5} />,
  'config': ({ size = 20 }) => <Sliders size={size} strokeWidth={1.5} />,

  // Layout & Transform
  'resize': ({ size = 20 }) => <Maximize2 size={size} strokeWidth={1.5} />,
  'minimize': ({ size = 20 }) => <Minimize2 size={size} strokeWidth={1.5} />,
  'align': ({ size = 20 }) => <AlignCenter size={size} strokeWidth={1.5} />,
  'move': ({ size = 20 }) => <Move size={size} strokeWidth={1.5} />,
  'drag': ({ size = 20 }) => <Move size={size} strokeWidth={1.5} />,

  // Security & Access
  'secure': ({ size = 20 }) => <Shield size={size} strokeWidth={1.5} />,
  'lock': ({ size = 20 }) => <Lock size={size} strokeWidth={1.5} />,
  'key': ({ size = 20 }) => <Key size={size} strokeWidth={1.5} />,
  'auth': ({ size = 20 }) => <Fingerprint size={size} strokeWidth={1.5} />,

  // Fun & Engagement
  'achievement': ({ size = 20 }) => <Trophy size={size} strokeWidth={1.5} />,
  'reward': ({ size = 20 }) => <Gift size={size} strokeWidth={1.5} />,
  'favorite': ({ size = 20 }) => <Heart size={size} strokeWidth={1.5} />,
  'flag': ({ size = 20 }) => <Flag size={size} strokeWidth={1.5} />,
  'target': ({ size = 20 }) => <Target size={size} strokeWidth={1.5} />,
  'launch': ({ size = 20 }) => <Rocket size={size} strokeWidth={1.5} />,

  // Environment & Home
  'home': ({ size = 20 }) => <Home size={size} strokeWidth={1.5} />,
  'globe': ({ size = 20 }) => <Globe size={size} strokeWidth={1.5} />,
  'temperature': ({ size = 20 }) => <Thermometer size={size} strokeWidth={1.5} />,

  // System
  'cpu': ({ size = 20 }) => <Cpu size={size} strokeWidth={1.5} />,
  'package': ({ size = 20 }) => <Package size={size} strokeWidth={1.5} />,

  // Default
  'default': ({ size = 20 }) => <Box size={size} strokeWidth={1.5} />,
};

// ============================================
// Category Gradients
// ============================================

export const CATEGORY_GRADIENTS: Record<string, CategoryGradient> = {
  display: { from: '#60a5fa', to: '#3b82f6', glow: 'rgba(96, 165, 250, 0.15)' },
  interactive: { from: '#34d399', to: '#10b981', glow: 'rgba(52, 211, 153, 0.15)' },
  container: { from: '#a78bfa', to: '#8b5cf6', glow: 'rgba(167, 139, 250, 0.15)' },
  data: { from: '#f472b6', to: '#ec4899', glow: 'rgba(244, 114, 182, 0.15)' },
  media: { from: '#fb923c', to: '#f97316', glow: 'rgba(251, 146, 60, 0.15)' },
  timers: { from: '#fbbf24', to: '#f59e0b', glow: 'rgba(251, 191, 36, 0.15)' },
  communication: { from: '#22d3ee', to: '#06b6d4', glow: 'rgba(34, 211, 238, 0.15)' },
  social: { from: '#e879f9', to: '#d946ef', glow: 'rgba(232, 121, 249, 0.15)' },
  'ai-tools': { from: '#c084fc', to: '#a855f7', glow: 'rgba(192, 132, 252, 0.15)' },
  spatial: { from: '#14b8a6', to: '#0d9488', glow: 'rgba(20, 184, 166, 0.15)' },
  utility: { from: '#94a3b8', to: '#64748b', glow: 'rgba(148, 163, 184, 0.15)' },
};

// Higher glow variant for modals/previews
export const CATEGORY_GRADIENTS_BRIGHT: Record<string, CategoryGradient> = {
  display: { from: '#60a5fa', to: '#3b82f6', glow: 'rgba(96, 165, 250, 0.4)' },
  interactive: { from: '#34d399', to: '#10b981', glow: 'rgba(52, 211, 153, 0.4)' },
  container: { from: '#a78bfa', to: '#8b5cf6', glow: 'rgba(167, 139, 250, 0.4)' },
  data: { from: '#f472b6', to: '#ec4899', glow: 'rgba(244, 114, 182, 0.4)' },
  media: { from: '#fb923c', to: '#f97316', glow: 'rgba(251, 146, 60, 0.4)' },
  timers: { from: '#fbbf24', to: '#f59e0b', glow: 'rgba(251, 191, 36, 0.4)' },
  communication: { from: '#22d3ee', to: '#06b6d4', glow: 'rgba(34, 211, 238, 0.4)' },
  social: { from: '#e879f9', to: '#d946ef', glow: 'rgba(232, 121, 249, 0.4)' },
  'ai-tools': { from: '#c084fc', to: '#a855f7', glow: 'rgba(192, 132, 252, 0.4)' },
  spatial: { from: '#14b8a6', to: '#0d9488', glow: 'rgba(20, 184, 166, 0.4)' },
  utility: { from: '#94a3b8', to: '#64748b', glow: 'rgba(148, 163, 184, 0.4)' },
};

// ============================================
// Source Configurations
// ============================================

export const SOURCE_CONFIG: Record<WidgetSource, SourceConfig> = {
  builtin: { label: 'Core', color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.15)' },
  official: { label: 'Official', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.15)' },
  community: { label: 'Community', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)' },
  user: { label: 'Custom', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)' },
  'ai-generated': { label: 'AI', color: '#ec4899', bg: 'rgba(236, 72, 153, 0.15)' },
  local: { label: 'Local', color: '#22c55e', bg: 'rgba(34, 197, 94, 0.15)' },
};

// ============================================
// Helper Functions
// ============================================

/**
 * Get the appropriate icon component for a widget based on its manifest
 */
export function getWidgetIcon(manifest: WidgetManifest): WidgetIconComponent {
  const id = manifest.id.toLowerCase();
  const name = manifest.name.toLowerCase();

  // Try to match by ID fragments
  for (const [key, icon] of Object.entries(WIDGET_ICONS)) {
    if (id.includes(key) || name.includes(key)) {
      return icon;
    }
  }

  // Match by kind
  if (manifest.kind === 'display') return WIDGET_ICONS['text'];
  if (manifest.kind === 'interactive') return WIDGET_ICONS['default'];
  if (manifest.kind === 'container') return WIDGET_ICONS['container'];
  // 'data' is not a valid WidgetKind - use tags instead

  return WIDGET_ICONS['default'];
}

/**
 * Determine category from manifest properties
 */
export function getCategoryFromManifest(manifest: WidgetManifest): string {
  const tags = manifest.tags || [];
  const id = manifest.id.toLowerCase();

  if (id.includes('social') || tags.includes('social')) return 'social';
  if (id.includes('timer') || id.includes('clock')) return 'timers';
  if (id.includes('broadcast') || id.includes('listener') || id.includes('sync')) return 'communication';
  if (id.includes('data') || tags.includes('data')) return 'data';
  if (manifest.kind === 'display') return 'display';
  if (manifest.kind === 'interactive') return 'interactive';
  if (manifest.kind === 'container') return 'container';

  return 'utility';
}

/**
 * Get I/O summary for a widget manifest
 */
export function getIOSummary(manifest: WidgetManifest): {
  inputs: number;
  outputs: number;
  ioTypes: string[]
} {
  const inputs = Object.keys(manifest.inputs || {}).length;
  const outputs = Object.keys(manifest.outputs || {}).length;

  // Extract IO capability types for display (io.inputs/outputs are string arrays - CapabilityId[])
  const ioTypes: string[] = [];
  if (manifest.io?.inputs && Array.isArray(manifest.io.inputs)) {
    manifest.io.inputs.slice(0, 2).forEach(capId => {
      if (capId && typeof capId === 'string') {
        const [domain] = capId.split('.');
        if (domain && !ioTypes.includes(domain)) ioTypes.push(domain);
      }
    });
  }
  if (manifest.io?.outputs && Array.isArray(manifest.io.outputs)) {
    manifest.io.outputs.slice(0, 2).forEach(capId => {
      if (capId && typeof capId === 'string') {
        const [domain] = capId.split('.');
        if (domain && !ioTypes.includes(domain)) ioTypes.push(domain);
      }
    });
  }

  return { inputs, outputs, ioTypes };
}

/**
 * Get gradient for a category (with optional bright variant)
 */
export function getCategoryGradient(category: string, bright = false): CategoryGradient {
  const gradients = bright ? CATEGORY_GRADIENTS_BRIGHT : CATEGORY_GRADIENTS;
  return gradients[category] || gradients.utility;
}

/**
 * Get source configuration
 */
export function getSourceConfig(source: WidgetSource): SourceConfig {
  return SOURCE_CONFIG[source] || SOURCE_CONFIG.builtin;
}
