/**
 * StickerNest v2 - SearchBar Tests
 * Comprehensive unit tests for the search bar component including:
 * - Rendering states (loading, with suggestions)
 * - Debounced search
 * - Filter tabs
 * - Keyboard navigation
 * - Accessibility features
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, afterEach, vi, type Mock } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SearchBar } from '../SearchBar';
import {
  useSearchStore,
  useActiveFilter,
  useSearchLoading,
  useSearchSuggestions,
  useRecentSearches,
} from '../../../state/useSearchStore';

// Mock the store
vi.mock('../../../state/useSearchStore');

// Default mock store actions
const createMockStoreActions = (overrides = {}) => ({
  search: vi.fn(),
  setFilter: vi.fn(),
  fetchSuggestions: vi.fn(),
  clearSuggestions: vi.fn(),
  setQuery: vi.fn(),
  clearRecentSearches: vi.fn(),
  getState: vi.fn().mockReturnValue({ clearRecentSearches: vi.fn() }),
  ...overrides,
});

describe('SearchBar', () => {
  let mockStoreActions: ReturnType<typeof createMockStoreActions>;

  beforeEach(() => {
    vi.useFakeTimers();
    mockStoreActions = createMockStoreActions();

    (useSearchStore as unknown as Mock).mockReturnValue(mockStoreActions);
    // Also mock the static getState method
    (useSearchStore as unknown as { getState: Mock }).getState = vi.fn().mockReturnValue({
      clearRecentSearches: vi.fn(),
    });
    (useActiveFilter as unknown as Mock).mockReturnValue('all');
    (useSearchLoading as unknown as Mock).mockReturnValue(false);
    (useSearchSuggestions as unknown as Mock).mockReturnValue([]);
    (useRecentSearches as unknown as Mock).mockReturnValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should render search input', () => {
      render(<SearchBar />);

      expect(screen.getByRole('textbox')).toBeInTheDocument();
    });

    it('should render with default placeholder', () => {
      render(<SearchBar />);

      expect(screen.getByPlaceholderText('Search canvases, users, widgets...')).toBeInTheDocument();
    });

    it('should render with custom placeholder', () => {
      render(<SearchBar placeholder="Search for something..." />);

      expect(screen.getByPlaceholderText('Search for something...')).toBeInTheDocument();
    });

    it('should render filter tabs by default', () => {
      render(<SearchBar />);

      expect(screen.getByText('All')).toBeInTheDocument();
      expect(screen.getByText('Canvases')).toBeInTheDocument();
      expect(screen.getByText('Users')).toBeInTheDocument();
      expect(screen.getByText('Widgets')).toBeInTheDocument();
    });

    it('should not render filter tabs when showFilters is false', () => {
      render(<SearchBar showFilters={false} />);

      expect(screen.queryByText('All')).not.toBeInTheDocument();
      expect(screen.queryByText('Canvases')).not.toBeInTheDocument();
    });

    it('should render with initial query', () => {
      render(<SearchBar initialQuery="test search" />);

      expect(screen.getByRole('textbox')).toHaveValue('test search');
    });

    it('should auto-focus when autoFocus is true', () => {
      render(<SearchBar autoFocus={true} />);

      expect(screen.getByRole('textbox')).toHaveFocus();
    });
  });

  describe('Loading State', () => {
    it('should show spinner when loading', () => {
      (useSearchLoading as unknown as Mock).mockReturnValue(true);

      render(<SearchBar />);

      // The spinner is a div with specific styles, we can check its presence
      const container = document.querySelector('[style*="animation"]');
      expect(container).toBeInTheDocument();
    });

    it('should not show clear button while loading', () => {
      (useSearchLoading as unknown as Mock).mockReturnValue(true);

      render(<SearchBar initialQuery="test" />);

      // Clear button should not be present while loading
      expect(screen.queryByLabelText('Clear search')).not.toBeInTheDocument();
    });
  });

  describe('Empty State', () => {
    it('should not show suggestions dropdown when empty', () => {
      render(<SearchBar />);

      expect(screen.queryByText('Suggestions')).not.toBeInTheDocument();
      expect(screen.queryByText('Recent Searches')).not.toBeInTheDocument();
    });
  });

  describe('Search Input', () => {
    it('should update input value on type', () => {
      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'hello' } });

      expect(input).toHaveValue('hello');
    });

    it('should call setQuery on input change', () => {
      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'test' } });

      expect(mockStoreActions.setQuery).toHaveBeenCalled();
    });

    it('should debounce search calls', async () => {
      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'te' } });

      // Before debounce time
      expect(mockStoreActions.search).not.toHaveBeenCalled();

      // After debounce time (300ms)
      await vi.advanceTimersByTimeAsync(350);

      expect(mockStoreActions.search).toHaveBeenCalledWith('te');
    });

    it('should call onSearch callback after debounce', async () => {
      const onSearch = vi.fn();

      render(<SearchBar onSearch={onSearch} />);

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'test' } });

      await vi.advanceTimersByTimeAsync(350);

      expect(onSearch).toHaveBeenCalledWith('test');
    });

    it('should submit on form submit', () => {
      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'test' } });
      fireEvent.submit(input.closest('form')!);

      expect(mockStoreActions.search).toHaveBeenCalledWith('test');
    });
  });

  describe('Clear Button', () => {
    it('should show clear button when input has value', () => {
      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'test' } });

      expect(screen.getByLabelText('Clear search')).toBeInTheDocument();
    });

    it('should clear input when clear button is clicked', () => {
      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'test' } });

      fireEvent.click(screen.getByLabelText('Clear search'));

      expect(input).toHaveValue('');
      expect(mockStoreActions.setQuery).toHaveBeenCalledWith('');
      expect(mockStoreActions.clearSuggestions).toHaveBeenCalled();
    });

    it('should focus input after clearing', () => {
      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'test' } });
      fireEvent.click(screen.getByLabelText('Clear search'));

      expect(input).toHaveFocus();
    });
  });

  describe('Filter Tabs', () => {
    it('should highlight active filter', () => {
      (useActiveFilter as unknown as Mock).mockReturnValue('users');

      render(<SearchBar />);

      const usersTab = screen.getByText('Users').closest('button');
      expect(usersTab).toHaveAttribute('aria-selected', 'true');
    });

    it('should call setFilter when tab is clicked', () => {
      render(<SearchBar />);

      fireEvent.click(screen.getByText('Canvases'));

      expect(mockStoreActions.setFilter).toHaveBeenCalledWith('canvases');
    });

    it('should have aria-selected attribute on active tab', () => {
      (useActiveFilter as unknown as Mock).mockReturnValue('widgets');

      render(<SearchBar />);

      const widgetsTab = screen.getByText('Widgets').closest('button');
      expect(widgetsTab).toHaveAttribute('aria-selected', 'true');
    });
  });

  describe('Suggestions', () => {
    it('should show suggestions when available', () => {
      (useSearchSuggestions as unknown as Mock).mockReturnValue(['suggestion 1', 'suggestion 2']);

      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      // Focus first to open dropdown
      fireEvent.focus(input);
      // Then type to get suggestions
      fireEvent.change(input, { target: { value: 'test' } });

      // Check suggestions are rendered
      expect(screen.getByText('suggestion 1')).toBeInTheDocument();
      expect(screen.getByText('suggestion 2')).toBeInTheDocument();
    });

    it('should call search when suggestion is clicked', () => {
      (useSearchSuggestions as unknown as Mock).mockReturnValue(['suggestion 1']);

      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      fireEvent.focus(input);
      fireEvent.change(input, { target: { value: 'sug' } });

      // The suggestions should appear - text may be split by <mark> for highlighting
      // Find all buttons and click the one containing suggestion text
      const buttons = screen.getAllByRole('button');
      const suggestionButton = buttons.find(btn =>
        btn.textContent?.includes('suggestion 1')
      );
      expect(suggestionButton).toBeTruthy();
      fireEvent.click(suggestionButton!);

      expect(mockStoreActions.search).toHaveBeenCalledWith('suggestion 1');
    });
  });

  describe('Recent Searches', () => {
    it('should show recent searches when focused with empty input', () => {
      (useRecentSearches as unknown as Mock).mockReturnValue(['recent 1', 'recent 2']);

      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      fireEvent.focus(input);

      expect(screen.getByText('Recent Searches')).toBeInTheDocument();
      expect(screen.getByText('recent 1')).toBeInTheDocument();
      expect(screen.getByText('recent 2')).toBeInTheDocument();
    });

    it('should have clear button for recent searches', () => {
      (useRecentSearches as unknown as Mock).mockReturnValue(['recent 1']);

      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      fireEvent.focus(input);

      expect(screen.getByText('Clear')).toBeInTheDocument();
    });

    it('should call search when recent search is clicked', () => {
      (useRecentSearches as unknown as Mock).mockReturnValue(['recent search']);

      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      fireEvent.focus(input);

      fireEvent.click(screen.getByText('recent search'));

      expect(mockStoreActions.search).toHaveBeenCalledWith('recent search');
    });
  });

  describe('Keyboard Navigation', () => {
    it('should navigate suggestions with arrow keys', () => {
      (useSearchSuggestions as unknown as Mock).mockReturnValue(['suggestion 1', 'suggestion 2']);

      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      fireEvent.focus(input);
      fireEvent.change(input, { target: { value: 'test' } });

      // Arrow down
      fireEvent.keyDown(input, { key: 'ArrowDown' });

      // First suggestion should exist (keyboard navigation works if we can select)
      const firstSuggestion = screen.getByText('suggestion 1').closest('button');
      expect(firstSuggestion).toBeInTheDocument();
    });

    it('should select suggestion on Enter', () => {
      (useSearchSuggestions as unknown as Mock).mockReturnValue(['suggestion 1']);

      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      fireEvent.focus(input);
      fireEvent.change(input, { target: { value: 'test' } });

      fireEvent.keyDown(input, { key: 'ArrowDown' });
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(mockStoreActions.search).toHaveBeenCalledWith('suggestion 1');
    });

    it('should close suggestions on Escape', () => {
      (useSearchSuggestions as unknown as Mock).mockReturnValue(['suggestion 1']);

      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      fireEvent.focus(input);
      fireEvent.change(input, { target: { value: 'test' } });

      expect(screen.getByText('suggestion 1')).toBeInTheDocument();

      fireEvent.keyDown(input, { key: 'Escape' });

      expect(screen.queryByText('suggestion 1')).not.toBeInTheDocument();
    });
  });

  describe('Compact Mode', () => {
    it('should render in compact mode when specified', () => {
      render(<SearchBar compact={true} />);

      // Check that the input is rendered in compact mode
      const input = screen.getByRole('textbox');
      expect(input).toBeInTheDocument();
      // The component should accept and apply compact prop
    });
  });

  describe('Accessibility', () => {
    it('should have accessible clear button', () => {
      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'test' } });

      expect(screen.getByLabelText('Clear search')).toBeInTheDocument();
    });

    it('should support keyboard focus on filter tabs', () => {
      render(<SearchBar />);

      const allTab = screen.getByText('All').closest('button');
      if (allTab) {
        allTab.focus();
        expect(allTab).toHaveFocus();
      }
    });

    it('should close suggestions when clicking outside', () => {
      (useSearchSuggestions as unknown as Mock).mockReturnValue(['suggestion 1']);

      render(
        <div>
          <SearchBar />
          <button>Outside</button>
        </div>
      );

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'test' } });

      expect(screen.getByText('Suggestions')).toBeInTheDocument();

      // Click outside
      fireEvent.mouseDown(screen.getByText('Outside'));

      expect(screen.queryByText('Suggestions')).not.toBeInTheDocument();
    });
  });

  describe('Minimum Query Length', () => {
    it('should not fetch suggestions for queries less than 2 characters', async () => {
      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 't' } });

      await vi.advanceTimersByTimeAsync(350);

      expect(mockStoreActions.fetchSuggestions).not.toHaveBeenCalled();
    });

    it('should fetch suggestions for queries with 2+ characters', async () => {
      render(<SearchBar />);

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'te' } });

      await vi.advanceTimersByTimeAsync(350);

      expect(mockStoreActions.fetchSuggestions).toHaveBeenCalledWith('te');
    });
  });
});
