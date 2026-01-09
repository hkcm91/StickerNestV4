/**
 * PermissionManager Unit Tests
 *
 * Tests for cross-user communication permission system.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock the auth module
vi.mock('../../services/auth', () => ({
  getCurrentUser: vi.fn(() => ({
    userId: 'user-1',
    username: 'testuser'
  }))
}));

// Mock the IdentityManager
vi.mock('../IdentityManager', () => ({
  getIdentity: vi.fn(() => ({
    deviceId: 'device-1',
    tabId: 'tab-1'
  })),
  getDeviceId: vi.fn(() => 'device-1')
}));

// Import after mocks are set up
import { PermissionManager } from '../PermissionManager';
import { getCurrentUser } from '../../services/auth';
import { getIdentity, getDeviceId } from '../IdentityManager';
import type { PermissionScope, PermissionGrant, PermissionRule } from '../../types/permissions';

describe('PermissionManager', () => {
  let manager: typeof PermissionManager;

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks();

    // Reset the PermissionManager state
    // Note: PermissionManager is a singleton, we need to reset its internal state
    manager = PermissionManager;

    // Initialize if not already
    if (!(manager as any).initialized) {
      manager.initialize();
    }

    // Clear state for clean tests
    (manager as any).state = {
      grantsGiven: [],
      grantsReceived: [],
      pendingRequests: [],
      outgoingRequests: [],
      rules: [],
      preferences: {
        defaultBehavior: 'prompt',
        trustedUsers: [],
        blockedUsers: [],
        autoApproveSameCanvas: false,
        autoApproveFriends: false,
        notifyOnRequest: true,
        showRequestCount: true
      }
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // ==================
  // Permission Checking
  // ==================

  describe('checkPermission', () => {
    it('should allow self-permission', () => {
      const result = manager.checkPermission({
        fromUserId: 'user-1',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope
      });

      expect(result.allowed).toBe(true);
      expect(result.reason).toBe('self-permission');
    });

    it('should allow same-device communication', () => {
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'device-1',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);
      vi.mocked(getDeviceId).mockReturnValue('device-1');

      const result = manager.checkPermission({
        fromUserId: 'user-1',
        toUserId: 'user-2',
        scope: 'event' as PermissionScope
      });

      expect(result.allowed).toBe(true);
      expect(result.reason).toBe('same-device');
    });

    it('should deny blocked users', () => {
      // Add user to blocked list
      (manager as any).state.preferences.blockedUsers = ['blocked-user'];

      const result = manager.checkPermission({
        fromUserId: 'blocked-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope
      });

      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('rule-deny');
      expect(result.message).toBe('User is blocked');
    });

    it('should allow trusted users', () => {
      // Override same-device check to test trusted users
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'different-device',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);
      vi.mocked(getDeviceId).mockReturnValue('device-1');

      // Add user to trusted list
      (manager as any).state.preferences.trustedUsers = ['trusted-user'];

      const result = manager.checkPermission({
        fromUserId: 'trusted-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope
      });

      expect(result.allowed).toBe(true);
      expect(result.reason).toBe('rule-allow');
      expect(result.message).toBe('User is trusted');
    });

    it('should return no-permission for unknown users', () => {
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'different-device',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);

      const result = manager.checkPermission({
        fromUserId: 'unknown-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope
      });

      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('no-permission');
    });
  });

  // ==================
  // Grant Management
  // ==================

  describe('grants', () => {
    it('should find and validate existing grant', () => {
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'different-device',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);

      // Add a grant
      const grant: PermissionGrant = {
        id: 'grant-1',
        requestId: 'request-1',
        granterId: 'user-1',
        granterName: 'testuser',
        granteeId: 'other-user',
        granteeName: 'otheruser',
        targetType: 'user',
        scope: 'event',
        eventTypes: ['*'],
        canvasId: null,
        widgetId: null,
        createdAt: Date.now(),
        expiresAt: null,
        isActive: true,
        usageCount: 0,
        maxUses: null,
        bidirectional: false
      };
      (manager as any).state.grantsGiven.push(grant);

      const result = manager.checkPermission({
        fromUserId: 'other-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope,
        eventType: 'test-event'
      });

      expect(result.allowed).toBe(true);
      expect(result.reason).toBe('grant-exists');
      expect(result.grant).toBeDefined();
    });

    it('should reject revoked grants', () => {
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'different-device',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);

      // Add a revoked grant
      const grant: PermissionGrant = {
        id: 'grant-1',
        requestId: 'request-1',
        granterId: 'user-1',
        granterName: 'testuser',
        granteeId: 'other-user',
        granteeName: 'otheruser',
        targetType: 'user',
        scope: 'event',
        eventTypes: ['*'],
        canvasId: null,
        widgetId: null,
        createdAt: Date.now(),
        expiresAt: null,
        isActive: false, // Revoked
        usageCount: 0,
        maxUses: null,
        bidirectional: false
      };
      (manager as any).state.grantsGiven.push(grant);

      const result = manager.checkPermission({
        fromUserId: 'other-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope
      });

      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('no-permission');
    });

    it('should reject expired grants', () => {
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'different-device',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);

      // Add an expired grant
      const grant: PermissionGrant = {
        id: 'grant-1',
        requestId: 'request-1',
        granterId: 'user-1',
        granterName: 'testuser',
        granteeId: 'other-user',
        granteeName: 'otheruser',
        targetType: 'user',
        scope: 'event',
        eventTypes: ['*'],
        canvasId: null,
        widgetId: null,
        createdAt: Date.now() - 100000,
        expiresAt: Date.now() - 1000, // Expired
        isActive: true,
        usageCount: 0,
        maxUses: null,
        bidirectional: false
      };
      (manager as any).state.grantsGiven.push(grant);

      const result = manager.checkPermission({
        fromUserId: 'other-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope
      });

      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('expired');
    });

    it('should reject grants that exceeded max uses', () => {
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'different-device',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);

      // Add a grant with max uses reached
      const grant: PermissionGrant = {
        id: 'grant-1',
        requestId: 'request-1',
        granterId: 'user-1',
        granterName: 'testuser',
        granteeId: 'other-user',
        granteeName: 'otheruser',
        targetType: 'user',
        scope: 'event',
        eventTypes: ['*'],
        canvasId: null,
        widgetId: null,
        createdAt: Date.now(),
        expiresAt: null,
        isActive: true,
        usageCount: 10,
        maxUses: 10, // Max reached
        bidirectional: false
      };
      (manager as any).state.grantsGiven.push(grant);

      const result = manager.checkPermission({
        fromUserId: 'other-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope
      });

      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('max-uses-reached');
    });

    it('should increment usage count on valid grant', () => {
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'different-device',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);

      // Add a grant
      const grant: PermissionGrant = {
        id: 'grant-1',
        requestId: 'request-1',
        granterId: 'user-1',
        granterName: 'testuser',
        granteeId: 'other-user',
        granteeName: 'otheruser',
        targetType: 'user',
        scope: 'event',
        eventTypes: ['*'],
        canvasId: null,
        widgetId: null,
        createdAt: Date.now(),
        expiresAt: null,
        isActive: true,
        usageCount: 0,
        maxUses: 100,
        bidirectional: false
      };
      (manager as any).state.grantsGiven.push(grant);

      manager.checkPermission({
        fromUserId: 'other-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope
      });

      // Check that usage was incremented
      const updatedGrant = (manager as any).state.grantsGiven[0];
      expect(updatedGrant.usageCount).toBe(1);
    });
  });

  // ==================
  // Permission Rules
  // ==================

  describe('rules', () => {
    it('should apply allow rule for matching conditions', () => {
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'different-device',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);

      // Add an allow rule
      const rule: PermissionRule = {
        id: 'rule-1',
        name: 'Allow test events',
        description: 'Allow test-user for events',
        action: 'allow',
        priority: 100,
        enabled: true,
        conditions: {
          requesters: ['test-user'],
          scopes: ['event']
        },
        createdAt: Date.now(),
        expiresAt: null
      };
      (manager as any).state.rules.push(rule);

      const result = manager.checkPermission({
        fromUserId: 'test-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope
      });

      expect(result.allowed).toBe(true);
      expect(result.reason).toBe('rule-allow');
      expect(result.rule).toBeDefined();
    });

    it('should apply deny rule for matching conditions', () => {
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'different-device',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);

      // Add a deny rule
      const rule: PermissionRule = {
        id: 'rule-1',
        name: 'Deny spam events',
        description: 'Deny spam-user',
        action: 'deny',
        priority: 100,
        enabled: true,
        conditions: {
          requesters: ['spam-user']
        },
        createdAt: Date.now(),
        expiresAt: null
      };
      (manager as any).state.rules.push(rule);

      const result = manager.checkPermission({
        fromUserId: 'spam-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope
      });

      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('rule-deny');
    });

    it('should prioritize higher priority rules', () => {
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'different-device',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);

      // Add two rules with different priorities
      const denyRule: PermissionRule = {
        id: 'rule-deny',
        name: 'Deny all',
        description: 'Deny everyone',
        action: 'deny',
        priority: 50, // Lower priority
        enabled: true,
        conditions: {},
        createdAt: Date.now(),
        expiresAt: null
      };
      const allowRule: PermissionRule = {
        id: 'rule-allow',
        name: 'Allow specific user',
        description: 'Allow special user',
        action: 'allow',
        priority: 100, // Higher priority
        enabled: true,
        conditions: {
          requesters: ['special-user']
        },
        createdAt: Date.now(),
        expiresAt: null
      };
      (manager as any).state.rules.push(denyRule, allowRule);

      const result = manager.checkPermission({
        fromUserId: 'special-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope
      });

      expect(result.allowed).toBe(true);
      expect(result.reason).toBe('rule-allow');
    });

    it('should ignore disabled rules', () => {
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'different-device',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);

      // Add a disabled rule
      const rule: PermissionRule = {
        id: 'rule-1',
        name: 'Disabled rule',
        description: 'This is disabled',
        action: 'allow',
        priority: 100,
        enabled: false, // Disabled
        conditions: {
          requesters: ['test-user']
        },
        createdAt: Date.now(),
        expiresAt: null
      };
      (manager as any).state.rules.push(rule);

      const result = manager.checkPermission({
        fromUserId: 'test-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope
      });

      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('no-permission');
    });

    it('should ignore expired rules', () => {
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'different-device',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);

      // Add an expired rule
      const rule: PermissionRule = {
        id: 'rule-1',
        name: 'Expired rule',
        description: 'This is expired',
        action: 'allow',
        priority: 100,
        enabled: true,
        conditions: {
          requesters: ['test-user']
        },
        createdAt: Date.now() - 100000,
        expiresAt: Date.now() - 1000 // Expired
      };
      (manager as any).state.rules.push(rule);

      const result = manager.checkPermission({
        fromUserId: 'test-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope
      });

      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('no-permission');
    });

    it('should filter by event type in rules', () => {
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'different-device',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);

      // Add a rule with event type filter
      const rule: PermissionRule = {
        id: 'rule-1',
        name: 'Allow specific events',
        description: 'Only allow certain events',
        action: 'allow',
        priority: 100,
        enabled: true,
        conditions: {
          eventTypes: ['allowed-event']
        },
        createdAt: Date.now(),
        expiresAt: null
      };
      (manager as any).state.rules.push(rule);

      // Should allow matching event
      const allowedResult = manager.checkPermission({
        fromUserId: 'test-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope,
        eventType: 'allowed-event'
      });
      expect(allowedResult.allowed).toBe(true);

      // Should not match other events
      const deniedResult = manager.checkPermission({
        fromUserId: 'test-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope,
        eventType: 'other-event'
      });
      expect(deniedResult.allowed).toBe(false);
    });

    it('should filter by canvas ID in rules', () => {
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'different-device',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);

      // Add a rule with canvas filter
      const rule: PermissionRule = {
        id: 'rule-1',
        name: 'Allow specific canvas',
        description: 'Only allow on certain canvas',
        action: 'allow',
        priority: 100,
        enabled: true,
        conditions: {
          canvasIds: ['canvas-123']
        },
        createdAt: Date.now(),
        expiresAt: null
      };
      (manager as any).state.rules.push(rule);

      // Should allow matching canvas
      const allowedResult = manager.checkPermission({
        fromUserId: 'test-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope,
        canvasId: 'canvas-123'
      });
      expect(allowedResult.allowed).toBe(true);

      // Should not match other canvas
      const deniedResult = manager.checkPermission({
        fromUserId: 'test-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope,
        canvasId: 'other-canvas'
      });
      expect(deniedResult.allowed).toBe(false);
    });
  });

  // ==================
  // Permission Requests
  // ==================

  describe('requestPermission', () => {
    it('should create a permission request', () => {
      const request = manager.requestPermission({
        targetId: 'target-user',
        targetType: 'user',
        scope: 'event' as PermissionScope,
        message: 'Please allow me to send events'
      });

      expect(request).toBeDefined();
      expect(request.id).toBeDefined();
      expect(request.requesterId).toBe('user-1');
      expect(request.targetId).toBe('target-user');
      expect(request.scope).toBe('event');
      expect(request.status).toBe('pending');
    });

    it('should add request to outgoing requests', () => {
      const initialCount = (manager as any).state.outgoingRequests.length;

      manager.requestPermission({
        targetId: 'target-user',
        targetType: 'user',
        scope: 'event' as PermissionScope
      });

      expect((manager as any).state.outgoingRequests.length).toBe(initialCount + 1);
    });

    it('should set expiration time if validFor is provided', () => {
      const now = Date.now();
      vi.spyOn(Date, 'now').mockReturnValue(now);

      const request = manager.requestPermission({
        targetId: 'target-user',
        targetType: 'user',
        scope: 'event' as PermissionScope,
        validFor: 3600000 // 1 hour
      });

      expect(request.expiresAt).toBe(now + 3600000);

      vi.restoreAllMocks();
    });
  });

  // ==================
  // Request Handling
  // ==================

  describe('handleIncomingRequest', () => {
    it('should add incoming request to pending requests', () => {
      const request = {
        id: 'incoming-request-1',
        requesterId: 'requester-user',
        requesterName: 'Requester',
        targetId: 'user-1',
        targetType: 'user' as const,
        scope: 'event' as PermissionScope,
        eventTypes: undefined,
        canvasId: undefined,
        widgetId: undefined,
        message: 'Please allow',
        createdAt: Date.now(),
        expiresAt: undefined,
        status: 'pending' as const
      };

      manager.handleIncomingRequest(request);

      const pending = (manager as any).state.pendingRequests;
      expect(pending.length).toBe(1);
      expect(pending[0].id).toBe('incoming-request-1');
    });

    it('should auto-approve requests from trusted users', () => {
      (manager as any).state.preferences.trustedUsers = ['trusted-requester'];

      const request = {
        id: 'trusted-request-1',
        requesterId: 'trusted-requester',
        requesterName: 'Trusted User',
        targetId: 'user-1',
        targetType: 'user' as const,
        scope: 'event' as PermissionScope,
        eventTypes: undefined,
        canvasId: undefined,
        widgetId: undefined,
        message: 'Please allow',
        createdAt: Date.now(),
        expiresAt: undefined,
        status: 'pending' as const
      };

      manager.handleIncomingRequest(request);

      // Should not be in pending (auto-approved)
      const pending = (manager as any).state.pendingRequests;
      expect(pending.length).toBe(0);

      // Should have created a grant
      const grants = (manager as any).state.grantsGiven;
      expect(grants.length).toBe(1);
    });

    it('should auto-deny requests from blocked users', () => {
      (manager as any).state.preferences.blockedUsers = ['blocked-requester'];

      const request = {
        id: 'blocked-request-1',
        requesterId: 'blocked-requester',
        requesterName: 'Blocked User',
        targetId: 'user-1',
        targetType: 'user' as const,
        scope: 'event' as PermissionScope,
        eventTypes: undefined,
        canvasId: undefined,
        widgetId: undefined,
        message: 'Please allow',
        createdAt: Date.now(),
        expiresAt: undefined,
        status: 'pending' as const
      };

      manager.handleIncomingRequest(request);

      // Should not be in pending (auto-denied)
      const pending = (manager as any).state.pendingRequests;
      expect(pending.length).toBe(0);

      // Should not have created a grant
      const grants = (manager as any).state.grantsGiven;
      expect(grants.length).toBe(0);
    });

    it('should not add duplicate requests', () => {
      const request = {
        id: 'duplicate-request-1',
        requesterId: 'requester-user',
        requesterName: 'Requester',
        targetId: 'user-1',
        targetType: 'user' as const,
        scope: 'event' as PermissionScope,
        eventTypes: undefined,
        canvasId: undefined,
        widgetId: undefined,
        message: 'Please allow',
        createdAt: Date.now(),
        expiresAt: undefined,
        status: 'pending' as const
      };

      manager.handleIncomingRequest(request);
      manager.handleIncomingRequest(request); // Duplicate

      const pending = (manager as any).state.pendingRequests;
      expect(pending.length).toBe(1);
    });

    it('should ignore expired requests', () => {
      const request = {
        id: 'expired-request-1',
        requesterId: 'requester-user',
        requesterName: 'Requester',
        targetId: 'user-1',
        targetType: 'user' as const,
        scope: 'event' as PermissionScope,
        eventTypes: undefined,
        canvasId: undefined,
        widgetId: undefined,
        message: 'Please allow',
        createdAt: Date.now() - 100000,
        expiresAt: Date.now() - 1000, // Expired
        status: 'pending' as const
      };

      manager.handleIncomingRequest(request);

      const pending = (manager as any).state.pendingRequests;
      expect(pending.length).toBe(0);
    });
  });

  // ==================
  // Request Approval
  // ==================

  describe('approveRequest', () => {
    it('should approve a pending request and create grant', () => {
      // Add a pending request
      const request = {
        id: 'request-to-approve',
        requesterId: 'requester-user',
        requesterName: 'Requester',
        targetId: 'user-1',
        targetType: 'user' as const,
        scope: 'event' as PermissionScope,
        eventTypes: undefined,
        canvasId: undefined,
        widgetId: undefined,
        message: 'Please allow',
        createdAt: Date.now(),
        expiresAt: undefined,
        status: 'pending' as const
      };
      (manager as any).state.pendingRequests.push(request);

      const grant = manager.approveRequest('request-to-approve');

      expect(grant).toBeDefined();
      expect(grant!.granteeId).toBe('requester-user');
      expect(grant!.granterId).toBe('user-1');
      expect(grant!.isActive).toBe(true);
    });

    it('should remove request from pending after approval', () => {
      const request = {
        id: 'request-to-approve-2',
        requesterId: 'requester-user',
        requesterName: 'Requester',
        targetId: 'user-1',
        targetType: 'user' as const,
        scope: 'event' as PermissionScope,
        eventTypes: undefined,
        canvasId: undefined,
        widgetId: undefined,
        message: 'Please allow',
        createdAt: Date.now(),
        expiresAt: undefined,
        status: 'pending' as const
      };
      (manager as any).state.pendingRequests.push(request);

      manager.approveRequest('request-to-approve-2');

      const pending = (manager as any).state.pendingRequests;
      expect(pending.find((r: any) => r.id === 'request-to-approve-2')).toBeUndefined();
    });

    it('should return null for non-existent request', () => {
      const grant = manager.approveRequest('non-existent-request');
      expect(grant).toBeNull();
    });

    it('should create bidirectional grants when requested', () => {
      const request = {
        id: 'bidirectional-request',
        requesterId: 'requester-user',
        requesterName: 'Requester',
        targetId: 'user-1',
        targetType: 'user' as const,
        scope: 'event' as PermissionScope,
        eventTypes: undefined,
        canvasId: undefined,
        widgetId: undefined,
        message: 'Please allow',
        createdAt: Date.now(),
        expiresAt: undefined,
        status: 'pending' as const
      };
      (manager as any).state.pendingRequests.push(request);

      manager.approveRequest('bidirectional-request', { bidirectional: true });

      const grantsGiven = (manager as any).state.grantsGiven;
      const grantsReceived = (manager as any).state.grantsReceived;

      expect(grantsGiven.length).toBe(1);
      expect(grantsReceived.length).toBe(1);
      expect(grantsGiven[0].bidirectional).toBe(true);
      expect(grantsReceived[0].bidirectional).toBe(true);
    });

    it('should set duration on grant when provided', () => {
      const now = Date.now();
      vi.spyOn(Date, 'now').mockReturnValue(now);

      const request = {
        id: 'duration-request',
        requesterId: 'requester-user',
        requesterName: 'Requester',
        targetId: 'user-1',
        targetType: 'user' as const,
        scope: 'event' as PermissionScope,
        eventTypes: undefined,
        canvasId: undefined,
        widgetId: undefined,
        message: 'Please allow',
        createdAt: now,
        expiresAt: undefined,
        status: 'pending' as const
      };
      (manager as any).state.pendingRequests.push(request);

      const grant = manager.approveRequest('duration-request', { duration: 3600000 });

      expect(grant!.expiresAt).toBe(now + 3600000);

      vi.restoreAllMocks();
    });

    it('should set maxUses on grant when provided', () => {
      const request = {
        id: 'maxuses-request',
        requesterId: 'requester-user',
        requesterName: 'Requester',
        targetId: 'user-1',
        targetType: 'user' as const,
        scope: 'event' as PermissionScope,
        eventTypes: undefined,
        canvasId: undefined,
        widgetId: undefined,
        message: 'Please allow',
        createdAt: Date.now(),
        expiresAt: undefined,
        status: 'pending' as const
      };
      (manager as any).state.pendingRequests.push(request);

      const grant = manager.approveRequest('maxuses-request', { maxUses: 100 });

      expect(grant!.maxUses).toBe(100);
      expect(grant!.usageCount).toBe(0);
    });
  });

  // ==================
  // Lifecycle
  // ==================

  describe('lifecycle', () => {
    it('should initialize only once', () => {
      const consoleSpy = vi.spyOn(console, 'warn');

      manager.initialize();
      manager.initialize(); // Second call should warn

      expect(consoleSpy).toHaveBeenCalledWith('[PermissionManager] Already initialized');
    });

    it('should clean up on shutdown', () => {
      // Setup interval
      (manager as any).cleanupInterval = setInterval(() => {}, 1000);

      manager.shutdown();

      expect((manager as any).cleanupInterval).toBeNull();
      expect((manager as any).initialized).toBe(false);
    });
  });

  // ==================
  // Edge Cases
  // ==================

  describe('edge cases', () => {
    it('should handle scope "all" in grants', () => {
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'different-device',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);

      // Add a grant with scope 'all'
      const grant: PermissionGrant = {
        id: 'grant-all',
        requestId: 'request-1',
        granterId: 'user-1',
        granterName: 'testuser',
        granteeId: 'other-user',
        granteeName: 'otheruser',
        targetType: 'user',
        scope: 'all',
        eventTypes: ['*'],
        canvasId: null,
        widgetId: null,
        createdAt: Date.now(),
        expiresAt: null,
        isActive: true,
        usageCount: 0,
        maxUses: null,
        bidirectional: false
      };
      (manager as any).state.grantsGiven.push(grant);

      // Should allow any scope
      const eventsResult = manager.checkPermission({
        fromUserId: 'other-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope
      });
      expect(eventsResult.allowed).toBe(true);

      const stateResult = manager.checkPermission({
        fromUserId: 'other-user',
        toUserId: 'user-1',
        scope: 'state' as PermissionScope
      });
      expect(stateResult.allowed).toBe(true);
    });

    it('should handle wildcard event types in grants', () => {
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'different-device',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);

      const grant: PermissionGrant = {
        id: 'grant-wildcard',
        requestId: 'request-1',
        granterId: 'user-1',
        granterName: 'testuser',
        granteeId: 'other-user',
        granteeName: 'otheruser',
        targetType: 'user',
        scope: 'event',
        eventTypes: ['*'], // Wildcard
        canvasId: null,
        widgetId: null,
        createdAt: Date.now(),
        expiresAt: null,
        isActive: true,
        usageCount: 0,
        maxUses: null,
        bidirectional: false
      };
      (manager as any).state.grantsGiven.push(grant);

      // Should allow any event type
      const result = manager.checkPermission({
        fromUserId: 'other-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope,
        eventType: 'any-random-event'
      });
      expect(result.allowed).toBe(true);
    });

    it('should handle canvas-specific grants', () => {
      vi.mocked(getIdentity).mockReturnValue({
        deviceId: 'different-device',
        tabId: 'tab-1',
        userId: 'user-1',
        sessionId: 'session-1'
      } as any);

      const grant: PermissionGrant = {
        id: 'grant-canvas',
        requestId: 'request-1',
        granterId: 'user-1',
        granterName: 'testuser',
        granteeId: 'other-user',
        granteeName: 'otheruser',
        targetType: 'user',
        scope: 'event',
        eventTypes: ['*'],
        canvasId: 'canvas-specific', // Canvas-specific
        widgetId: null,
        createdAt: Date.now(),
        expiresAt: null,
        isActive: true,
        usageCount: 0,
        maxUses: null,
        bidirectional: false
      };
      (manager as any).state.grantsGiven.push(grant);

      // Should allow for matching canvas
      const allowedResult = manager.checkPermission({
        fromUserId: 'other-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope,
        canvasId: 'canvas-specific'
      });
      expect(allowedResult.allowed).toBe(true);

      // Should deny for different canvas
      const deniedResult = manager.checkPermission({
        fromUserId: 'other-user',
        toUserId: 'user-1',
        scope: 'event' as PermissionScope,
        canvasId: 'other-canvas'
      });
      expect(deniedResult.allowed).toBe(false);
    });
  });
});
