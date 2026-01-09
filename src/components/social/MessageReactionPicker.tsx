/**
 * StickerNest v2 - Message Reaction Picker
 * Emoji reaction picker for chat messages
 */

import React, { useState, useRef, useEffect, CSSProperties } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';

// ============================================
// Types
// ============================================

export interface ReactionCount {
  emoji: string;
  count: number;
  userIds: string[];
  hasReacted?: boolean;
}

interface MessageReactionPickerProps {
  /** Existing reactions on the message */
  reactions?: ReactionCount[];
  /** Current user ID */
  currentUserId?: string;
  /** Callback when reaction is added */
  onReact: (emoji: string) => void;
  /** Callback when reaction is removed */
  onRemoveReaction: (emoji: string) => void;
  /** Position of the picker */
  position?: 'top' | 'bottom' | 'left' | 'right';
  /** Whether picker is open */
  isOpen?: boolean;
  /** Callback when picker should close */
  onClose?: () => void;
  /** Compact mode (inline reactions only) */
  compact?: boolean;
}

// ============================================
// Emoji Data
// ============================================

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🎉'];

const EMOJI_CATEGORIES = [
  {
    name: 'Smileys',
    emojis: ['😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊', '😇', '🙂', '😉', '😍', '🥰', '😘', '😋', '😜', '🤪', '😎', '🤩', '🥳'],
  },
  {
    name: 'Gestures',
    emojis: ['👍', '👎', '👏', '🙌', '🤝', '🙏', '✌️', '🤞', '🤟', '🤘', '👌', '🤌', '👋', '💪', '🫶'],
  },
  {
    name: 'Hearts',
    emojis: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🤎', '🖤', '🤍', '💖', '💗', '💓', '💕', '💞', '💘'],
  },
  {
    name: 'Reactions',
    emojis: ['🎉', '🔥', '⭐', '✨', '💯', '💥', '💫', '🌟', '🎊', '🎁', '🏆', '👀', '💡', '🚀', '💎'],
  },
  {
    name: 'Faces',
    emojis: ['😮', '😲', '😳', '🤔', '🤨', '😐', '😑', '😶', '🙄', '😏', '😢', '😭', '😤', '😡', '🤯'],
  },
];

// ============================================
// Component
// ============================================

