/**
 * FieldRenderer Component
 *
 * Renders field values based on their type with appropriate formatting.
 * Supports all StickerNest schema field types.
 */

import React, { useMemo } from 'react';
import type { FieldType } from '../../../types/schema';
import { viewThemeVars, badgeStyles } from '../styles';

// ============================================
// Types
// ============================================

export interface FieldRendererProps {
  /** The field value to render */
  value: unknown;
  /** The field type */
  type: FieldType;
  /** Whether field is editable */
  editable?: boolean;
  /** Callback when value changes (for editable fields) */
  onChange?: (value: unknown) => void;
  /** Enum options (for enum/enum_multi types) */
  options?: string[];
  /** Max characters to show before truncating */
  maxLength?: number;
  /** Custom className */
  className?: string;
  /** Custom style */
  style?: React.CSSProperties;
}

// ============================================
// Value Formatters
// ============================================

const formatDate = (value: unknown): string => {
  if (!value) return '-';
  try {
    const date = new Date(value as string);
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return String(value);
  }
};

const formatDateTime = (value: unknown): string => {
  if (!value) return '-';
  try {
    const date = new Date(value as string);
    return date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(value);
  }
};

const formatNumber = (value: unknown): string => {
  if (value === null || value === undefined) return '-';
  const num = Number(value);
  if (isNaN(num)) return String(value);
  return num.toLocaleString();
};

const truncateText = (text: string, maxLength: number): string => {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + '...';
};

// Simple HTML sanitization (strip tags but keep text)
const sanitizeHtml = (html: string): string => {
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  return tmp.textContent || tmp.innerText || '';
};

// ============================================
// Sub-Components
// ============================================

const TextRenderer: React.FC<{
  value: unknown;
  maxLength?: number;
  style?: React.CSSProperties;
}> = ({ value, maxLength, style }) => {
  const text = value ? String(value) : '-';
  const displayText = maxLength ? truncateText(text, maxLength) : text;

  return (
    <span
      style={{
        color: viewThemeVars.color.textPrimary,
        ...style,
      }}
      title={text !== displayText ? text : undefined}
    >
      {displayText}
    </span>
  );
};

const RichTextRenderer: React.FC<{
  value: unknown;
  maxLength?: number;
  style?: React.CSSProperties;
}> = ({ value, maxLength, style }) => {
  const html = value ? String(value) : '';
  const text = sanitizeHtml(html);
  const displayText = maxLength ? truncateText(text, maxLength) : text;

  return (
    <span
      style={{
        color: viewThemeVars.color.textSecondary,
        lineHeight: 1.5,
        ...style,
      }}
      title={text !== displayText ? text : undefined}
    >
      {displayText || '-'}
    </span>
  );
};

const NumberRenderer: React.FC<{
  value: unknown;
  style?: React.CSSProperties;
}> = ({ value, style }) => (
  <span
    style={{
      color: viewThemeVars.color.textPrimary,
      fontFamily: 'monospace',
      ...style,
    }}
  >
    {formatNumber(value)}
  </span>
);

const BooleanRenderer: React.FC<{
  value: unknown;
  editable?: boolean;
  onChange?: (value: unknown) => void;
  style?: React.CSSProperties;
}> = ({ value, editable, onChange, style }) => {
  const isChecked = Boolean(value);

  if (editable && onChange) {
    return (
      <input
        type="checkbox"
        checked={isChecked}
        onChange={(e) => onChange(e.target.checked)}
        style={{
          width: '16px',
          height: '16px',
          accentColor: viewThemeVars.color.accent,
          cursor: 'pointer',
          ...style,
        }}
      />
    );
  }

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '20px',
        height: '20px',
        borderRadius: viewThemeVars.radius.sm,
        background: isChecked
          ? viewThemeVars.color.successMuted
          : viewThemeVars.color.errorMuted,
        color: isChecked
          ? viewThemeVars.color.success
          : viewThemeVars.color.error,
        fontSize: '12px',
        ...style,
      }}
    >
      {isChecked ? '\u2713' : '\u2717'}
    </span>
  );
};

const DateRenderer: React.FC<{
  value: unknown;
  style?: React.CSSProperties;
}> = ({ value, style }) => (
  <span
    style={{
      color: viewThemeVars.color.textSecondary,
      fontSize: '12px',
      ...style,
    }}
  >
    {formatDate(value)}
  </span>
);

const DateTimeRenderer: React.FC<{
  value: unknown;
  style?: React.CSSProperties;
}> = ({ value, style }) => (
  <span
    style={{
      color: viewThemeVars.color.textSecondary,
      fontSize: '12px',
      ...style,
    }}
  >
    {formatDateTime(value)}
  </span>
);

const UrlRenderer: React.FC<{
  value: unknown;
  maxLength?: number;
  style?: React.CSSProperties;
}> = ({ value, maxLength, style }) => {
  const url = value ? String(value) : '';
  if (!url) return <span style={{ color: viewThemeVars.color.textTertiary }}>-</span>;

  // Extract domain for display
  let displayUrl = url;
  try {
    const parsed = new URL(url);
    displayUrl = parsed.hostname + (parsed.pathname !== '/' ? parsed.pathname : '');
  } catch {
    displayUrl = url;
  }

  if (maxLength) {
    displayUrl = truncateText(displayUrl, maxLength);
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      style={{
        color: viewThemeVars.color.accentBlue,
        textDecoration: 'none',
        fontSize: '13px',
        ...style,
      }}
      title={url}
      onClick={(e) => e.stopPropagation()}
    >
      {displayUrl}
    </a>
  );
};

