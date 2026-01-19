/**
 * StickerNest v2 - Field Type Icon
 *
 * Icon component that renders the appropriate icon for a field type.
 */

import React from 'react';
import {
  Type,
  FileText,
  Hash,
  ToggleLeft,
  Calendar,
  Clock,
  Link,
  Mail,
  Image,
  List,
  CheckSquare,
  GitBranch,
  Code,
} from 'lucide-react';
import type { FieldType } from '../../../types/schema';
import type { LucideIcon } from 'lucide-react';

// ============================================
// Types
// ============================================

interface FieldTypeIconProps {
  /** The field type */
  type: FieldType;
  /** Icon size */
  size?: number;
  /** Custom className */
  className?: string;
  /** Custom style */
  style?: React.CSSProperties;
}

// ============================================
// Icon Map
// ============================================

const ICON_MAP: Record<FieldType, LucideIcon> = {
  text: Type,
  richtext: FileText,
  number: Hash,
  boolean: ToggleLeft,
  date: Calendar,
  datetime: Clock,
  url: Link,
  email: Mail,
  asset_ref: Image,
  enum: List,
  enum_multi: CheckSquare,
  relation: GitBranch,
  json: Code,
};

// ============================================
// Component
// ============================================

export const FieldTypeIcon: React.FC<FieldTypeIconProps> = ({
  type,
  size = 14,
  className,
  style,
}) => {
  const IconComponent = ICON_MAP[type] ?? Type;

  return (
    <IconComponent
      size={size}
      className={className}
      style={style}
    />
  );
};

export default FieldTypeIcon;
