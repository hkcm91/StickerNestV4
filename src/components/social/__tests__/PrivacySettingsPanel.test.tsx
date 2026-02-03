/**
 * StickerNest v2 - PrivacySettingsPanel Tests
 * Comprehensive unit tests for the privacy settings panel component including:
 * - Rendering states (loading, error, success)
 * - Toggle and select interactions
 * - Save functionality
 * - Accessibility features
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PrivacySettingsPanel, type PrivacySettings } from '../PrivacySettingsPanel';
import { PrivacySettingsService } from '../../../services/social/PrivacySettingsService';

// Mock the service
vi.mock('../../../services/social/PrivacySettingsService');

// Default settings
const createDefaultSettings = (overrides?: Partial<PrivacySettings>): PrivacySettings => ({
  allowSearchByEmail: true,
  allowSearchByUsername: true,
  showInSuggestions: true,
  allowCanvasInvites: 'everyone',
  allowFollowRequests: true,
  allowDMs: 'everyone',
  profileVisibility: 'public',
  showActivityStatus: true,
  showCanvasCount: true,
  showFollowerCount: true,
  ...overrides,
});

describe('PrivacySettingsPanel', () => {
  beforeEach(() => {
    vi.mocked(PrivacySettingsService.getSettings).mockResolvedValue(createDefaultSettings());
    vi.mocked(PrivacySettingsService.updateSettings).mockImplementation(async (settings) => settings);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should not render when closed', () => {
      render(
        <PrivacySettingsPanel isOpen={false} onClose={() => {}} />
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('should render panel when open', async () => {
      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Privacy Settings')).toBeInTheDocument();
    });

    it('should render section headers once loaded', async () => {
      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      await waitFor(() => {
        expect(screen.getByText('Discoverability')).toBeInTheDocument();
      });
      expect(screen.getByText('Profile Visibility')).toBeInTheDocument();
      expect(screen.getByText('Interactions')).toBeInTheDocument();
    });

    it('should render footer buttons', () => {
      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByText('Cancel')).toBeInTheDocument();
      expect(screen.getByText('Save Changes')).toBeInTheDocument();
    });

    it('should render close button with aria-label', () => {
      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByLabelText('Close')).toBeInTheDocument();
    });
  });

  describe('Loading State', () => {
    it('should show loading state initially', () => {
      vi.mocked(PrivacySettingsService.getSettings).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByText('Loading privacy settings...')).toBeInTheDocument();
    });

    it('should call getSettings when panel opens', () => {
      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      expect(PrivacySettingsService.getSettings).toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    it('should handle error when loading fails', async () => {
      vi.mocked(PrivacySettingsService.getSettings).mockRejectedValue(
        new Error('Network error')
      );

      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      // Component should still render after error
      await waitFor(() => {
        expect(screen.getByRole('dialog')).toBeInTheDocument();
      });
    });
  });

  describe('Section Expansion', () => {
    it('should expand/collapse sections on click', async () => {
      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      // Wait for content to load
      await waitFor(() => {
        expect(screen.getByText('Search by email')).toBeInTheDocument();
      });

      // Click to collapse
      fireEvent.click(screen.getByText('Discoverability'));
      expect(screen.queryByText('Search by email')).not.toBeInTheDocument();

      // Click to expand again
      fireEvent.click(screen.getByText('Discoverability'));
      await waitFor(() => {
        expect(screen.getByText('Search by email')).toBeInTheDocument();
      });
    });

    it('should only allow one section expanded at a time', async () => {
      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      // Wait for content to load
      await waitFor(() => {
        expect(screen.getByText('Search by email')).toBeInTheDocument();
      });

      // Expand Profile Visibility
      fireEvent.click(screen.getByText('Profile Visibility'));

      await waitFor(() => {
        // Discoverability should be collapsed
        expect(screen.queryByText('Search by email')).not.toBeInTheDocument();
        // Profile Visibility should show its options
        expect(screen.getByText('Who can see your profile')).toBeInTheDocument();
      });
    });
  });

  describe('Toggle Settings', () => {
    it('should toggle boolean settings', async () => {
      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      // Wait for content to load
      await waitFor(() => {
        expect(screen.getAllByRole('switch').length).toBeGreaterThan(0);
      });

      const toggles = screen.getAllByRole('switch');
      expect(toggles[0]).toHaveAttribute('aria-checked', 'true');

      fireEvent.click(toggles[0]);

      expect(toggles[0]).toHaveAttribute('aria-checked', 'false');
    });

    it('should enable Save button after making changes', async () => {
      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      // Wait for content to load
      await waitFor(() => {
        expect(screen.getAllByRole('switch').length).toBeGreaterThan(0);
      });

      const saveButton = screen.getByText('Save Changes').closest('button');
      expect(saveButton).toBeDisabled();

      const toggles = screen.getAllByRole('switch');
      fireEvent.click(toggles[0]);

      expect(saveButton).not.toBeDisabled();
    });
  });

  describe('Select Settings', () => {
    it('should open dropdown when select is clicked', async () => {
      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      // Wait for content to load
      await waitFor(() => {
        expect(screen.getByText('Discoverability')).toBeInTheDocument();
      });

      // Expand Interactions section
      fireEvent.click(screen.getByText('Interactions'));

      await waitFor(() => {
        // Find and click the dropdown
        const selectButtons = screen.getAllByText('Everyone');
        expect(selectButtons.length).toBeGreaterThan(0);
      });

      const selectButtons = screen.getAllByText('Everyone');
      fireEvent.click(selectButtons[0]);

      // Dropdown options should appear
      expect(screen.getByText('Followers')).toBeInTheDocument();
      expect(screen.getByText('Following')).toBeInTheDocument();
      expect(screen.getByText('Friends')).toBeInTheDocument();
      expect(screen.getByText('Nobody')).toBeInTheDocument();
    });
  });

  describe('Save Functionality', () => {
    it('should call updateSettings when Save is clicked', async () => {
      const onSave = vi.fn();

      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} onSave={onSave} />
      );

      // Wait for content to load
      await waitFor(() => {
        expect(screen.getAllByRole('switch').length).toBeGreaterThan(0);
      });

      // Make a change
      const toggles = screen.getAllByRole('switch');
      fireEvent.click(toggles[0]);

      // Save
      fireEvent.click(screen.getByText('Save Changes'));

      await waitFor(() => {
        expect(PrivacySettingsService.updateSettings).toHaveBeenCalled();
      });
    });

    it('should disable Save button when no changes', async () => {
      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      // Wait for content to load
      await waitFor(() => {
        expect(screen.getAllByRole('switch').length).toBeGreaterThan(0);
      });

      const saveButton = screen.getByText('Save Changes').closest('button');
      expect(saveButton).toBeDisabled();
    });
  });

  describe('Close Behavior', () => {
    it('should call onClose when Cancel is clicked', async () => {
      const onClose = vi.fn();

      render(
        <PrivacySettingsPanel isOpen={true} onClose={onClose} />
      );

      // Wait for loading to complete (Cancel button is disabled while loading)
      await waitFor(() => {
        const cancelButton = screen.getByText('Cancel').closest('button');
        expect(cancelButton).not.toBeDisabled();
      });

      fireEvent.click(screen.getByText('Cancel'));

      expect(onClose).toHaveBeenCalled();
    });

    it('should call onClose when close button is clicked', () => {
      const onClose = vi.fn();

      render(
        <PrivacySettingsPanel isOpen={true} onClose={onClose} />
      );

      fireEvent.click(screen.getByLabelText('Close'));

      expect(onClose).toHaveBeenCalled();
    });

    it('should call onClose when overlay is clicked', () => {
      const onClose = vi.fn();

      render(
        <PrivacySettingsPanel isOpen={true} onClose={onClose} />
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
        <PrivacySettingsPanel isOpen={true} onClose={onClose} />
      );

      fireEvent.keyDown(document, { key: 'Escape' });

      expect(onClose).toHaveBeenCalled();
    });
  });

  describe('Accessibility', () => {
    it('should have role="dialog"', () => {
      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('should have aria-modal="true"', () => {
      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    });

    it('should have aria-labelledby pointing to title', () => {
      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveAttribute('aria-labelledby', 'privacy-panel-title');
      expect(screen.getByText('Privacy Settings')).toHaveAttribute('id', 'privacy-panel-title');
    });

    it('should have toggles with role="switch" when loaded', async () => {
      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      await waitFor(() => {
        const switches = screen.getAllByRole('switch');
        expect(switches.length).toBeGreaterThan(0);
      });
    });

    it('should have accessible close button', () => {
      render(
        <PrivacySettingsPanel isOpen={true} onClose={() => {}} />
      );

      expect(screen.getByLabelText('Close')).toBeInTheDocument();
    });
  });
});
