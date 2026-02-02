/**
 * StickerNest v2 - Search Bar Component
 * ======================================
 *
 * Search input with debounced search, filter tabs, and loading state.
 * Phase 3 of the Social Features Roadmap.
 *
 * ## Features
 *
 * - Debounced search input (300ms)
 * - Filter tabs (All, Canvases, Users, Widgets)
 * - Loading state indicator
 * - Search suggestions/autocomplete
 * - Recent searches
 * - Keyboard navigation
 */

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import {
  useSearchStore,
  useActiveFilter,
  useSearchLoading,
  useSearchSuggestions,
  useRecentSearches,
  type SearchFilter,
} from '../../state/useSearchStore';

// ============================================
// Types
// ============================================

interface SearchBarProps {
  /** Placeholder text */
  placeholder?: string;
  /** Auto-focus on mount */
  autoFocus?: boolean;
  /** Show filter tabs */
  showFilters?: boolean;
  /** Compact mode (smaller) */
  compact?: boolean;
  /** Callback when search is performed */
  onSearch?: (query: string) => void;
  /** Initial query */
  initialQuery?: string;
  /** Additional class name */
  className?: string;
}

const FILTER_TABS: { value: SearchFilter; label: string; icon?: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'canvases', label: 'Canvases', icon: 'canvas' },
  { value: 'users', label: 'Users', icon: 'users' },
  { value: 'widgets', label: 'Widgets', icon: 'component' },
];

// ============================================
// Component
// ============================================

