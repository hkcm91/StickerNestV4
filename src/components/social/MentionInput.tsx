/**
 * StickerNest v2 - Mention Input Component
 * Text input with @mention autocomplete functionality
 */

import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  CSSProperties,
  KeyboardEvent,
  ChangeEvent,
} from 'react';
import { searchUsersEnhanced, EnhancedUserSearchResult } from '../../services/api/search';

// ============================================
// Types
// ============================================

export interface MentionInputProps {
  /** Current value */
  value: string;
  /** Change handler */
  onChange: (value: string) => void;
  /** Placeholder text */
  placeholder?: string;
  /** Max length */
  maxLength?: number;
  /** Whether input is disabled */
  disabled?: boolean;
  /** Multi-line textarea vs single-line input */
  multiline?: boolean;
  /** Number of rows for multiline */
  rows?: number;
  /** Called when user submits (Enter without shift in multiline, Enter in single line) */
  onSubmit?: () => void;
  /** Additional class name */
  className?: string;
  /** Additional style */
  style?: CSSProperties;
  /** Auto-focus on mount */
  autoFocus?: boolean;
  /** Input ID */
  id?: string;
  /** Aria label */
  ariaLabel?: string;
}

interface SuggestionState {
  isOpen: boolean;
  query: string;
  startIndex: number;
  results: EnhancedUserSearchResult[];
  selectedIndex: number;
  isLoading: boolean;
}

// ============================================
// Styles
// ============================================

const styles: Record<string, CSSProperties> = {
  container: {
    position: 'relative',
    width: '100%',
  },
  input: {
    width: '100%',
    backgroundColor: '#0f0f1a',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '8px',
    padding: '10px 14px',
    color: '#ffffff',
    fontSize: '14px',
    fontFamily: 'inherit',
    outline: 'none',
    transition: 'border-color 0.15s ease',
    resize: 'none',
  },
  inputFocused: {
    borderColor: 'rgba(99, 102, 241, 0.5)',
  },
  inputDisabled: {
    opacity: 0.6,
    cursor: 'not-allowed',
  },
  dropdown: {
    position: 'absolute',
    bottom: '100%',
    left: 0,
    right: 0,
    marginBottom: '4px',
    backgroundColor: '#1a1a2e',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '8px',
    boxShadow: '0 -4px 12px rgba(0, 0, 0, 0.3)',
    maxHeight: '200px',
    overflowY: 'auto',
    zIndex: 1000,
  },
  suggestionItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '10px 12px',
    cursor: 'pointer',
    transition: 'background-color 0.1s ease',
  },
  suggestionItemSelected: {
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
  },
  suggestionItemHover: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  avatar: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    backgroundColor: 'rgba(99, 102, 241, 0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#a5b4fc',
    fontSize: '14px',
    fontWeight: 600,
    flexShrink: 0,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: '50%',
    objectFit: 'cover',
  },
  userInfo: {
    flex: 1,
    minWidth: 0,
  },
  displayName: {
    color: '#ffffff',
    fontSize: '14px',
    fontWeight: 500,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  username: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: '12px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  badge: {
    fontSize: '10px',
    padding: '2px 6px',
    borderRadius: '4px',
    fontWeight: 500,
  },
  friendBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    color: '#10b981',
  },
  loadingState: {
    padding: '16px',
    textAlign: 'center',
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: '13px',
  },
  emptyState: {
    padding: '16px',
    textAlign: 'center',
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: '13px',
  },
  hint: {
    padding: '8px 12px',
    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: '11px',
  },
};

// ============================================
// Component
// ============================================

