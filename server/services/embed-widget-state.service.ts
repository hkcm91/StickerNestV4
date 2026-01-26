/**
 * StickerNest v2 - Embed Widget State Service
 *
 * Manages persistent state for embedded widgets, enabling save state
 * functionality for purchasers of widget embeds.
 *
 * @version 1.0.0
 */

import { db } from '../db/client.js';
import { log } from '../utils/logger.js';
import type { Prisma } from '@prisma/client';

// =============================================================================
// Types
// =============================================================================

export interface EmbedState {
  id: string;
  tokenId: string;
  namespace: string;
  state: Record<string, unknown>;
  version: number;
  sizeBytes: number;
  lastSyncedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface GetStateOptions {
  tokenId: string;
  namespace?: string;
}

export interface SaveStateOptions {
  tokenId: string;
  namespace?: string;
  state: Record<string, unknown>;
  version?: number;
}

export interface DeleteStateOptions {
  tokenId: string;
  namespace?: string;
}

export interface StateQuota {
  quotaBytes: number;
  usedBytes: number;
  remainingBytes: number;
  percentUsed: number;
}

export interface SaveStateResult {
  success: boolean;
  state: EmbedState | null;
  error: string | null;
  quotaExceeded?: boolean;
  currentQuota?: StateQuota;
}

export interface GetStateResult {
  success: boolean;
  state: EmbedState | null;
  error: string | null;
}

// =============================================================================
// Embed Widget State Service
// =============================================================================

class EmbedWidgetStateService {
  /**
   * Get state for a token and namespace
   */
  async getState(options: GetStateOptions): Promise<GetStateResult> {
    const { tokenId, namespace = 'default' } = options;

    try {
      const stateRecord = await db.widgetEmbedState.findUnique({
        where: {
          tokenId_namespace: {
            tokenId,
            namespace,
          },
        },
      });

      if (!stateRecord) {
        return {
          success: true,
          state: null,
          error: null,
        };
      }

      return {
        success: true,
        state: {
          id: stateRecord.id,
          tokenId: stateRecord.tokenId,
          namespace: stateRecord.namespace,
          state: stateRecord.state as Record<string, unknown>,
          version: stateRecord.version,
          sizeBytes: stateRecord.sizeBytes,
          lastSyncedAt: stateRecord.lastSyncedAt,
          createdAt: stateRecord.createdAt,
          updatedAt: stateRecord.updatedAt,
        },
        error: null,
      };
    } catch (error) {
      log.error('Failed to get embed state', { tokenId, namespace, error });
      return {
        success: false,
        state: null,
        error: error instanceof Error ? error.message : 'Failed to get state',
      };
    }
  }

  /**
   * Get all states for a token (all namespaces)
   */
  async getAllStates(tokenId: string): Promise<{ success: boolean; states: EmbedState[]; error: string | null }> {
    try {
      const stateRecords = await db.widgetEmbedState.findMany({
        where: { tokenId },
        orderBy: { namespace: 'asc' },
      });

      return {
        success: true,
        states: stateRecords.map((record) => ({
          id: record.id,
          tokenId: record.tokenId,
          namespace: record.namespace,
          state: record.state as Record<string, unknown>,
          version: record.version,
          sizeBytes: record.sizeBytes,
          lastSyncedAt: record.lastSyncedAt,
          createdAt: record.createdAt,
          updatedAt: record.updatedAt,
        })),
        error: null,
      };
    } catch (error) {
      log.error('Failed to get all embed states', { tokenId, error });
      return {
        success: false,
        states: [],
        error: error instanceof Error ? error.message : 'Failed to get states',
      };
    }
  }

  /**
   * Save state for a token and namespace (upsert)
   */
  async saveState(options: SaveStateOptions): Promise<SaveStateResult> {
    const { tokenId, namespace = 'default', state, version } = options;

    try {
      // First, check quota
      const quota = await this.getQuota(tokenId);
      if (!quota) {
        return {
          success: false,
          state: null,
          error: 'Token not found',
        };
      }

      // Calculate new state size
      const stateJson = JSON.stringify(state);
      const newSizeBytes = Buffer.byteLength(stateJson, 'utf8');

      // Get existing state size for this namespace (if any)
      const existingState = await db.widgetEmbedState.findUnique({
        where: {
          tokenId_namespace: {
            tokenId,
            namespace,
          },
        },
        select: { sizeBytes: true, version: true },
      });

      const existingSizeBytes = existingState?.sizeBytes ?? 0;
      const sizeDelta = newSizeBytes - existingSizeBytes;
      const projectedUsed = quota.usedBytes + sizeDelta;

      // Check if this would exceed quota
      if (projectedUsed > quota.quotaBytes) {
        return {
          success: false,
          state: null,
          error: 'State quota exceeded',
          quotaExceeded: true,
          currentQuota: quota,
        };
      }

      // Optimistic locking: if version is provided, ensure it matches
      if (version !== undefined && existingState && existingState.version !== version) {
        return {
          success: false,
          state: null,
          error: 'Version conflict - state was modified by another request',
        };
      }

      // Upsert the state
      const savedState = await db.widgetEmbedState.upsert({
        where: {
          tokenId_namespace: {
            tokenId,
            namespace,
          },
        },
        create: {
          tokenId,
          namespace,
          state: state as Prisma.InputJsonValue,
          version: 1,
          sizeBytes: newSizeBytes,
        },
        update: {
          state: state as Prisma.InputJsonValue,
          version: { increment: 1 },
          sizeBytes: newSizeBytes,
        },
      });

      // Update used bytes on token (the trigger should handle this, but we'll update for safety)
      await db.widgetEmbedToken.update({
        where: { id: tokenId },
        data: {
          stateUsedBytes: {
            increment: sizeDelta,
          },
        },
      });

      log.info('Embed state saved', {
        tokenId,
        namespace,
        sizeBytes: newSizeBytes,
        version: savedState.version,
      });

      return {
        success: true,
        state: {
          id: savedState.id,
          tokenId: savedState.tokenId,
          namespace: savedState.namespace,
          state: savedState.state as Record<string, unknown>,
          version: savedState.version,
          sizeBytes: savedState.sizeBytes,
          lastSyncedAt: savedState.lastSyncedAt,
          createdAt: savedState.createdAt,
          updatedAt: savedState.updatedAt,
        },
        error: null,
        currentQuota: {
          quotaBytes: quota.quotaBytes,
          usedBytes: projectedUsed,
          remainingBytes: quota.quotaBytes - projectedUsed,
          percentUsed: Math.round((projectedUsed / quota.quotaBytes) * 100),
        },
      };
    } catch (error) {
      log.error('Failed to save embed state', { tokenId, namespace, error });
      return {
        success: false,
        state: null,
        error: error instanceof Error ? error.message : 'Failed to save state',
      };
    }
  }

