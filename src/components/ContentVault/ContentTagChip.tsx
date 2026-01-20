/**
 * Content Tag Chip
 *
 * Displays a tag with optional hierarchy path and actions.
 */

import React from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import type { ContentTag } from '../../types/content-vault';

// ============================================
// Types
// ============================================

export interface ContentTagChipProps {
  /** Tag data or just the name string */
  tag: ContentTag | string;
  /** Whether the chip can be removed */
  removable?: boolean;
  /** Callback when remove is clicked */
  onRemove?: () => void;
  /** Callback when chip is clicked */
  onClick?: () => void;
  /** Size variant */
  size?: 'sm' | 'md' | 'lg';
  /** Whether to show the full hierarchical path */
  showPath?: boolean;
  /** Custom color override */
  color?: string;
  /** Whether the chip is selected/active */
  active?: boolean;
  /** Whether the chip is interactive (shows hover state) */
  interactive?: boolean;
}

// ============================================
// Styles
// ============================================

const sizeStyles: Record<string, React.CSSProperties> = {
  sm: {
    padding: '2px 8px',
    fontSize: 11,
    gap: 4,
    borderRadius: 999,
  },
  md: {
    padding: '4px 10px',
    fontSize: 12,
    gap: 6,
    borderRadius: 999,
  },
  lg: {
    padding: '6px 12px',
    fontSize: 13,
    gap: 8,
    borderRadius: 999,
  },
};

const baseStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  fontWeight: 500,
  transition: 'all 0.15s ease',
  whiteSpace: 'nowrap',
  maxWidth: '100%',
};

// ============================================
// Component
// ============================================

export const ContentTagChip: React.FC<ContentTagChipProps> = ({
  tag,
  removable = false,
  onRemove,
  onClick,
  size = 'md',
  showPath = false,
  color,
  active = false,
  interactive = true,
}) => {
  const isTagObject = typeof tag === 'object';
  const tagName = isTagObject ? tag.name : tag;
  const tagPath = isTagObject && showPath ? tag.path : undefined;
  const tagColor = color || (isTagObject ? tag.color : undefined) || '#8b5cf6';

  const handleRemoveClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onRemove?.();
  };

  const chipStyle: React.CSSProperties = {
    ...baseStyle,
    ...sizeStyles[size],
    background: active
      ? `${tagColor}40`
      : `${tagColor}20`,
    border: `1px solid ${active ? `${tagColor}80` : `${tagColor}40`}`,
    color: 'var(--sn-text-primary, #f0f4f8)',
    cursor: interactive || onClick ? 'pointer' : 'default',
  };

  const hoverStyle: React.CSSProperties = interactive ? {
    background: `${tagColor}30`,
    border: `1px solid ${tagColor}60`,
  } : {};

  const [isHovered, setIsHovered] = React.useState(false);

  return (
    <span
      style={{
        ...chipStyle,
        ...(isHovered ? hoverStyle : {}),
      }}
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      title={tagPath || tagName}
    >
      {/* Tag icon (optional, based on hierarchy) */}
      {isTagObject && tag.icon && (
        <SNIcon name={tag.icon} size="xs" />
      )}

      {/* Path or name */}
      <span
        style={{
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {tagPath || tagName}
      </span>

      {/* Remove button */}
      {removable && onRemove && (
        <button
          onClick={handleRemoveClick}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'transparent',
            border: 'none',
            color: 'var(--sn-text-secondary, #94a3b8)',
            cursor: 'pointer',
            padding: 0,
            marginLeft: 2,
            borderRadius: '50%',
            width: size === 'sm' ? 12 : size === 'md' ? 14 : 16,
            height: size === 'sm' ? 12 : size === 'md' ? 14 : 16,
            transition: 'all 0.15s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)';
            e.currentTarget.style.color = 'var(--sn-text-primary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'transparent';
            e.currentTarget.style.color = 'var(--sn-text-secondary)';
          }}
        >
          <SNIcon name="x" size="xs" />
        </button>
      )}
    </span>
  );
};

// ============================================
// Tag Input Component
// ============================================