export function MentionInput({
  value,
  onChange,
  placeholder = 'Type a message...',
  maxLength,
  disabled = false,
  multiline = false,
  rows = 3,
  onSubmit,
  className,
  style,
  autoFocus = false,
  id,
  ariaLabel,
}: MentionInputProps): React.ReactElement {
  const inputRef = useRef<HTMLTextAreaElement | HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const [suggestion, setSuggestion] = useState<SuggestionState>({
    isOpen: false,
    query: '',
    startIndex: 0,
    results: [],
    selectedIndex: 0,
    isLoading: false,
  });

  // Check for @ trigger and open autocomplete
  const checkForMentionTrigger = useCallback((text: string, cursorPos: number) => {
    // Look backwards from cursor for @ symbol
    let atIndex = -1;
    for (let i = cursorPos - 1; i >= 0; i--) {
      const char = text[i];
      if (char === '@') {
        atIndex = i;
        break;
      }
      // Stop if we hit whitespace or special characters
      if (/[\s\n\r]/.test(char)) {
        break;
      }
    }

    if (atIndex === -1) {
      // No @ found, close suggestions
      setSuggestion((prev) => ({ ...prev, isOpen: false }));
      return;
    }

    // Check if @ is at start or preceded by whitespace
    const charBefore = atIndex > 0 ? text[atIndex - 1] : ' ';
    if (!/[\s\n\r]/.test(charBefore) && atIndex !== 0) {
      setSuggestion((prev) => ({ ...prev, isOpen: false }));
      return;
    }

    // Extract query after @
    const query = text.slice(atIndex + 1, cursorPos);

    // Validate query (alphanumeric and underscores only)
    if (!/^[a-zA-Z0-9_]*$/.test(query)) {
      setSuggestion((prev) => ({ ...prev, isOpen: false }));
      return;
    }

    // Open suggestions and search
    setSuggestion((prev) => ({
      ...prev,
      isOpen: true,
      query,
      startIndex: atIndex,
      selectedIndex: 0,
    }));

    // Debounced search
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (query.length >= 1) {
      setSuggestion((prev) => ({ ...prev, isLoading: true }));
      searchTimeoutRef.current = setTimeout(async () => {
        try {
          const results = await searchUsersEnhanced(query, 8);
          setSuggestion((prev) => ({
            ...prev,
            results,
            isLoading: false,
            selectedIndex: 0,
          }));
        } catch (error) {
          console.error('[MentionInput] Search failed:', error);
          setSuggestion((prev) => ({
            ...prev,
            results: [],
            isLoading: false,
          }));
        }
      }, 200);
    } else {
      setSuggestion((prev) => ({
        ...prev,
        results: [],
        isLoading: false,
      }));
    }
  }, []);

  // Handle input change
  const handleChange = useCallback(
    (e: ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => {
      const newValue = e.target.value;
      onChange(newValue);

      // Check for mention trigger
      const cursorPos = e.target.selectionStart || 0;
      checkForMentionTrigger(newValue, cursorPos);
    },
    [onChange, checkForMentionTrigger]
  );

  // Handle selection change (e.g., arrow keys, clicking)
  const handleSelect = useCallback(() => {
    if (!inputRef.current) return;
    const cursorPos = inputRef.current.selectionStart || 0;
    checkForMentionTrigger(value, cursorPos);
  }, [value, checkForMentionTrigger]);

  // Insert selected mention
  const insertMention = useCallback(
    (user: EnhancedUserSearchResult) => {
      const beforeMention = value.slice(0, suggestion.startIndex);
      const afterMention = value.slice(
        suggestion.startIndex + 1 + suggestion.query.length
      );
      const newValue = `${beforeMention}@${user.username} ${afterMention}`;

      onChange(newValue);
      setSuggestion((prev) => ({ ...prev, isOpen: false, results: [] }));

      // Focus and set cursor after mention
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          const newCursorPos = beforeMention.length + user.username.length + 2;
          inputRef.current.setSelectionRange(newCursorPos, newCursorPos);
        }
      }, 0);
    },
    [value, suggestion.startIndex, suggestion.query, onChange]
  );

  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
      if (suggestion.isOpen && suggestion.results.length > 0) {
        switch (e.key) {
          case 'ArrowDown':
            e.preventDefault();
            setSuggestion((prev) => ({
              ...prev,
              selectedIndex: Math.min(
                prev.selectedIndex + 1,
                prev.results.length - 1
              ),
            }));
            return;

          case 'ArrowUp':
            e.preventDefault();
            setSuggestion((prev) => ({
              ...prev,
              selectedIndex: Math.max(prev.selectedIndex - 1, 0),
            }));
            return;

          case 'Enter':
          case 'Tab':
            e.preventDefault();
            insertMention(suggestion.results[suggestion.selectedIndex]);
            return;

          case 'Escape':
            e.preventDefault();
            setSuggestion((prev) => ({ ...prev, isOpen: false }));
            return;
        }
      }

      // Handle submit
      if (e.key === 'Enter') {
        if (multiline && !e.shiftKey) {
          // In multiline, Enter without Shift submits
        } else if (!multiline) {
          e.preventDefault();
          onSubmit?.();
        }
      }
    },
    [suggestion, insertMention, multiline, onSubmit]
  );

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  // Get initials for avatar
  const getInitials = (user: EnhancedUserSearchResult): string => {
    const name = user.displayName || user.username || '?';
    return name.charAt(0).toUpperCase();
  };

  // Render suggestion item
  const renderSuggestion = (user: EnhancedUserSearchResult, index: number) => {
    const isSelected = index === suggestion.selectedIndex;
    const isHovered = index === hoveredIndex;

    return (
      <div
        key={user.id}
        style={{
          ...styles.suggestionItem,
          ...(isSelected ? styles.suggestionItemSelected : {}),
          ...(isHovered && !isSelected ? styles.suggestionItemHover : {}),
        }}
        onClick={() => insertMention(user)}
        onMouseEnter={() => setHoveredIndex(index)}
        onMouseLeave={() => setHoveredIndex(null)}
        role="option"
        aria-selected={isSelected}
      >
        <div style={styles.avatar}>
          {user.avatarUrl ? (
            <img src={user.avatarUrl} alt="" style={styles.avatarImage as CSSProperties} />
          ) : (
            getInitials(user)
          )}
        </div>
        <div style={styles.userInfo}>
          <div style={styles.displayName}>
            {user.displayName || user.username}
          </div>
          <div style={styles.username}>@{user.username}</div>
        </div>
        {user.isFriend && (
          <span style={{ ...styles.badge, ...styles.friendBadge }}>Friend</span>
        )}
      </div>
    );
  };

  const inputStyle: CSSProperties = {
    ...styles.input,
    ...(isFocused ? styles.inputFocused : {}),
    ...(disabled ? styles.inputDisabled : {}),
    ...style,
  };

  const InputComponent = multiline ? 'textarea' : 'input';

  return (
    <div style={styles.container} className={className}>
      {/* Suggestions dropdown */}
      {suggestion.isOpen && (
        <div
          ref={dropdownRef}
          style={styles.dropdown}
          role="listbox"
          aria-label="User suggestions"
        >
          {suggestion.isLoading ? (
            <div style={styles.loadingState}>Searching...</div>
          ) : suggestion.results.length === 0 ? (
            suggestion.query.length > 0 ? (
              <div style={styles.emptyState}>No users found</div>
            ) : (
              <div style={styles.emptyState}>Type to search users</div>
            )
          ) : (
            suggestion.results.map(renderSuggestion)
          )}
          <div style={styles.hint}>
            Use ↑↓ to navigate, Enter to select, Esc to close
          </div>
        </div>
      )}

      {/* Input */}
      <InputComponent
        ref={inputRef as React.Ref<HTMLTextAreaElement & HTMLInputElement>}
        id={id}
        value={value}
        onChange={handleChange}
        onSelect={handleSelect}
        onKeyDown={handleKeyDown}
        onFocus={() => setIsFocused(true)}
        onBlur={() => {
          setIsFocused(false);
          // Delay closing to allow click on suggestion
          setTimeout(() => {
            setSuggestion((prev) => ({ ...prev, isOpen: false }));
          }, 200);
        }}
        placeholder={placeholder}
        maxLength={maxLength}
        disabled={disabled}
        rows={multiline ? rows : undefined}
        autoFocus={autoFocus}
        style={inputStyle}
        aria-label={ariaLabel || placeholder}
        aria-expanded={suggestion.isOpen}
        aria-haspopup="listbox"
        aria-autocomplete="list"
      />
    </div>
  );
}

export default MentionInput;