const EmailRenderer: React.FC<{
  value: unknown;
  style?: React.CSSProperties;
}> = ({ value, style }) => {
  const email = value ? String(value) : '';
  if (!email) return <span style={{ color: viewThemeVars.color.textTertiary }}>-</span>;

  return (
    <a
      href={`mailto:${email}`}
      style={{
        color: viewThemeVars.color.accentBlue,
        textDecoration: 'none',
        fontSize: '13px',
        ...style,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {email}
    </a>
  );
};

const EnumRenderer: React.FC<{
  value: unknown;
  style?: React.CSSProperties;
}> = ({ value, style }) => {
  const text = value ? String(value) : '';
  if (!text) return <span style={{ color: viewThemeVars.color.textTertiary }}>-</span>;

  return (
    <span style={{ ...badgeStyles.default, ...style }}>
      {text}
    </span>
  );
};

const EnumMultiRenderer: React.FC<{
  value: unknown;
  style?: React.CSSProperties;
}> = ({ value, style }) => {
  const items = Array.isArray(value) ? value : [];
  if (items.length === 0) {
    return <span style={{ color: viewThemeVars.color.textTertiary }}>-</span>;
  }

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '4px',
        ...style,
      }}
    >
      {items.slice(0, 5).map((item, index) => (
        <span key={index} style={badgeStyles.default}>
          {String(item)}
        </span>
      ))}
      {items.length > 5 && (
        <span style={badgeStyles.neutral}>+{items.length - 5}</span>
      )}
    </div>
  );
};

const AssetRefRenderer: React.FC<{
  value: unknown;
  style?: React.CSSProperties;
}> = ({ value, style }) => {
  const url = value ? String(value) : '';
  if (!url) return <span style={{ color: viewThemeVars.color.textTertiary }}>-</span>;

  // Check if it's an image
  const isImage = /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(url);

  if (isImage) {
    return (
      <img
        src={url}
        alt="Asset"
        style={{
          width: '40px',
          height: '40px',
          objectFit: 'cover',
          borderRadius: viewThemeVars.radius.sm,
          border: `1px solid ${viewThemeVars.color.borderPrimary}`,
          ...style,
        }}
      />
    );
  }

  // File icon for non-images
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 8px',
        background: viewThemeVars.color.bgTertiary,
        borderRadius: viewThemeVars.radius.sm,
        fontSize: '12px',
        color: viewThemeVars.color.textSecondary,
        ...style,
      }}
    >
      <span style={{ fontSize: '14px' }}>📄</span>
      <span>File</span>
    </div>
  );
};

const RelationRenderer: React.FC<{
  value: unknown;
  style?: React.CSSProperties;
}> = ({ value, style }) => {
  // Relation can be an ID or an object with display field
  if (!value) return <span style={{ color: viewThemeVars.color.textTertiary }}>-</span>;

  const displayValue = typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>).name || (value as Record<string, unknown>).title || (value as Record<string, unknown>).id
    : value;

  return (
    <span
      style={{
        color: viewThemeVars.color.accentBlue,
        cursor: 'pointer',
        textDecoration: 'underline',
        textDecorationStyle: 'dotted',
        ...style,
      }}
    >
      {String(displayValue)}
    </span>
  );
};

const JsonRenderer: React.FC<{
  value: unknown;
  maxLength?: number;
  style?: React.CSSProperties;
}> = ({ value, maxLength = 100, style }) => {
  const json = useMemo(() => {
    try {
      const str = JSON.stringify(value, null, 2);
      return maxLength ? truncateText(str, maxLength) : str;
    } catch {
      return String(value);
    }
  }, [value, maxLength]);

  return (
    <code
      style={{
        fontFamily: 'monospace',
        fontSize: '11px',
        color: viewThemeVars.color.textSecondary,
        background: viewThemeVars.color.bgTertiary,
        padding: '2px 6px',
        borderRadius: viewThemeVars.radius.sm,
        ...style,
      }}
    >
      {json || '-'}
    </code>
  );
};

// ============================================
// Main Component
// ============================================

export const FieldRenderer: React.FC<FieldRendererProps> = ({
  value,
  type,
  editable = false,
  onChange,
  options,
  maxLength,
  className,
  style,
}) => {
  // Handle null/undefined universally
  if (value === null || value === undefined) {
    return (
      <span
        className={className}
        style={{ color: viewThemeVars.color.textTertiary, ...style }}
      >
        -
      </span>
    );
  }

  const commonProps = { style, maxLength };

  switch (type) {
    case 'text':
      return <TextRenderer value={value} {...commonProps} />;

    case 'richtext':
      return <RichTextRenderer value={value} {...commonProps} />;

    case 'number':
      return <NumberRenderer value={value} style={style} />;

    case 'boolean':
      return (
        <BooleanRenderer
          value={value}
          editable={editable}
          onChange={onChange}
          style={style}
        />
      );

    case 'date':
      return <DateRenderer value={value} style={style} />;

    case 'datetime':
      return <DateTimeRenderer value={value} style={style} />;

    case 'url':
      return <UrlRenderer value={value} {...commonProps} />;

    case 'email':
      return <EmailRenderer value={value} style={style} />;

    case 'enum':
      return <EnumRenderer value={value} style={style} />;

    case 'enum_multi':
      return <EnumMultiRenderer value={value} style={style} />;

    case 'asset_ref':
      return <AssetRefRenderer value={value} style={style} />;

    case 'relation':
      return <RelationRenderer value={value} style={style} />;

    case 'json':
      return <JsonRenderer value={value} {...commonProps} />;

    default:
      return <TextRenderer value={value} {...commonProps} />;
  }
};

FieldRenderer.displayName = 'FieldRenderer';

export default FieldRenderer;
