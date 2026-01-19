/**
 * StickerNest v2 - Source Type Icon
 *
 * Icon component that renders the appropriate icon for a data source type.
 */

import React from 'react';
import { Database, Plug, Package } from 'lucide-react';
import type { DataSourceType } from '../../../state/useDatabaseManagerStore';

// ============================================
// Types
// ============================================

interface SourceTypeIconProps {
  /** The data source type */
  type: DataSourceType;
  /** Bridge provider for bridge types */
  provider?: string;
  /** Icon size */
  size?: number;
  /** Custom className */
  className?: string;
  /** Custom style */
  style?: React.CSSProperties;
}

// ============================================
// Component
// ============================================

export const SourceTypeIcon: React.FC<SourceTypeIconProps> = ({
  type,
  provider,
  size = 16,
  className,
  style,
}) => {
  // Bridge provider icons
  if (type === 'bridge' && provider) {
    switch (provider) {
      case 'notion':
        return (
          <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="currentColor"
            className={className}
            style={style}
          >
            <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.98-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466l1.823 1.447zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.934-.56.934-1.166V6.354c0-.606-.233-.933-.746-.886l-15.177.887c-.56.046-.748.326-.748.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952l1.448.327s0 .84-1.168.84l-3.22.186c-.094-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.14c-.093-.514.28-.887.746-.933l3.223-.187zM2.877.466l13.355-.933c1.635-.14 2.054-.047 3.08.7l4.247 2.986c.7.513.933.653.933 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.046-1.448-.094-1.962-.747L1.81 18.67c-.56-.747-.793-1.307-.793-1.96V2.24c0-.839.374-1.539 1.86-1.773z" />
          </svg>
        );
      case 'obsidian':
        return (
          <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="currentColor"
            className={className}
            style={{ color: '#7c3aed', ...style }}
          >
            <path d="M12 2L2 7l10 5 10-5-10-5zm0 15l-10-5v5l10 5 10-5v-5l-10 5z" />
          </svg>
        );
      default:
        return <Plug size={size} className={className} style={style} />;
    }
  }

  // Type-based icons
  switch (type) {
    case 'schema':
      return <Database size={size} className={className} style={style} />;
    case 'bridge':
      return <Plug size={size} className={className} style={style} />;
    case 'core':
      return <Package size={size} className={className} style={style} />;
    default:
      return <Database size={size} className={className} style={style} />;
  }
};

export default SourceTypeIcon;