export const SearchBar: React.FC<SearchBarProps> = ({
  placeholder = 'Search canvases, users, widgets...',
  autoFocus = false,
  showFilters = true,
  compact = false,
  onSearch,
  initialQuery = '',
  className = '',
}) => {
  const [inputValue, setInputValue] = useState(initialQuery);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(-1);

  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<NodeJS.Timeout>();

  // Store state
  const activeFilter = useActiveFilter();
  const isLoading = useSearchLoading();
  const suggestions = useSearchSuggestions();
  const recentSearches = useRecentSearches();

  // Store actions
  const { search, setFilter, fetchSuggestions, clearSuggestions, setQuery } = useSearchStore();

  // Debounced search
  const debouncedSearch = useCallback(
    (value: string) => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }

      debounceRef.current = setTimeout(() => {
        if (value.trim()) {
          search(value);
          fetchSuggestions(value);
          onSearch?.(value);
        }
      }, 300);
    },
    [search, fetchSuggestions, onSearch]
  );

  // Handle input change
  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setInputValue(value);
      setQuery(value);

      if (value.trim().length >= 2) {
        debouncedSearch(value);
        setShowSuggestions(true);
      } else {
        clearSuggestions();
        setShowSuggestions(false);
      }
    },
    [debouncedSearch, setQuery, clearSuggestions]
  );

  // Handle form submit
  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (inputValue.trim()) {
        search(inputValue);
        onSearch?.(inputValue);
        setShowSuggestions(false);
      }
    },
    [inputValue, search, onSearch]
  );

  // Handle suggestion click
  const handleSuggestionClick = useCallback(
    (suggestion: string) => {
      setInputValue(suggestion);
      search(suggestion);
      onSearch?.(suggestion);
      setShowSuggestions(false);
    },
    [search, onSearch]
  );

  // Handle filter change
  const handleFilterChange = useCallback(
    (filter: SearchFilter) => {
      setFilter(filter);
    },
    [setFilter]
  );

  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const items = showSuggestions && suggestions.length > 0 ? suggestions : recentSearches;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedSuggestionIndex((prev) =>
          Math.min(prev + 1, items.length - 1)
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedSuggestionIndex((prev) => Math.max(prev - 1, -1));
      } else if (e.key === 'Enter' && selectedSuggestionIndex >= 0) {
        e.preventDefault();
        handleSuggestionClick(items[selectedSuggestionIndex]);
      } else if (e.key === 'Escape') {
        setShowSuggestions(false);
        setSelectedSuggestionIndex(-1);
      }
    },
    [suggestions, recentSearches, selectedSuggestionIndex, showSuggestions, handleSuggestionClick]
  );

  // Handle focus
  const handleFocus = useCallback(() => {
    if (inputValue.length >= 2 || recentSearches.length > 0) {
      setShowSuggestions(true);
    }
  }, [inputValue, recentSearches]);

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reset suggestion index when suggestions change
  useEffect(() => {
    setSelectedSuggestionIndex(-1);
  }, [suggestions]);

  const showDropdown =
    showSuggestions &&
    (suggestions.length > 0 || (recentSearches.length > 0 && !inputValue));

  return (
    <div className={className} style={styles.container}>
      {/* Search Input */}
      <form onSubmit={handleSubmit} style={styles.form}>
        <div
          style={{
            ...styles.inputContainer,
            ...(compact ? styles.inputContainerCompact : {}),
          }}
        >
          <SNIcon name="search" size={compact ? 14 : 16} color="#64748b" />
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onFocus={handleFocus}
            placeholder={placeholder}
            autoFocus={autoFocus}
            style={{
              ...styles.input,
              ...(compact ? styles.inputCompact : {}),
            }}
          />
          {isLoading && <div style={styles.spinner} />}
          {inputValue && !isLoading && (
            <button
              type="button"
              onClick={() => {
                setInputValue('');
                setQuery('');
                clearSuggestions();
                inputRef.current?.focus();
              }}
              style={styles.clearButton}
              aria-label="Clear search"
            >
              <SNIcon name="x" size={14} color="#64748b" />
            </button>
          )}
        </div>
      </form>

      {/* Filter Tabs */}
      {showFilters && (
        <div style={styles.filterTabs}>
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => handleFilterChange(tab.value)}
              style={{
                ...styles.filterTab,
                ...(activeFilter === tab.value ? styles.filterTabActive : {}),
              }}
              aria-selected={activeFilter === tab.value}
            >
              {tab.icon && (
                <SNIcon
                  name={tab.icon}
                  size={14}
                  color={activeFilter === tab.value ? '#8b5cf6' : '#64748b'}
                />
              )}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Suggestions Dropdown */}
      {showDropdown && (
        <div ref={suggestionsRef} style={styles.suggestions}>
          {!inputValue && recentSearches.length > 0 && (
            <>
              <div style={styles.suggestionHeader}>
                <span>Recent Searches</span>
                <button
                  onClick={() => useSearchStore.getState().clearRecentSearches()}
                  style={styles.clearRecentButton}
                >
                  Clear
                </button>
              </div>
              {recentSearches.map((recent, index) => (
                <button
                  key={recent}
                  onClick={() => handleSuggestionClick(recent)}
                  style={{
                    ...styles.suggestionItem,
                    ...(index === selectedSuggestionIndex
                      ? styles.suggestionItemActive
                      : {}),
                  }}
                  onMouseEnter={() => setSelectedSuggestionIndex(index)}
                >
                  <SNIcon name="clock" size={14} color="#64748b" />
                  <span>{recent}</span>
                </button>
              ))}
            </>
          )}

          {inputValue && suggestions.length > 0 && (
            <>
              <div style={styles.suggestionHeader}>
                <span>Suggestions</span>
              </div>
              {suggestions.map((suggestion, index) => (
                <button
                  key={suggestion}
                  onClick={() => handleSuggestionClick(suggestion)}
                  style={{
                    ...styles.suggestionItem,
                    ...(index === selectedSuggestionIndex
                      ? styles.suggestionItemActive
                      : {}),
                  }}
                  onMouseEnter={() => setSelectedSuggestionIndex(index)}
                >
                  <SNIcon name="search" size={14} color="#64748b" />
                  <span
                    dangerouslySetInnerHTML={{
                      __html: highlightMatch(suggestion, inputValue),
                    }}
                  />
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================
// Helpers
// ============================================

function highlightMatch(text: string, query: string): string {
  if (!query) return text;
  const regex = new RegExp(`(${escapeRegex(query)})`, 'gi');
  return text.replace(regex, '<mark style="background: rgba(139, 92, 246, 0.3); color: inherit;">$1</mark>');
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'relative',
    width: '100%',
  },
  form: {
    width: '100%',
  },
  inputContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '12px 16px',
    background: 'rgba(15, 15, 25, 0.6)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 12,
    transition: 'all 0.15s',
  },
  inputContainerCompact: {
    padding: '8px 12px',
    gap: 8,
  },
  input: {
    flex: 1,
    background: 'none',
    border: 'none',
    outline: 'none',
    color: '#f1f5f9',
    fontSize: 14,
    fontFamily: 'inherit',
    minWidth: 0,
  },
  inputCompact: {
    fontSize: 13,
  },
  spinner: {
    width: 16,
    height: 16,
    border: '2px solid rgba(139, 92, 246, 0.2)',
    borderTopColor: '#8b5cf6',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
    flexShrink: 0,
  },
  clearButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 20,
    height: 20,
    padding: 0,
    background: 'rgba(100, 116, 139, 0.2)',
    border: 'none',
    borderRadius: 4,
    cursor: 'pointer',
    flexShrink: 0,
    transition: 'background 0.15s',
  },
  filterTabs: {
    display: 'flex',
    gap: 4,
    marginTop: 12,
    padding: '0 4px',
    overflowX: 'auto',
  },
  filterTab: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 14px',
    background: 'transparent',
    border: '1px solid rgba(139, 92, 246, 0.1)',
    borderRadius: 8,
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: 500,
    fontFamily: 'inherit',
    cursor: 'pointer',
    transition: 'all 0.15s',
    whiteSpace: 'nowrap',
  },
  filterTabActive: {
    background: 'rgba(139, 92, 246, 0.15)',
    borderColor: 'rgba(139, 92, 246, 0.3)',
    color: '#8b5cf6',
  },
  suggestions: {
    position: 'absolute',
    top: 'calc(100% + 8px)',
    left: 0,
    right: 0,
    maxHeight: 320,
    background: 'rgba(30, 30, 46, 0.98)',
    backdropFilter: 'blur(20px)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 12,
    overflow: 'auto',
    zIndex: 1000,
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
  },
  suggestionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 14px',
    fontSize: 11,
    fontWeight: 600,
    textTransform: 'uppercase',
    color: '#64748b',
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
  },
  clearRecentButton: {
    padding: '2px 6px',
    background: 'transparent',
    border: 'none',
    color: '#8b5cf6',
    fontSize: 11,
    fontWeight: 500,
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  suggestionItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    padding: '10px 14px',
    background: 'none',
    border: 'none',
    borderBottom: '1px solid rgba(139, 92, 246, 0.05)',
    textAlign: 'left',
    color: '#e2e8f0',
    fontSize: 13,
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'background 0.15s',
  },
  suggestionItemActive: {
    background: 'rgba(139, 92, 246, 0.1)',
  },
};

// Inject keyframe animation
if (typeof document !== 'undefined') {
  const styleSheet = document.createElement('style');
  styleSheet.textContent = `
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
  `;
  if (!document.querySelector('[data-search-bar-styles]')) {
    styleSheet.setAttribute('data-search-bar-styles', '');
    document.head.appendChild(styleSheet);
  }
}

export default SearchBar;
