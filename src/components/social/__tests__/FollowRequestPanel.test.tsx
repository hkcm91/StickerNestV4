/**
 * StickerNest v2 - FollowRequestPanel Tests
 * Comprehensive unit tests for the follow request panel component including:
 * - Rendering states (loading, empty, with data)
 * - Tab switching behavior
 * - Accept/decline/cancel actions
 * - Accessibility features
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, afterEach, vi, type Mock } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FollowRequestPanel, type FollowRequest } from '../FollowRequestPanel';
import { useFollowRequestStore } from '../../../state/useFollowRequestStore';

// Mock the store
vi.mock('../../../state/useFollowRequestStore');

// Mock the supabaseClient to control local dev mode
vi.mock('../../../services/supabaseClient', () => ({
  isLocalDevMode: false,
}));

// Helper to create mock request
const createMockRequest = (
  id: string,
  overrides?: Partial<FollowRequest>
): FollowRequest => ({
  id,
  userId: `user-${id}`,
  username: `user_${id}`,
  displayName: `User ${id}`,
  bio: `Bio for user ${id}`,
  avatarUrl: null,
  requestedAt: new Date(Date.now() - 3600000).toISOString(),
  mutualFriendsCount: 2,
  ...overrides,
});

// Default mock store state
const createMockStore = (overrides = {}) => ({
  incomingRequests: [],
  outgoingRequests: [],
  isLoading: false,
  processingIds: new Set<string>(),
  loadRequests: vi.fn().mockResolvedValue(undefined),
  accept: vi.fn().mockResolvedValue(true),
  decline: vi.fn().mockResolvedValue(true),
  cancel: vi.fn().mockResolvedValue(true),
  ...overrides,
});

describe('FollowRequestPanel', () => {
  let mockStore: ReturnType<typeof createMockStore>;

  beforeEach(() => {
    vi.useFakeTimers();
    mockStore = createMockStore();
    (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should not render when closed', () => {
      render(
        <FollowRequestPanel isOpen={false} onClose={() => {}} />
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('should render panel when open', () => {
      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Follow Requests')).toBeInTheDocument();
    });

    it('should render both tabs', () => {
      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByText('Incoming')).toBeInTheDocument();
      expect(screen.getByText('Sent')).toBeInTheDocument();
    });

    it('should render close button with aria-label', () => {
      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByLabelText('Close')).toBeInTheDocument();
    });
  });

  describe('Loading State', () => {
    it('should show loading state when loading', () => {
      mockStore = createMockStore({ isLoading: true });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByText('Loading requests...')).toBeInTheDocument();
    });

    it('should call loadRequests when panel opens', async () => {
      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      // Advance timers to trigger the effect
      await vi.advanceTimersByTimeAsync(100);

      expect(mockStore.loadRequests).toHaveBeenCalled();
    });
  });

  describe('Empty State', () => {
    it('should show empty state for incoming tab when no requests', () => {
      mockStore = createMockStore({
        incomingRequests: [],
        isLoading: false
      });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByText('No pending requests')).toBeInTheDocument();
      expect(screen.getByText("You don't have any follow requests to review")).toBeInTheDocument();
    });

    it('should show empty state for sent tab when no outgoing requests', async () => {
      mockStore = createMockStore({
        outgoingRequests: [],
        isLoading: false
      });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} initialTab="outgoing" />
      );

      expect(screen.getByText('No sent requests')).toBeInTheDocument();
      expect(screen.getByText("You haven't sent any follow requests")).toBeInTheDocument();
    });
  });

  describe('Request List', () => {
    it('should display incoming requests', () => {
      const requests = [
        createMockRequest('1', { displayName: 'Alice Smith', username: 'alice' }),
        createMockRequest('2', { displayName: 'Bob Jones', username: 'bob' }),
      ];
      mockStore = createMockStore({
        incomingRequests: requests,
        isLoading: false
      });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByText('Alice Smith')).toBeInTheDocument();
      expect(screen.getByText('@alice')).toBeInTheDocument();
      expect(screen.getByText('Bob Jones')).toBeInTheDocument();
      expect(screen.getByText('@bob')).toBeInTheDocument();
    });

    it('should display mutual friends count', () => {
      const requests = [
        createMockRequest('1', { mutualFriendsCount: 5 }),
      ];
      mockStore = createMockStore({
        incomingRequests: requests,
        isLoading: false
      });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByText('5 mutual friends')).toBeInTheDocument();
    });

    it('should display singular "mutual friend" for count of 1', () => {
      const requests = [
        createMockRequest('1', { mutualFriendsCount: 1 }),
      ];
      mockStore = createMockStore({
        incomingRequests: requests,
        isLoading: false
      });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByText('1 mutual friend')).toBeInTheDocument();
    });

    it('should show badge counts in tabs', () => {
      mockStore = createMockStore({
        incomingRequests: [createMockRequest('1'), createMockRequest('2')],
        outgoingRequests: [createMockRequest('3')],
        isLoading: false
      });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByText('2')).toBeInTheDocument();
      expect(screen.getByText('1')).toBeInTheDocument();
    });
  });

  describe('Tab Switching', () => {
    it('should switch to outgoing tab when clicked', () => {
      mockStore = createMockStore({
        outgoingRequests: [createMockRequest('1', { displayName: 'Pending User' })],
        isLoading: false
      });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      fireEvent.click(screen.getByText('Sent'));

      expect(screen.getByText('Pending User')).toBeInTheDocument();
    });

    it('should respect initialTab prop', () => {
      mockStore = createMockStore({
        outgoingRequests: [createMockRequest('1', { displayName: 'Outgoing User' })],
        isLoading: false
      });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} initialTab="outgoing" />
      );

      expect(screen.getByText('Outgoing User')).toBeInTheDocument();
    });
  });

  describe('Accept/Decline Actions', () => {
    it('should display Accept and Decline buttons for incoming requests', () => {
      mockStore = createMockStore({
        incomingRequests: [createMockRequest('1')],
        isLoading: false
      });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByText('Accept')).toBeInTheDocument();
      expect(screen.getByText('Decline')).toBeInTheDocument();
    });

    it('should call accept when Accept button is clicked', () => {
      const onAccept = vi.fn();
      mockStore = createMockStore({
        incomingRequests: [createMockRequest('req-1', { userId: 'user-1' })],
        isLoading: false
      });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel
          isOpen={true}
          onClose={() => {}}
          onAccept={onAccept}
        />
      );

      fireEvent.click(screen.getByText('Accept'));

      expect(mockStore.accept).toHaveBeenCalledWith('req-1');
    });

    it('should call decline when Decline button is clicked', () => {
      const onDecline = vi.fn();
      mockStore = createMockStore({
        incomingRequests: [createMockRequest('req-1', { userId: 'user-1' })],
        isLoading: false
      });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel
          isOpen={true}
          onClose={() => {}}
          onDecline={onDecline}
        />
      );

      fireEvent.click(screen.getByText('Decline'));

      expect(mockStore.decline).toHaveBeenCalledWith('req-1');
    });

    it('should disable buttons while processing', () => {
      mockStore = createMockStore({
        incomingRequests: [createMockRequest('req-1')],
        processingIds: new Set(['req-1']),
        isLoading: false
      });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      const acceptButton = screen.getByText('...');
      expect(acceptButton.closest('button')).toBeDisabled();
    });
  });

  describe('Cancel Outgoing Request', () => {
    it('should display Cancel button for outgoing requests', () => {
      mockStore = createMockStore({
        outgoingRequests: [createMockRequest('1')],
        isLoading: false
      });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} initialTab="outgoing" />
      );

      expect(screen.getByText('Cancel')).toBeInTheDocument();
    });

    it('should call cancel when Cancel button is clicked', () => {
      const onCancel = vi.fn();
      mockStore = createMockStore({
        outgoingRequests: [createMockRequest('req-1', { userId: 'user-1' })],
        isLoading: false
      });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel
          isOpen={true}
          onClose={() => {}}
          initialTab="outgoing"
          onCancel={onCancel}
        />
      );

      fireEvent.click(screen.getByText('Cancel'));

      expect(mockStore.cancel).toHaveBeenCalledWith('req-1');
    });
  });

  describe('View Profile Action', () => {
    it('should call onViewProfile when avatar is clicked', () => {
      const onViewProfile = vi.fn();
      mockStore = createMockStore({
        incomingRequests: [createMockRequest('1', { userId: 'user-123' })],
        isLoading: false
      });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel
          isOpen={true}
          onClose={() => {}}
          onViewProfile={onViewProfile}
        />
      );

      // Click on the display name
      fireEvent.click(screen.getByText('User 1'));

      expect(onViewProfile).toHaveBeenCalledWith('user-123');
    });
  });

  describe('Close Behavior', () => {
    it('should call onClose when close button is clicked', () => {
      const onClose = vi.fn();

      render(
        <FollowRequestPanel isOpen={true} onClose={onClose} />
      );

      fireEvent.click(screen.getByLabelText('Close'));

      expect(onClose).toHaveBeenCalled();
    });

    it('should call onClose when overlay is clicked', () => {
      const onClose = vi.fn();

      render(
        <FollowRequestPanel isOpen={true} onClose={onClose} />
      );

      // Click on the overlay
      const overlay = document.querySelector('[aria-hidden="true"]');
      if (overlay) {
        fireEvent.click(overlay);
      }

      expect(onClose).toHaveBeenCalled();
    });

    it('should call onClose when Escape key is pressed', () => {
      const onClose = vi.fn();

      render(
        <FollowRequestPanel isOpen={true} onClose={onClose} />
      );

      fireEvent.keyDown(document, { key: 'Escape' });

      expect(onClose).toHaveBeenCalled();
    });
  });

  describe('Accessibility', () => {
    it('should have role="dialog"', () => {
      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('should have aria-modal="true"', () => {
      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    });

    it('should have aria-labelledby pointing to title', () => {
      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveAttribute('aria-labelledby', 'follow-requests-title');
      expect(screen.getByText('Follow Requests')).toHaveAttribute('id', 'follow-requests-title');
    });

    it('should have accessible close button', () => {
      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByLabelText('Close')).toBeInTheDocument();
    });
  });

  describe('Footer Hint', () => {
    it('should show footer hint when there are incoming requests', () => {
      mockStore = createMockStore({
        incomingRequests: [createMockRequest('1')],
        isLoading: false
      });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByText(/Accepting a request will let them see your posts/)).toBeInTheDocument();
    });

    it('should not show footer hint on outgoing tab', () => {
      mockStore = createMockStore({
        incomingRequests: [createMockRequest('1')],
        outgoingRequests: [createMockRequest('2')],
        isLoading: false
      });
      (useFollowRequestStore as unknown as Mock).mockReturnValue(mockStore);

      render(
        <FollowRequestPanel isOpen={true} onClose={() => {}} initialTab="outgoing" />
      );

      expect(screen.queryByText(/Accepting a request will let them see your posts/)).not.toBeInTheDocument();
    });
  });
});