export interface ContentTagInputProps {
  /** Current tags */
  tags: (ContentTag | string)[];
  /** Callback when tags change */
  onChange: (tags: (ContentTag | string)[]) => void;
  /** Available tag suggestions */
  suggestions?: ContentTag[];
  /** Placeholder text */
  placeholder?: string;
  /** Maximum number of tags allowed */
  maxTags?: number;
  /** Allow creating new tags */
  allowCreate?: boolean;
}

export const ContentTagInput: React.FC<ContentTagInputProps> = ({
  tags,
  onChange,
  suggestions = [],
  placeholder = 'Add tags...',
  maxTags,
  allowCreate = true,
}) => {
  const [inputValue, setInputValue] = React.useState('');
  const [showSuggestions, setShowSuggestions] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const filteredSuggestions = React.useMemo(() => {
    if (!inputValue.trim()) return suggestions.slice(0, 5);
    const query = inputValue.toLowerCase();
    return suggestions
      .filter(s =>
        s.name.toLowerCase().includes(query) ||
        s.slug.toLowerCase().includes(query) ||
        s.path?.toLowerCase().includes(query)
      )
      .slice(0, 5);
  }, [suggestions, inputValue]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && inputValue.trim()) {
      e.preventDefault();

      if (maxTags && tags.length >= maxTags) return;

      // Check if it matches a suggestion
      const matchingSuggestion = filteredSuggestions.find(
        s => s.name.toLowerCase() === inputValue.toLowerCase()
      );

      if (matchingSuggestion) {
        addTag(matchingSuggestion);
      } else if (allowCreate) {
        addTag(inputValue.trim());
      }
    } else if (e.key === 'Backspace' && !inputValue && tags.length > 0) {
      // Remove last tag
      onChange(tags.slice(0, -1));
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
    }
  };

  const addTag = (tag: ContentTag | string) => {
    const tagName = typeof tag === 'string' ? tag : tag.name;
    const exists = tags.some(t =>
      (typeof t === 'string' ? t : t.name).toLowerCase() === tagName.toLowerCase()
    );

    if (!exists && (!maxTags || tags.length < maxTags)) {
      onChange([...tags, tag]);
    }

    setInputValue('');
    setShowSuggestions(false);
  };

  const removeTag = (index: number) => {
    onChange(tags.filter((_, i) => i !== index));
  };

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 6,
        padding: '8px 10px',
        background: 'rgba(255, 255, 255, 0.03)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: 'var(--sn-radius-md, 8px)',
        minHeight: 40,
        position: 'relative',
      }}
      onClick={() => inputRef.current?.focus()}
    >
      {/* Existing tags */}
      {tags.map((tag, index) => (
        <ContentTagChip
          key={index}
          tag={tag}
          size="sm"
          removable
          onRemove={() => removeTag(index)}
          interactive={false}
        />
      ))}

      {/* Input */}
      {(!maxTags || tags.length < maxTags) && (
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            setShowSuggestions(true);
          }}
          onKeyDown={handleKeyDown}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
          placeholder={tags.length === 0 ? placeholder : ''}
          style={{
            flex: 1,
            minWidth: 80,
            background: 'transparent',
            border: 'none',
            outline: 'none',
            color: 'var(--sn-text-primary)',
            fontSize: 13,
          }}
        />
      )}

      {/* Suggestions dropdown */}
      {showSuggestions && filteredSuggestions.length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            marginTop: 4,
            background: 'var(--sn-bg-elevated, #1e1e42)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: 'var(--sn-radius-md, 8px)',
            boxShadow: 'var(--sn-shadow-lg)',
            zIndex: 100,
            overflow: 'hidden',
          }}
        >
          {filteredSuggestions.map((suggestion) => (
            <div
              key={suggestion.id}
              onClick={() => addTag(suggestion)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 12px',
                cursor: 'pointer',
                transition: 'background 0.1s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(139, 92, 246, 0.15)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
              }}
            >
              {suggestion.color && (
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: suggestion.color,
                  }}
                />
              )}
              <span style={{ fontSize: 13, color: 'var(--sn-text-primary)' }}>
                {suggestion.path || suggestion.name}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ContentTagChip;
