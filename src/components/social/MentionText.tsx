/**
 * StickerNest v2 - Mention Text Component
 * Renders text with @mentions as clickable profile links
 */

import React, { useState, useEffect, CSSProperties, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  extractMentions,
  resolveMentions,
  segmentTextWithResolvedMentions,
  ResolvedMention,
  MentionSegment,
} from '../../utils/mentions';

// ============================================
// Types
// ============================================

export interface MentionTextProps {
  /** The text content to render */
  text: string;
  /** Custom click handler for mentions (overrides default navigation) */
  onMentionClick?: (username: string, userId: string | null) => void;
  /** Custom styling for mention links */
  mentionStyle?: CSSProperties;
  /** Custom styling for the container */
  style?: CSSProperties;
  /** Additional class name */
  className?: string;
  /** Whether to show tooltip on hover */
  showTooltip?: boolean;
}

// ============================================
// Styles
// ============================================

const styles: Record<string, CSSProperties> = {
  container: {
    display: 'inline',
  },
  mention: {
    color: '#6366f1',
    fontWeight: 500,
    cursor: 'pointer',
    textDecoration: 'none',
    transition: 'color 0.15s ease',
  },
  mentionHover: {
    color: '#818cf8',
    textDecoration: 'underline',
  },
  mentionInvalid: {
    color: 'rgba(255, 255, 255, 0.5)',
    cursor: 'default',
  },
  tooltip: {
    position: 'absolute',
    bottom: '100%',
    left: '50%',
    transform: 'translateX(-50%)',
    marginBottom: '4px',
    padding: '6px 10px',
    backgroundColor: '#1a1a2e',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '6px',
    fontSize: '12px',
    color: '#ffffff',
    whiteSpace: 'nowrap',
    zIndex: 1000,
    pointerEvents: 'none',
  },
};

// ============================================
// Components
// ============================================

interface MentionLinkProps {
  mention: ResolvedMention;
  onClick?: (username: string, userId: string | null) => void;
  style?: CSSProperties;
  showTooltip?: boolean;
}

function MentionLink({
  mention,
  onClick,
  style,
  showTooltip = false,
}: MentionLinkProps): React.ReactElement {
  const navigate = useNavigate();
  const [isHovered, setIsHovered] = useState(false);

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (onClick) {
      onClick(mention.username, mention.userId);
    } else if (mention.exists) {
      navigate(`/profile/${mention.username}`);
    }
  };

  const linkStyle: CSSProperties = {
    ...styles.mention,
    ...(isHovered ? styles.mentionHover : {}),
    ...(!mention.exists ? styles.mentionInvalid : {}),
    ...style,
  };

  return (
    <span
      style={{ position: 'relative', display: 'inline-block' }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <span
        onClick={mention.exists ? handleClick : undefined}
        style={linkStyle}
        role={mention.exists ? 'link' : undefined}
        tabIndex={mention.exists ? 0 : undefined}
        onKeyDown={(e) => {
          if (mention.exists && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            handleClick(e as unknown as React.MouseEvent);
          }
        }}
        aria-label={
          mention.exists
            ? `View ${mention.displayName || mention.username}'s profile`
            : `Unknown user @${mention.username}`
        }
      >
        {mention.raw}
      </span>

      {/* Tooltip */}
      {showTooltip && isHovered && mention.exists && (
        <span style={styles.tooltip}>
          {mention.displayName || `@${mention.username}`}
        </span>
      )}
    </span>
  );
}

// ============================================
// Main Component
// ============================================

export function MentionText({
  text,
  onMentionClick,
  mentionStyle,
  style,
  className,
  showTooltip = true,
}: MentionTextProps): React.ReactElement {
  const [resolved, setResolved] = useState<ResolvedMention[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Check if text has mentions
  const hasMentions = useMemo(() => {
    return extractMentions(text).length > 0;
  }, [text]);

  // Resolve mentions
  useEffect(() => {
    if (!hasMentions) {
      setResolved([]);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    resolveMentions(text).then((result) => {
      if (!cancelled) {
        setResolved(result);
        setIsLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [text, hasMentions]);

  // No mentions - render plain text
  if (!hasMentions) {
    return (
      <span style={style} className={className}>
        {text}
      </span>
    );
  }

  // Still loading - render plain text
  if (isLoading) {
    return (
      <span style={style} className={className}>
        {text}
      </span>
    );
  }

  // Segment text and render
  const segments = segmentTextWithResolvedMentions(text, resolved);

  return (
    <span style={{ ...styles.container, ...style }} className={className}>
      {segments.map((segment, index) => {
        if (segment.type === 'text') {
          return <span key={index}>{segment.content}</span>;
        }

        if (segment.type === 'mention' && segment.mention) {
          return (
            <MentionLink
              key={index}
              mention={segment.mention}
              onClick={onMentionClick}
              style={mentionStyle}
              showTooltip={showTooltip}
            />
          );
        }

        return null;
      })}
    </span>
  );
}

// ============================================
// Simple version without resolution
// ============================================

export interface SimpleMentionTextProps {
  text: string;
  onMentionClick?: (username: string) => void;
  mentionStyle?: CSSProperties;
  style?: CSSProperties;
  className?: string;
}

/**
 * Simpler version that just highlights mentions without resolving them
 * Use this for performance when you don't need to verify users exist
 */
export function SimpleMentionText({
  text,
  onMentionClick,
  mentionStyle,
  style,
  className,
}: SimpleMentionTextProps): React.ReactElement {
  const navigate = useNavigate();
  const mentions = useMemo(() => extractMentions(text), [text]);

  if (mentions.length === 0) {
    return (
      <span style={style} className={className}>
        {text}
      </span>
    );
  }

  // Build segments
  const segments: { type: 'text' | 'mention'; content: string; username?: string }[] = [];
  let lastIndex = 0;

  for (const mention of mentions) {
    if (mention.startIndex > lastIndex) {
      segments.push({
        type: 'text',
        content: text.slice(lastIndex, mention.startIndex),
      });
    }

    segments.push({
      type: 'mention',
      content: mention.raw,
      username: mention.username,
    });

    lastIndex = mention.endIndex;
  }

  if (lastIndex < text.length) {
    segments.push({
      type: 'text',
      content: text.slice(lastIndex),
    });
  }

  const handleClick = (username: string) => {
    if (onMentionClick) {
      onMentionClick(username);
    } else {
      navigate(`/profile/${username}`);
    }
  };

  return (
    <span style={style} className={className}>
      {segments.map((segment, index) => {
        if (segment.type === 'text') {
          return <span key={index}>{segment.content}</span>;
        }

        return (
          <span
            key={index}
            onClick={() => handleClick(segment.username!)}
            style={{ ...styles.mention, ...mentionStyle, cursor: 'pointer' }}
            role="link"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleClick(segment.username!);
              }
            }}
          >
            {segment.content}
          </span>
        );
      })}
    </span>
  );
}

export default MentionText;