  /**
   * Delete state for a token and namespace
   */
  async deleteState(options: DeleteStateOptions): Promise<{ success: boolean; error: string | null }> {
    const { tokenId, namespace } = options;

    try {
      if (namespace) {
        // Delete specific namespace
        const existing = await db.widgetEmbedState.findUnique({
          where: {
            tokenId_namespace: {
              tokenId,
              namespace,
            },
          },
          select: { sizeBytes: true },
        });

        if (!existing) {
          return { success: true, error: null }; // Already deleted
        }

        await db.widgetEmbedState.delete({
          where: {
            tokenId_namespace: {
              tokenId,
              namespace,
            },
          },
        });

        // Update used bytes on token
        await db.widgetEmbedToken.update({
          where: { id: tokenId },
          data: {
            stateUsedBytes: {
              decrement: existing.sizeBytes,
            },
          },
        });

        log.info('Embed state deleted', { tokenId, namespace });
      } else {
        // Delete all namespaces for this token
        const allStates = await db.widgetEmbedState.findMany({
          where: { tokenId },
          select: { sizeBytes: true },
        });

        const totalSize = allStates.reduce((sum, s) => sum + s.sizeBytes, 0);

        await db.widgetEmbedState.deleteMany({
          where: { tokenId },
        });

        // Reset used bytes on token
        await db.widgetEmbedToken.update({
          where: { id: tokenId },
          data: {
            stateUsedBytes: 0,
          },
        });

        log.info('All embed states deleted', { tokenId, totalSize });
      }

      return { success: true, error: null };
    } catch (error) {
      log.error('Failed to delete embed state', { tokenId, namespace, error });
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete state',
      };
    }
  }

  /**
   * Get quota information for a token
   */
  async getQuota(tokenId: string): Promise<StateQuota | null> {
    try {
      const token = await db.widgetEmbedToken.findUnique({
        where: { id: tokenId },
        select: {
          stateQuotaBytes: true,
          stateUsedBytes: true,
        },
      });

      if (!token) {
        return null;
      }

      return {
        quotaBytes: token.stateQuotaBytes,
        usedBytes: token.stateUsedBytes,
        remainingBytes: token.stateQuotaBytes - token.stateUsedBytes,
        percentUsed: Math.round((token.stateUsedBytes / token.stateQuotaBytes) * 100),
      };
    } catch (error) {
      log.error('Failed to get quota', { tokenId, error });
      return null;
    }
  }

  /**
   * Patch state (merge with existing state)
   */
  async patchState(options: SaveStateOptions): Promise<SaveStateResult> {
    const { tokenId, namespace = 'default', state: patchData, version } = options;

    try {
      // Get existing state
      const existing = await this.getState({ tokenId, namespace });

      // Merge with patch data
      const mergedState = {
        ...(existing.state?.state ?? {}),
        ...patchData,
      };

      // Save merged state
      return this.saveState({
        tokenId,
        namespace,
        state: mergedState,
        version: version ?? existing.state?.version,
      });
    } catch (error) {
      log.error('Failed to patch embed state', { tokenId, namespace, error });
      return {
        success: false,
        state: null,
        error: error instanceof Error ? error.message : 'Failed to patch state',
      };
    }
  }

  /**
   * List all namespaces for a token
   */
  async listNamespaces(tokenId: string): Promise<{ success: boolean; namespaces: string[]; error: string | null }> {
    try {
      const states = await db.widgetEmbedState.findMany({
        where: { tokenId },
        select: { namespace: true },
        orderBy: { namespace: 'asc' },
      });

      return {
        success: true,
        namespaces: states.map((s) => s.namespace),
        error: null,
      };
    } catch (error) {
      log.error('Failed to list namespaces', { tokenId, error });
      return {
        success: false,
        namespaces: [],
        error: error instanceof Error ? error.message : 'Failed to list namespaces',
      };
    }
  }
}

// Export singleton instance
export const embedWidgetStateService = new EmbedWidgetStateService();
export default embedWidgetStateService;