export const MessageReactionPicker: React.FC<MessageReactionPickerProps> = ({
  reactions = [],
  currentUserId,
  onReact,
  onRemoveReaction,
  position = 'top',
  isOpen = false,
  onClose,
  compact = false,
}) => {
  const [showPicker, setShowPicker] = useState(isOpen);
  const [activeCategory, setActiveCategory] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const pickerRef = useRef<HTMLDivElement>(null);

  // Sync with controlled state
  useEffect(() => {
    setShowPicker(isOpen);
  }, [isOpen]);

  // Close on click outside
  useEffect(() => {
    if (!showPicker) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setShowPicker(false);
        onClose?.();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showPicker, onClose]);

  // Handle reaction click
  const handleReactionClick = (emoji: string) => {
    const existingReaction = reactions.find((r) => r.emoji === emoji);
    const hasReacted = existingReaction?.userIds.includes(currentUserId || '') || existingReaction?.hasReacted;

    if (hasReacted) {
      onRemoveReaction(emoji);
    } else {
      onReact(emoji);
    }

    setShowPicker(false);
    onClose?.();
  };

  // Get position styles
  const getPositionStyles = (): CSSProperties => {
    switch (position) {
      case 'bottom':
        return { top: '100%', left: '50%', transform: 'translateX(-50%)', marginTop: 8 };
      case 'left':
        return { right: '100%', top: '50%', transform: 'translateY(-50%)', marginRight: 8 };
      case 'right':
        return { left: '100%', top: '50%', transform: 'translateY(-50%)', marginLeft: 8 };
      default: // top
        return { bottom: '100%', left: '50%', transform: 'translateX(-50%)', marginBottom: 8 };
    }
  };

  return (
    <div style={styles.container} ref={pickerRef}>
      {/* Existing Reactions Display */}
      {reactions.length > 0 && (
        <div style={styles.reactionsDisplay}>
          {reactions.map((reaction) => {
            const hasReacted = reaction.userIds.includes(currentUserId || '') || reaction.hasReacted;
            return (
              <button
                key={reaction.emoji}
                style={{
                  ...styles.reactionBadge,
                  ...(hasReacted ? styles.reactionBadgeActive : {}),
                }}
                onClick={() => handleReactionClick(reaction.emoji)}
                title={`${reaction.count} reaction${reaction.count > 1 ? 's' : ''}`}
              >
                <span style={styles.reactionEmoji}>{reaction.emoji}</span>
                {reaction.count > 1 && (
                  <span style={styles.reactionCount}>{reaction.count}</span>
                )}
              </button>
            );
          })}

          {/* Add reaction button */}
          {!compact && (
            <button
              style={styles.addReactionButton}
              onClick={() => setShowPicker(!showPicker)}
              aria-label="Add reaction"
            >
              <SNIcon name="plus" size={12} color="#64748b" />
            </button>
          )}
        </div>
      )}

      {/* Picker Trigger (when no reactions) */}
      {reactions.length === 0 && !compact && (
        <button
          style={styles.triggerButton}
          onClick={() => setShowPicker(!showPicker)}
          aria-label="Add reaction"
        >
          <SNIcon name="smile" size={16} color="#64748b" />
        </button>
      )}

      {/* Picker Panel */}
      {showPicker && (
        <div style={{ ...styles.picker, ...getPositionStyles() }}>
          {/* Quick Reactions */}
          <div style={styles.quickReactions}>
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                style={styles.quickReactionButton}
                onClick={() => handleReactionClick(emoji)}
              >
                {emoji}
              </button>
            ))}
          </div>

          {/* Divider */}
          <div style={styles.divider} />

          {/* Search */}
          <div style={styles.searchContainer}>
            <SNIcon name="search" size={14} color="#64748b" />
            <input
              type="text"
              placeholder="Search emoji..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={styles.searchInput}
            />
          </div>

          {/* Categories */}
          <div style={styles.categories}>
            {EMOJI_CATEGORIES.map((cat, index) => (
              <button
                key={cat.name}
                style={{
                  ...styles.categoryButton,
                  ...(activeCategory === index ? styles.categoryButtonActive : {}),
                }}
                onClick={() => setActiveCategory(index)}
                title={cat.name}
              >
                {cat.emojis[0]}
              </button>
            ))}
          </div>

          {/* Emoji Grid */}
          <div style={styles.emojiGrid}>
            {(searchQuery
              ? EMOJI_CATEGORIES.flatMap((c) => c.emojis).filter((e) =>
                  e.toLowerCase().includes(searchQuery.toLowerCase())
                )
              : EMOJI_CATEGORIES[activeCategory].emojis
            ).map((emoji) => (
              <button
                key={emoji}
                style={styles.emojiButton}
                onClick={() => handleReactionClick(emoji)}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================
// Inline Reactions Component (for message display)
// ============================================

interface InlineReactionsProps {
  reactions: ReactionCount[];
  currentUserId?: string;
  onReact: (emoji: string) => void;
  onRemoveReaction: (emoji: string) => void;
  onOpenPicker?: () => void;
}

export const InlineReactions: React.FC<InlineReactionsProps> = ({
  reactions,
  currentUserId,
  onReact,
  onRemoveReaction,
  onOpenPicker,
}) => {
  if (reactions.length === 0) {
    return null;
  }

  return (
    <div style={styles.inlineReactions}>
      {reactions.map((reaction) => {
        const hasReacted = reaction.userIds.includes(currentUserId || '') || reaction.hasReacted;
        return (
          <button
            key={reaction.emoji}
            style={{
              ...styles.inlineReactionBadge,
              ...(hasReacted ? styles.inlineReactionBadgeActive : {}),
            }}
            onClick={() => {
              if (hasReacted) {
                onRemoveReaction(reaction.emoji);
              } else {
                onReact(reaction.emoji);
              }
            }}
          >
            <span>{reaction.emoji}</span>
            {reaction.count > 0 && (
              <span style={styles.inlineReactionCount}>{reaction.count}</span>
            )}
          </button>
        );
      })}
      {onOpenPicker && (
        <button
          style={styles.inlineAddButton}
          onClick={onOpenPicker}
          aria-label="Add reaction"
        >
          <SNIcon name="plus" size={10} color="#64748b" />
        </button>
      )}
    </div>
  );
};

// ============================================
// Styles
// ============================================

const styles: Record<string, CSSProperties> = {
  container: {
    position: 'relative',
    display: 'inline-flex',
  },
  reactionsDisplay: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 4,
    alignItems: 'center',
  },
  reactionBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '4px 8px',
    background: 'rgba(15, 15, 25, 0.6)',
    border: '1px solid rgba(139, 92, 246, 0.1)',
    borderRadius: 12,
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  reactionBadgeActive: {
    background: 'rgba(139, 92, 246, 0.15)',
    borderColor: 'rgba(139, 92, 246, 0.3)',
  },
  reactionEmoji: {
    fontSize: 14,
    lineHeight: 1,
  },
  reactionCount: {
    fontSize: 11,
    color: '#94a3b8',
  },
  addReactionButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 24,
    background: 'rgba(15, 15, 25, 0.4)',
    border: '1px dashed rgba(100, 116, 139, 0.3)',
    borderRadius: '50%',
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  triggerButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    background: 'none',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer',
    opacity: 0.7,
    transition: 'opacity 0.15s',
  },
  picker: {
    position: 'absolute',
    width: 280,
    background: 'rgba(30, 30, 46, 0.98)',
    backdropFilter: 'blur(20px)',
    borderRadius: 14,
    border: '1px solid rgba(139, 92, 246, 0.2)',
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
    zIndex: 1000,
    overflow: 'hidden',
  },
  quickReactions: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '12px 16px',
  },
  quickReactionButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
    background: 'none',
    border: 'none',
    borderRadius: 8,
    fontSize: 20,
    cursor: 'pointer',
    transition: 'transform 0.15s, background 0.15s',
  },
  divider: {
    height: 1,
    background: 'rgba(139, 92, 246, 0.1)',
    margin: '0 16px',
  },
  searchContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '12px 16px',
  },
  searchInput: {
    flex: 1,
    background: 'none',
    border: 'none',
    color: '#f1f5f9',
    fontSize: 13,
    outline: 'none',
  },
  categories: {
    display: 'flex',
    gap: 4,
    padding: '0 12px 8px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
  },
  categoryButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    background: 'none',
    border: 'none',
    borderRadius: 6,
    fontSize: 16,
    cursor: 'pointer',
    opacity: 0.6,
    transition: 'opacity 0.15s, background 0.15s',
  },
  categoryButtonActive: {
    opacity: 1,
    background: 'rgba(139, 92, 246, 0.15)',
  },
  emojiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, 1fr)',
    gap: 2,
    padding: '12px 8px',
    maxHeight: 180,
    overflow: 'auto',
  },
  emojiButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    background: 'none',
    border: 'none',
    borderRadius: 6,
    fontSize: 18,
    cursor: 'pointer',
    transition: 'transform 0.1s, background 0.15s',
  },

  // Inline reactions
  inlineReactions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 6,
  },
  inlineReactionBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 3,
    padding: '2px 6px',
    background: 'rgba(0, 0, 0, 0.2)',
    border: 'none',
    borderRadius: 10,
    fontSize: 12,
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  inlineReactionBadgeActive: {
    background: 'rgba(139, 92, 246, 0.2)',
  },
  inlineReactionCount: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  inlineAddButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 20,
    height: 20,
    background: 'rgba(0, 0, 0, 0.2)',
    border: 'none',
    borderRadius: '50%',
    cursor: 'pointer',
  },
};

export default MessageReactionPicker;
