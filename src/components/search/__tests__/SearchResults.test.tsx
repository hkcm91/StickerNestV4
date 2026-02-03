/**
 * StickerNest v2 - SearchResults Tests
 * Comprehensive unit tests for the search results component including:
 * - Rendering states (loading, empty, with results)
 * - Result sections and cards
 * - Load more functionality
 * - Navigation actions
 * - Accessibility features
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, afterEach, vi, type Mock } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SearchResults } from '../SearchResults';
import {
  useSearchStore,
  useSearchResults,
  useActiveFilter,
  useSearchLoading,
  useSearchQuery,
  useTotalResults,
  useHasMoreResults,
} from '../../../state/useSearchStore';

// Mock react-router-dom
const mockNavigate = vi.fn();
vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
}));

// Mock the store
vi.mock('../../../state/useSearchStore');

// Helper types
interface MockCanvasResult {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  thumbnailUrl: string | null;
  owner: {
    id: string;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
    isVerified: boolean;
  };
  viewCount: number;
  createdAt: string;
}

interface MockUserResult {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  isVerified: boolean;
  isCreator: boolean;
  followerCount: number;
  canvasCount: number;
}

interface MockWidgetResult {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  thumbnailUrl: string | null;
  isFree: boolean;
  oneTimePrice: number | null;
  rating: number;
  ratingCount: number;
  downloads: number;
  category: string | null;
}

// Helper to create mock results
const createMockCanvasResult = (id: string, overrides?: Partial<MockCanvasResult>): MockCanvasResult => ({
  id,
  name: `Canvas ${id}`,
  slug: `canvas-${id}`,
  description: `Description for canvas ${id}`,
  thumbnailUrl: null,
  owner: {
    id: `owner-${id}`,
    username: `owner_${id}`,
    displayName: `Owner ${id}`,
    avatarUrl: null,
    isVerified: false,
  },
  viewCount: 100,
  createdAt: new Date().toISOString(),
  ...overrides,
});

const createMockUserResult = (id: string, overrides?: Partial<MockUserResult>): MockUserResult => ({
  id,
  username: `user_${id}`,
  displayName: `User ${id}`,
  avatarUrl: null,
  bio: `Bio for user ${id}`,
  isVerified: false,
  isCreator: false,
  followerCount: 50,
  canvasCount: 10,
  ...overrides,
});

const createMockWidgetResult = (id: string, overrides?: Partial<MockWidgetResult>): MockWidgetResult => ({
  id,
  name: `Widget ${id}`,
  slug: `widget-${id}`,
  shortDescription: `Description for widget ${id}`,
  thumbnailUrl: null,
  isFree: true,
  oneTimePrice: null,
  rating: 4.5,
  ratingCount: 25,
  downloads: 1000,
  category: 'Productivity',
  ...overrides,
});

// Default mock results
const createEmptyResults = () => ({
  canvases: [],
  users: [],
  widgets: [],
});

// Default mock store actions
const createMockStoreActions = (overrides = {}) => ({
  loadMore: vi.fn(),
  setFilter: vi.fn(),
  ...overrides,
});

describe('SearchResults', () => {
  let mockStoreActions: ReturnType<typeof createMockStoreActions>;

  beforeEach(() => {
    vi.useFakeTimers();
    mockStoreActions = createMockStoreActions();

    (useSearchStore as unknown as Mock).mockReturnValue(mockStoreActions);
    (useSearchResults as unknown as Mock).mockReturnValue(createEmptyResults());
    (useActiveFilter as unknown as Mock).mockReturnValue('all');
    (useSearchLoading as unknown as Mock).mockReturnValue(false);
    (useSearchQuery as unknown as Mock).mockReturnValue('');
    (useTotalResults as unknown as Mock).mockReturnValue(0);
    (useHasMoreResults as unknown as Mock).mockReturnValue(false);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should not render when no query', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('');

      const { container } = render(<SearchResults />);

      expect(container.firstChild).toBeNull();
    });

    it('should render when there is a query', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [createMockCanvasResult('1')],
        users: [],
        widgets: [],
      });

      render(<SearchResults />);

      expect(screen.getByText('Canvases')).toBeInTheDocument();
    });
  });

  describe('Loading State', () => {
    it('should show loading state when loading with no results', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchLoading as unknown as Mock).mockReturnValue(true);

      render(<SearchResults />);

      expect(screen.getByText('Searching...')).toBeInTheDocument();
    });

    it('should not show loading state when loading with existing results', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchLoading as unknown as Mock).mockReturnValue(true);
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [createMockCanvasResult('1')],
        users: [],
        widgets: [],
      });

      render(<SearchResults />);

      expect(screen.queryByText('Searching...')).not.toBeInTheDocument();
      expect(screen.getByText('Canvas 1')).toBeInTheDocument();
    });
  });

  describe('Empty State', () => {
    it('should show empty state when no results', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('nonexistent');
      (useSearchResults as unknown as Mock).mockReturnValue(createEmptyResults());

      render(<SearchResults />);

      expect(screen.getByText('No results found')).toBeInTheDocument();
      expect(screen.getByText(/No results found for "nonexistent"/)).toBeInTheDocument();
    });

    it('should show helpful message in empty state', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('xyz');
      (useSearchResults as unknown as Mock).mockReturnValue(createEmptyResults());

      render(<SearchResults />);

      expect(screen.getByText(/Try different keywords or check your spelling/)).toBeInTheDocument();
    });
  });

  describe('Results Summary', () => {
    it('should show result count when showCounts is true', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useTotalResults as unknown as Mock).mockReturnValue(5);
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [createMockCanvasResult('1')],
        users: [],
        widgets: [],
      });

      render(<SearchResults showCounts={true} />);

      expect(screen.getByText(/Found 5 results for "test"/)).toBeInTheDocument();
    });

    it('should use singular form for 1 result', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useTotalResults as unknown as Mock).mockReturnValue(1);
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [createMockCanvasResult('1')],
        users: [],
        widgets: [],
      });

      render(<SearchResults showCounts={true} />);

      expect(screen.getByText(/Found 1 result for "test"/)).toBeInTheDocument();
    });

    it('should hide result count when showCounts is false', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useTotalResults as unknown as Mock).mockReturnValue(5);
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [createMockCanvasResult('1')],
        users: [],
        widgets: [],
      });

      render(<SearchResults showCounts={false} />);

      expect(screen.queryByText(/Found 5 results/)).not.toBeInTheDocument();
    });
  });

  describe('Canvas Results', () => {
    it('should display canvas results', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [
          createMockCanvasResult('1', { name: 'My Canvas', description: 'A great canvas' }),
        ],
        users: [],
        widgets: [],
      });

      render(<SearchResults />);

      expect(screen.getByText('Canvases')).toBeInTheDocument();
      expect(screen.getByText('My Canvas')).toBeInTheDocument();
      expect(screen.getByText('A great canvas')).toBeInTheDocument();
    });

    it('should display canvas owner info', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [
          createMockCanvasResult('1', {
            owner: {
              id: 'owner-1',
              username: 'john_doe',
              displayName: 'John Doe',
              avatarUrl: null,
              isVerified: false,
            },
          }),
        ],
        users: [],
        widgets: [],
      });

      render(<SearchResults />);

      expect(screen.getByText('John Doe')).toBeInTheDocument();
    });

    it('should display view count', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [createMockCanvasResult('1', { viewCount: 1500 })],
        users: [],
        widgets: [],
      });

      render(<SearchResults />);

      expect(screen.getByText('1.5K')).toBeInTheDocument();
    });

    it('should navigate to canvas on click', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [createMockCanvasResult('1', { slug: 'my-canvas' })],
        users: [],
        widgets: [],
      });

      render(<SearchResults />);

      fireEvent.click(screen.getByText('Canvas 1'));

      expect(mockNavigate).toHaveBeenCalledWith('/c/my-canvas');
    });

    it('should call onResultClick if provided', () => {
      const onResultClick = vi.fn();
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [createMockCanvasResult('1')],
        users: [],
        widgets: [],
      });

      render(<SearchResults onResultClick={onResultClick} />);

      fireEvent.click(screen.getByText('Canvas 1'));

      expect(onResultClick).toHaveBeenCalledWith('canvas', '1');
      expect(mockNavigate).not.toHaveBeenCalled();
    });
  });

  describe('User Results', () => {
    it('should display user results', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [],
        users: [
          createMockUserResult('1', { displayName: 'Alice', username: 'alice', bio: 'Designer' }),
        ],
        widgets: [],
      });

      render(<SearchResults />);

      expect(screen.getByText('Users')).toBeInTheDocument();
      expect(screen.getByText('Alice')).toBeInTheDocument();
      expect(screen.getByText('@alice')).toBeInTheDocument();
      expect(screen.getByText('Designer')).toBeInTheDocument();
    });

    it('should display follower count', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [],
        users: [createMockUserResult('1', { followerCount: 5000 })],
        widgets: [],
      });

      render(<SearchResults />);

      // Component formats as "5.0K followers"
      expect(screen.getByText(/5\.0K followers/)).toBeInTheDocument();
    });

    it('should display canvas count', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [],
        users: [createMockUserResult('1', { canvasCount: 25 })],
        widgets: [],
      });

      render(<SearchResults />);

      expect(screen.getByText(/25 canvases/)).toBeInTheDocument();
    });

    it('should show Creator badge for creators', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [],
        users: [createMockUserResult('1', { isCreator: true })],
        widgets: [],
      });

      render(<SearchResults />);

      expect(screen.getByText('Creator')).toBeInTheDocument();
    });

    it('should navigate to user profile on click', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [],
        users: [createMockUserResult('user-123')],
        widgets: [],
      });

      render(<SearchResults />);

      fireEvent.click(screen.getByText('User user-123'));

      expect(mockNavigate).toHaveBeenCalledWith('/profile/user-123');
    });
  });

  describe('Widget Results', () => {
    it('should display widget results', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [],
        users: [],
        widgets: [
          createMockWidgetResult('1', { name: 'Awesome Widget', shortDescription: 'Does cool things' }),
        ],
      });

      render(<SearchResults />);

      expect(screen.getByText('Widgets')).toBeInTheDocument();
      expect(screen.getByText('Awesome Widget')).toBeInTheDocument();
      expect(screen.getByText('Does cool things')).toBeInTheDocument();
    });

    it('should show Free badge for free widgets', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [],
        users: [],
        widgets: [createMockWidgetResult('1', { isFree: true })],
      });

      render(<SearchResults />);

      expect(screen.getByText('Free')).toBeInTheDocument();
    });

    it('should show price for paid widgets', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [],
        users: [],
        widgets: [createMockWidgetResult('1', { isFree: false, oneTimePrice: 999 })],
      });

      render(<SearchResults />);

      expect(screen.getByText('$9.99')).toBeInTheDocument();
    });

    it('should display rating', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [],
        users: [],
        widgets: [createMockWidgetResult('1', { rating: 4.7, ratingCount: 50 })],
      });

      render(<SearchResults />);

      expect(screen.getByText('4.7')).toBeInTheDocument();
      expect(screen.getByText('(50)')).toBeInTheDocument();
    });

    it('should display download count', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [],
        users: [],
        widgets: [createMockWidgetResult('1', { downloads: 15000 })],
      });

      render(<SearchResults />);

      // Component formats as "15.0K"
      expect(screen.getByText('15.0K')).toBeInTheDocument();
    });

    it('should display category', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [],
        users: [],
        widgets: [createMockWidgetResult('1', { category: 'Design Tools' })],
      });

      render(<SearchResults />);

      expect(screen.getByText('Design Tools')).toBeInTheDocument();
    });

    it('should navigate to widget on click', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [],
        users: [],
        widgets: [createMockWidgetResult('1', { slug: 'my-widget' })],
      });

      render(<SearchResults />);

      fireEvent.click(screen.getByText('Widget 1'));

      expect(mockNavigate).toHaveBeenCalledWith('/marketplace/my-widget');
    });
  });

  describe('View All Button', () => {
    it('should show View All when results exceed maxPerType in all filter', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useActiveFilter as unknown as Mock).mockReturnValue('all');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: Array(5).fill(null).map((_, i) => createMockCanvasResult(`${i}`)),
        users: [],
        widgets: [],
      });

      render(<SearchResults maxPerType={5} />);

      expect(screen.getByText('View All')).toBeInTheDocument();
    });

    it('should call setFilter when View All is clicked', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useActiveFilter as unknown as Mock).mockReturnValue('all');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: Array(5).fill(null).map((_, i) => createMockCanvasResult(`${i}`)),
        users: [],
        widgets: [],
      });

      render(<SearchResults maxPerType={5} />);

      fireEvent.click(screen.getByText('View All'));

      expect(mockStoreActions.setFilter).toHaveBeenCalledWith('canvases');
    });

    it('should not show View All when filter is not all', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useActiveFilter as unknown as Mock).mockReturnValue('canvases');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: Array(5).fill(null).map((_, i) => createMockCanvasResult(`${i}`)),
        users: [],
        widgets: [],
      });

      render(<SearchResults maxPerType={5} />);

      expect(screen.queryByText('View All')).not.toBeInTheDocument();
    });
  });

  describe('Load More', () => {
    it('should show Load More button when hasMore and filter is not all', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useActiveFilter as unknown as Mock).mockReturnValue('canvases');
      (useHasMoreResults as unknown as Mock).mockReturnValue(true);
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [createMockCanvasResult('1')],
        users: [],
        widgets: [],
      });

      render(<SearchResults />);

      expect(screen.getByText('Load More')).toBeInTheDocument();
    });

    it('should not show Load More for all filter', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useActiveFilter as unknown as Mock).mockReturnValue('all');
      (useHasMoreResults as unknown as Mock).mockReturnValue(true);
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [createMockCanvasResult('1')],
        users: [],
        widgets: [],
      });

      render(<SearchResults />);

      expect(screen.queryByText('Load More')).not.toBeInTheDocument();
    });

    it('should call loadMore when button is clicked', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useActiveFilter as unknown as Mock).mockReturnValue('canvases');
      (useHasMoreResults as unknown as Mock).mockReturnValue(true);
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [createMockCanvasResult('1')],
        users: [],
        widgets: [],
      });

      render(<SearchResults />);

      fireEvent.click(screen.getByText('Load More'));

      expect(mockStoreActions.loadMore).toHaveBeenCalled();
    });

    it('should show Loading text while loading more', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useActiveFilter as unknown as Mock).mockReturnValue('canvases');
      (useHasMoreResults as unknown as Mock).mockReturnValue(true);
      (useSearchLoading as unknown as Mock).mockReturnValue(true);
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [createMockCanvasResult('1')],
        users: [],
        widgets: [],
      });

      render(<SearchResults />);

      expect(screen.getByText('Loading...')).toBeInTheDocument();
    });

    it('should disable button while loading', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useActiveFilter as unknown as Mock).mockReturnValue('canvases');
      (useHasMoreResults as unknown as Mock).mockReturnValue(true);
      (useSearchLoading as unknown as Mock).mockReturnValue(true);
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [createMockCanvasResult('1')],
        users: [],
        widgets: [],
      });

      render(<SearchResults />);

      const button = screen.getByText('Loading...').closest('button');
      expect(button).toBeDisabled();
    });
  });

  describe('Result Count Limits', () => {
    it('should limit results per type in all filter', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useActiveFilter as unknown as Mock).mockReturnValue('all');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: Array(10).fill(null).map((_, i) => createMockCanvasResult(`${i}`, { name: `Canvas ${i}` })),
        users: [],
        widgets: [],
      });

      render(<SearchResults maxPerType={3} />);

      // Should only show 3 canvases
      expect(screen.getByText('Canvas 0')).toBeInTheDocument();
      expect(screen.getByText('Canvas 2')).toBeInTheDocument();
      expect(screen.queryByText('Canvas 3')).not.toBeInTheDocument();
    });

    it('should show all results when filter is specific type', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useActiveFilter as unknown as Mock).mockReturnValue('canvases');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: Array(10).fill(null).map((_, i) => createMockCanvasResult(`${i}`, { name: `Canvas ${i}` })),
        users: [],
        widgets: [],
      });

      render(<SearchResults maxPerType={3} />);

      // Should show all 10 canvases
      expect(screen.getByText('Canvas 0')).toBeInTheDocument();
      expect(screen.getByText('Canvas 9')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have section headings', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [createMockCanvasResult('1')],
        users: [createMockUserResult('1')],
        widgets: [createMockWidgetResult('1')],
      });

      render(<SearchResults />);

      expect(screen.getByRole('heading', { name: /Canvases/ })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /Users/ })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /Widgets/ })).toBeInTheDocument();
    });

    it('should have clickable result cards as buttons', () => {
      (useSearchQuery as unknown as Mock).mockReturnValue('test');
      (useSearchResults as unknown as Mock).mockReturnValue({
        canvases: [createMockCanvasResult('1')],
        users: [],
        widgets: [],
      });

      render(<SearchResults />);

      const button = screen.getByText('Canvas 1').closest('button');
      expect(button).toBeInTheDocument();
    });
  });
});
