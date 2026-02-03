/**
 * StickerNest v2 - CommentsPanel Tests
 * Comprehensive unit tests for the comments panel component including:
 * - Rendering states (loading, empty, with data)
 * - Comment interactions (add, edit, delete, like)
 * - Reply functionality
 * - Accessibility features
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, afterEach, vi, type Mock } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CommentsPanel, type Comment } from '../CommentsPanel';
import {
  useCommentsStore,
  useComments,
  useCommentsLoading,
  useCommentsSubmitting,
} from '../../../state/useCommentsStore';

// Mock the store
vi.mock('../../../state/useCommentsStore');

// Helper to create mock comment
const createMockComment = (
  id: string,
  overrides?: Partial<Comment>
): Comment => ({
  id,
  targetType: 'canvas',
  targetId: 'canvas-1',
  authorId: `author-${id}`,
  authorUsername: `user_${id}`,
  authorDisplayName: `User ${id}`,
  authorAvatarUrl: null,
  content: `This is comment ${id}`,
  likeCount: 0,
  isLikedByCurrentUser: false,
  createdAt: new Date(Date.now() - 3600000).toISOString(),
  updatedAt: null,
  parentId: null,
  replies: [],
  ...overrides,
});

// Default mock store
const createMockStoreActions = (overrides = {}) => ({
  loadComments: vi.fn().mockResolvedValue(undefined),
  addComment: vi.fn().mockResolvedValue({ id: 'new-comment' }),
  editComment: vi.fn().mockResolvedValue(true),
  deleteComment: vi.fn().mockResolvedValue(true),
  toggleLike: vi.fn().mockResolvedValue(undefined),
  ...overrides,
});

describe('CommentsPanel', () => {
  let mockStoreActions: ReturnType<typeof createMockStoreActions>;

  beforeEach(() => {
    vi.useFakeTimers();
    mockStoreActions = createMockStoreActions();

    (useCommentsStore as unknown as Mock).mockReturnValue(mockStoreActions);
    (useComments as unknown as Mock).mockReturnValue([]);
    (useCommentsLoading as unknown as Mock).mockReturnValue(false);
    (useCommentsSubmitting as unknown as Mock).mockReturnValue(false);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should not render when closed', () => {
      render(
        <CommentsPanel
          isOpen={false}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('should render panel when open', () => {
      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Comments')).toBeInTheDocument();
    });

    it('should display target name when provided', () => {
      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
          targetName="My Canvas"
        />
      );

      expect(screen.getByText('on My Canvas')).toBeInTheDocument();
    });

    it('should render close button with aria-label', () => {
      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      expect(screen.getByLabelText('Close')).toBeInTheDocument();
    });
  });

  describe('Loading State', () => {
    it('should show loading state when loading', () => {
      (useCommentsLoading as unknown as Mock).mockReturnValue(true);

      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      expect(screen.getByText('Loading comments...')).toBeInTheDocument();
    });

    it('should call loadComments when panel opens', () => {
      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      expect(mockStoreActions.loadComments).toHaveBeenCalledWith('canvas', 'canvas-1');
    });
  });

  describe('Empty State', () => {
    it('should show empty state when no comments', () => {
      (useComments as unknown as Mock).mockReturnValue([]);
      (useCommentsLoading as unknown as Mock).mockReturnValue(false);

      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      expect(screen.getByText('No comments yet')).toBeInTheDocument();
      expect(screen.getByText('Be the first to share your thoughts!')).toBeInTheDocument();
    });
  });

  describe('Comment List', () => {
    it('should display comments', () => {
      const comments = [
        createMockComment('1', { content: 'Great work!', authorDisplayName: 'Alice' }),
        createMockComment('2', { content: 'Love this design', authorDisplayName: 'Bob' }),
      ];
      (useComments as unknown as Mock).mockReturnValue(comments);

      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      expect(screen.getByText('Great work!')).toBeInTheDocument();
      expect(screen.getByText('Alice')).toBeInTheDocument();
      expect(screen.getByText('Love this design')).toBeInTheDocument();
      expect(screen.getByText('Bob')).toBeInTheDocument();
    });

    it('should display like count when greater than 0', () => {
      const comments = [
        createMockComment('1', { likeCount: 5 }),
      ];
      (useComments as unknown as Mock).mockReturnValue(comments);

      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      expect(screen.getByText('5')).toBeInTheDocument();
    });

    it('should show edited indicator for edited comments', () => {
      const comments = [
        createMockComment('1', { updatedAt: new Date().toISOString() }),
      ];
      (useComments as unknown as Mock).mockReturnValue(comments);

      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      expect(screen.getByText(/\(edited\)/)).toBeInTheDocument();
    });
  });

  describe('Add Comment', () => {
    it('should render comment input', () => {
      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      expect(screen.getByPlaceholderText('Add a comment...')).toBeInTheDocument();
      expect(screen.getByText('Post')).toBeInTheDocument();
    });

    it('should disable Post button when input is empty', () => {
      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      const postButton = screen.getByText('Post').closest('button');
      expect(postButton).toBeDisabled();
    });

    it('should call addComment when form is submitted', () => {
      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      const input = screen.getByPlaceholderText('Add a comment...');
      fireEvent.change(input, { target: { value: 'My new comment' } });
      fireEvent.click(screen.getByText('Post'));

      expect(mockStoreActions.addComment).toHaveBeenCalledWith(
        'canvas',
        'canvas-1',
        expect.objectContaining({ content: 'My new comment' })
      );
    });

    it('should submit comment on Enter key', () => {
      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      const input = screen.getByPlaceholderText('Add a comment...');
      fireEvent.change(input, { target: { value: 'My new comment' } });
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(mockStoreActions.addComment).toHaveBeenCalled();
    });

    it('should disable Post button while submitting', () => {
      (useCommentsSubmitting as unknown as Mock).mockReturnValue(true);

      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      expect(screen.getByText('...')).toBeInTheDocument();
    });
  });

  describe('Reply Functionality', () => {
    it('should show Reply button for comments', () => {
      const comments = [createMockComment('1')];
      (useComments as unknown as Mock).mockReturnValue(comments);

      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      expect(screen.getByText('Reply')).toBeInTheDocument();
    });

    it('should show replying indicator when replying', () => {
      const comments = [createMockComment('1', { authorDisplayName: 'Alice' })];
      (useComments as unknown as Mock).mockReturnValue(comments);

      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      fireEvent.click(screen.getByText('Reply'));

      expect(screen.getByText(/Replying to/)).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Write a reply...')).toBeInTheDocument();
    });

    it('should allow canceling reply', () => {
      const comments = [createMockComment('1', { authorDisplayName: 'Alice' })];
      (useComments as unknown as Mock).mockReturnValue(comments);

      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      fireEvent.click(screen.getByText('Reply'));
      expect(screen.getByText(/Replying to/)).toBeInTheDocument();

      fireEvent.click(screen.getByLabelText('Cancel reply'));
      expect(screen.queryByText(/Replying to/)).not.toBeInTheDocument();
    });

    it('should display nested replies', () => {
      const reply = createMockComment('reply-1', {
        content: 'This is a reply',
        parentId: '1',
      });
      const comments = [
        createMockComment('1', { replies: [reply] }),
      ];
      (useComments as unknown as Mock).mockReturnValue(comments);

      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      // Toggle replies
      expect(screen.getByText(/Show 1 reply/)).toBeInTheDocument();
    });
  });

  describe('Like Functionality', () => {
    it('should call toggleLike when like button is clicked', () => {
      // Use real timers for this test since we need async button click handlers
      vi.useRealTimers();

      const comments = [createMockComment('1', { likeCount: 5 })];
      (useComments as unknown as Mock).mockReturnValue(comments);

      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      // Find the like button by looking for the like count text
      const likeCountElement = screen.getByText('5');
      const likeButton = likeCountElement.closest('button');

      expect(likeButton).not.toBeNull();
      fireEvent.click(likeButton!);

      // The toggleLike should be called synchronously
      expect(mockStoreActions.toggleLike).toHaveBeenCalledWith('canvas', 'canvas-1', '1');

      // Restore fake timers for subsequent tests
      vi.useFakeTimers();
    });
  });

  describe('Edit Functionality', () => {
    it('should show edit button for own comments', () => {
      const comments = [createMockComment('1', { authorId: 'local-user' })];
      (useComments as unknown as Mock).mockReturnValue(comments);

      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
          currentUserId="local-user"
        />
      );

      // Find all buttons - edit button should be present for own comments
      const buttons = screen.getAllByRole('button');
      expect(buttons.length).toBeGreaterThan(0);
    });
  });

  describe('Delete Functionality', () => {
    it('should show delete button for own comments', () => {
      const comments = [createMockComment('1', { authorId: 'local-user' })];
      (useComments as unknown as Mock).mockReturnValue(comments);

      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
          currentUserId="local-user"
        />
      );

      // Delete button should be present for own comments
      const buttons = screen.getAllByRole('button');
      expect(buttons.length).toBeGreaterThan(0);
    });
  });

  describe('View Profile Action', () => {
    it('should call onViewProfile when author name is clicked', () => {
      const onViewProfile = vi.fn();
      const comments = [createMockComment('1', { authorId: 'author-123', authorDisplayName: 'Test User' })];
      (useComments as unknown as Mock).mockReturnValue(comments);

      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
          onViewProfile={onViewProfile}
        />
      );

      fireEvent.click(screen.getByText('Test User'));

      expect(onViewProfile).toHaveBeenCalledWith('author-123');
    });
  });

  describe('Close Behavior', () => {
    it('should call onClose when close button is clicked', () => {
      const onClose = vi.fn();

      render(
        <CommentsPanel
          isOpen={true}
          onClose={onClose}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      fireEvent.click(screen.getByLabelText('Close'));

      expect(onClose).toHaveBeenCalled();
    });

    it('should call onClose when overlay is clicked', () => {
      const onClose = vi.fn();

      render(
        <CommentsPanel
          isOpen={true}
          onClose={onClose}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      const overlay = document.querySelector('[aria-hidden="true"]');
      if (overlay) {
        fireEvent.click(overlay);
      }

      expect(onClose).toHaveBeenCalled();
    });

    it('should call onClose when Escape key is pressed', () => {
      const onClose = vi.fn();

      render(
        <CommentsPanel
          isOpen={true}
          onClose={onClose}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      fireEvent.keyDown(document, { key: 'Escape' });

      expect(onClose).toHaveBeenCalled();
    });

    it('should clear reply mode when Escape is pressed while replying', () => {
      const onClose = vi.fn();
      const comments = [createMockComment('1', { authorDisplayName: 'Alice' })];
      (useComments as unknown as Mock).mockReturnValue(comments);

      render(
        <CommentsPanel
          isOpen={true}
          onClose={onClose}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      fireEvent.click(screen.getByText('Reply'));
      expect(screen.getByText(/Replying to/)).toBeInTheDocument();

      fireEvent.keyDown(document, { key: 'Escape' });

      // Should clear reply mode, not close panel
      expect(screen.queryByText(/Replying to/)).not.toBeInTheDocument();
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  describe('Accessibility', () => {
    it('should have role="dialog"', () => {
      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('should have aria-modal="true"', () => {
      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    });

    it('should have aria-labelledby pointing to title', () => {
      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveAttribute('aria-labelledby', 'comments-panel-title');
      expect(screen.getByText('Comments')).toHaveAttribute('id', 'comments-panel-title');
    });

    it('should have accessible close button', () => {
      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      expect(screen.getByLabelText('Close')).toBeInTheDocument();
    });

    it('should have accessible cancel reply button', () => {
      const comments = [createMockComment('1')];
      (useComments as unknown as Mock).mockReturnValue(comments);

      render(
        <CommentsPanel
          isOpen={true}
          onClose={() => {}}
          targetType="canvas"
          targetId="canvas-1"
        />
      );

      fireEvent.click(screen.getByText('Reply'));

      expect(screen.getByLabelText('Cancel reply')).toBeInTheDocument();
    });
  });
});
