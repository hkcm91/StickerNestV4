/**
 * StickerNest v5 - Secure Credential Service
 *
 * Manages secure storage and access to API credentials.
 * Implements the credential service interface with encryption at rest
 * and widget-based access control.
 *
 * Security Features:
 * - Credentials encrypted using Web Crypto API before storage
 * - Encryption key derived from user-specific data
 * - Widgets never receive raw API keys
 * - All API calls proxied through the platform
 * - Comprehensive audit trail of credential usage
 *
 * @module platform/credentials/CredentialService
 * @version 5.0.0
 */

import type { PlatformResult, PlatformError } from '../types';
import { generateSecureToken } from '../utils/security';
import { STORAGE_KEYS } from '../utils/constants';
import type {
  ICredentialService,
  StoredCredential,
  DecryptedCredential,
  CredentialMetadata,
  CredentialType,
  CredentialGrant,
  CredentialGrantRequest,
  CredentialAccessCheck,
  CredentialPermissionLevel,
  ApiOperation,
  ProxyApiRequest,
  ProxyApiResponse,
  CredentialEvent,
  CREDENTIAL_TYPE_REGISTRY,
} from './types';

// ============================================================================
// Constants
// ============================================================================

/**
 * Storage key prefix for credentials
 */
const CREDENTIAL_STORAGE_PREFIX = 'stickernest:credentials';
const GRANT_STORAGE_PREFIX = 'stickernest:credential-grants';

/**
 * Error codes specific to credential operations
 */
export const CREDENTIAL_ERROR_CODES = {
  NOT_FOUND: 'CREDENTIAL_NOT_FOUND',
  ALREADY_EXISTS: 'CREDENTIAL_ALREADY_EXISTS',
  ENCRYPTION_FAILED: 'CREDENTIAL_ENCRYPTION_FAILED',
  DECRYPTION_FAILED: 'CREDENTIAL_DECRYPTION_FAILED',
  INVALID_DATA: 'CREDENTIAL_INVALID_DATA',
  NO_ACCESS: 'CREDENTIAL_NO_ACCESS',
  GRANT_NOT_FOUND: 'GRANT_NOT_FOUND',
  GRANT_EXPIRED: 'GRANT_EXPIRED',
  DAILY_LIMIT_EXCEEDED: 'DAILY_LIMIT_EXCEEDED',
  OPERATION_NOT_ALLOWED: 'OPERATION_NOT_ALLOWED',
  PROXY_FAILED: 'PROXY_FAILED',
} as const;

// ============================================================================
// Encryption Utilities (Web Crypto API)
// ============================================================================

/**
 * Derive an encryption key from user ID and a salt
 * Uses PBKDF2 for key derivation
 */
async function deriveEncryptionKey(
  userId: string,
  salt: Uint8Array
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(userId) as BufferSource,
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt data using AES-GCM
 */
async function encryptData(
  data: string,
  userId: string
): Promise<{ encrypted: string; salt: string; iv: string }> {
  const encoder = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const key = await deriveEncryptionKey(userId, salt);

  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(data)
  );

  return {
    encrypted: bufferToBase64(encryptedBuffer),
    salt: bufferToBase64(salt),
    iv: bufferToBase64(iv),
  };
}

/**
 * Decrypt data using AES-GCM
 */
async function decryptData(
  encrypted: string,
  salt: string,
  iv: string,
  userId: string
): Promise<string> {
  const decoder = new TextDecoder();
  const saltBuffer = base64ToBuffer(salt);
  const ivBuffer = base64ToBuffer(iv);
  const encryptedBuffer = base64ToBuffer(encrypted);

  const key = await deriveEncryptionKey(userId, saltBuffer);

  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBuffer as BufferSource },
    key,
    encryptedBuffer as BufferSource
  );

  return decoder.decode(decryptedBuffer);
}

/**
 * Convert ArrayBuffer to base64 string
 */
function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  bytes.forEach(byte => binary += String.fromCharCode(byte));
  return btoa(binary);
}

/**
 * Convert base64 string to ArrayBuffer
 */
function base64ToBuffer(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Create a platform error
 */
function createError(code: string, message: string, recoverable = true): PlatformError {
  return { code, message, recoverable };
}

/**
 * Get today's date string for daily limit tracking
 */
function getTodayString(): string {
  return new Date().toISOString().split('T')[0];
}

/**
 * Check if a date string is today
 */
function isToday(dateString: string): boolean {
  return dateString.startsWith(getTodayString());
}

// ============================================================================
// SecureCredentialService Class
// ============================================================================

/**
 * Secure credential service implementation
 *
 * Manages encrypted credential storage and widget access grants.
 * All operations are scoped to a specific user.
 */
export class SecureCredentialService implements ICredentialService {
  private userId: string;
  private eventListeners: Set<(event: CredentialEvent) => void> = new Set();

  // In-memory cache for performance (credentials are still stored encrypted)
  private credentialCache: Map<string, StoredCredential> = new Map();
  private grantCache: Map<string, CredentialGrant> = new Map();
  private cacheInitialized = false;

  constructor(userId: string) {
    this.userId = userId;
  }

  // ============================================================================
  // Initialization
  // ============================================================================

  /**
   * Initialize the service and load cached data
   */
  private async ensureInitialized(): Promise<void> {
    if (this.cacheInitialized) return;

    try {
      // Load credentials from storage
      const credentialsJson = localStorage.getItem(
        `${CREDENTIAL_STORAGE_PREFIX}:${this.userId}`
      );
      if (credentialsJson) {
        const credentials: StoredCredential[] = JSON.parse(credentialsJson);
        credentials.forEach(cred => this.credentialCache.set(cred.id, cred));
      }

      // Load grants from storage
      const grantsJson = localStorage.getItem(
        `${GRANT_STORAGE_PREFIX}:${this.userId}`
      );
      if (grantsJson) {
        const grants: CredentialGrant[] = JSON.parse(grantsJson);
        grants.forEach(grant => this.grantCache.set(grant.id, grant));
      }

      this.cacheInitialized = true;
    } catch (error) {
      console.error('[CredentialService] Failed to initialize:', error);
      this.cacheInitialized = true; // Prevent repeated failures
    }
  }

  /**
   * Persist credentials to storage
   */
  private async persistCredentials(): Promise<void> {
    const credentials = Array.from(this.credentialCache.values());
    localStorage.setItem(
      `${CREDENTIAL_STORAGE_PREFIX}:${this.userId}`,
      JSON.stringify(credentials)
    );
  }

  /**
   * Persist grants to storage
   */
  private async persistGrants(): Promise<void> {
    const grants = Array.from(this.grantCache.values());
    localStorage.setItem(
      `${GRANT_STORAGE_PREFIX}:${this.userId}`,
      JSON.stringify(grants)
    );
  }

  /**
   * Emit an event to all listeners
   */
  private emitEvent(event: CredentialEvent): void {
    this.eventListeners.forEach(listener => {
      try {
        listener(event);
      } catch (error) {
        console.error('[CredentialService] Event listener error:', error);
      }
    });
  }

  // ============================================================================
  // Credential Management
  // ============================================================================

  async storeCredential(
    type: CredentialType,
    data: DecryptedCredential,
    name: string,
    metadata?: Partial<CredentialMetadata>
  ): Promise<PlatformResult<StoredCredential>> {
    await this.ensureInitialized();

    try {
      // Validate required fields based on credential type
      if (!data.apiKey && !data.accessToken) {
        return {
          success: false,
          error: createError(
            CREDENTIAL_ERROR_CODES.INVALID_DATA,
            'Credential must have either apiKey or accessToken'
          ),
        };
      }

      // Encrypt the credential data
      const dataJson = JSON.stringify(data);
      const { encrypted, salt, iv } = await encryptData(dataJson, this.userId);

      // Create the stored credential
      const now = new Date().toISOString();
      const credential: StoredCredential = {
        id: generateSecureToken(16),
        userId: this.userId,
        type,
        name,
        encryptedData: JSON.stringify({ encrypted, salt, iv }),
        metadata: {
          ...metadata,
          stats: {
            totalRequests: 0,
          },
        },
        createdAt: now,
        updatedAt: now,
        isActive: true,
      };

      // Store in cache and persist
      this.credentialCache.set(credential.id, credential);
      await this.persistCredentials();

      // Emit event
      this.emitEvent({ type: 'credential:stored', payload: { credential } });

      console.log(`[CredentialService] Stored credential: ${name} (${type})`);

      return { success: true, data: credential };
    } catch (error) {
      console.error('[CredentialService] Failed to store credential:', error);
      return {
        success: false,
        error: createError(
          CREDENTIAL_ERROR_CODES.ENCRYPTION_FAILED,
          'Failed to encrypt and store credential'
        ),
      };
    }
  }

  async updateCredential(
    credentialId: string,
    updates: {
      data?: DecryptedCredential;
      name?: string;
      metadata?: Partial<CredentialMetadata>;
      isActive?: boolean;
    }
  ): Promise<PlatformResult<StoredCredential>> {
    await this.ensureInitialized();

    const credential = this.credentialCache.get(credentialId);
    if (!credential) {
      return {
        success: false,
        error: createError(
          CREDENTIAL_ERROR_CODES.NOT_FOUND,
          'Credential not found'
        ),
      };
    }

    try {
      // Update encrypted data if provided
      if (updates.data) {
        const dataJson = JSON.stringify(updates.data);
        const { encrypted, salt, iv } = await encryptData(dataJson, this.userId);
        credential.encryptedData = JSON.stringify({ encrypted, salt, iv });
      }

      // Update other fields
      if (updates.name !== undefined) credential.name = updates.name;
      if (updates.isActive !== undefined) credential.isActive = updates.isActive;
      if (updates.metadata) {
        credential.metadata = { ...credential.metadata, ...updates.metadata };
      }
      credential.updatedAt = new Date().toISOString();

      // Persist changes
      await this.persistCredentials();

      // Emit event
      this.emitEvent({ type: 'credential:updated', payload: { credential } });

      return { success: true, data: credential };
    } catch (error) {
      console.error('[CredentialService] Failed to update credential:', error);
      return {
        success: false,
        error: createError(
          CREDENTIAL_ERROR_CODES.ENCRYPTION_FAILED,
          'Failed to update credential'
        ),
      };
    }
  }

  async deleteCredential(credentialId: string): Promise<PlatformResult<void>> {
    await this.ensureInitialized();

    if (!this.credentialCache.has(credentialId)) {
      return {
        success: false,
        error: createError(
          CREDENTIAL_ERROR_CODES.NOT_FOUND,
          'Credential not found'
        ),
      };
    }

    // Delete all grants for this credential
    const grants = Array.from(this.grantCache.values());
    for (const grant of grants) {
      if (grant.credentialId === credentialId) {
        this.grantCache.delete(grant.id);
        this.emitEvent({ type: 'grant:revoked', payload: { grantId: grant.id } });
      }
    }
    await this.persistGrants();

    // Delete the credential
    this.credentialCache.delete(credentialId);
    await this.persistCredentials();

    // Emit event
    this.emitEvent({ type: 'credential:deleted', payload: { credentialId } });

    console.log(`[CredentialService] Deleted credential: ${credentialId}`);

    return { success: true };
  }

  async listCredentials(): Promise<PlatformResult<StoredCredential[]>> {
    await this.ensureInitialized();

    // Return credentials without the encrypted data visible
    const credentials = Array.from(this.credentialCache.values()).map(cred => ({
      ...cred,
      // Don't expose raw encrypted data in list
      encryptedData: '[ENCRYPTED]',
    }));

    return { success: true, data: credentials };
  }

  async getCredential(credentialId: string): Promise<PlatformResult<StoredCredential>> {
    await this.ensureInitialized();

    const credential = this.credentialCache.get(credentialId);
    if (!credential) {
      return {
        success: false,
        error: createError(
          CREDENTIAL_ERROR_CODES.NOT_FOUND,
          'Credential not found'
        ),
      };
    }

    // Return without raw encrypted data
    return {
      success: true,
      data: {
        ...credential,
        encryptedData: '[ENCRYPTED]',
      },
    };
  }

  async hasCredentialType(type: CredentialType): Promise<PlatformResult<boolean>> {
    await this.ensureInitialized();

    const hasType = Array.from(this.credentialCache.values()).some(
      cred => cred.type === type && cred.isActive
    );

    return { success: true, data: hasType };
  }

  /**
   * Get decrypted credential data (internal use only)
   * This should NEVER be exposed to widgets
   */
  private async getDecryptedCredential(
    credentialId: string
  ): Promise<PlatformResult<{ credential: StoredCredential; data: DecryptedCredential }>> {
    await this.ensureInitialized();

    const credential = this.credentialCache.get(credentialId);
    if (!credential) {
      return {
        success: false,
        error: createError(
          CREDENTIAL_ERROR_CODES.NOT_FOUND,
          'Credential not found'
        ),
      };
    }

    if (!credential.isActive) {
      return {
        success: false,
        error: createError(
          CREDENTIAL_ERROR_CODES.NO_ACCESS,
          'Credential is inactive'
        ),
      };
    }

    try {
      const { encrypted, salt, iv } = JSON.parse(credential.encryptedData);
      const decryptedJson = await decryptData(encrypted, salt, iv, this.userId);
      const data: DecryptedCredential = JSON.parse(decryptedJson);

      return { success: true, data: { credential, data } };
    } catch (error) {
      console.error('[CredentialService] Failed to decrypt credential:', error);
      return {
        success: false,
        error: createError(
          CREDENTIAL_ERROR_CODES.DECRYPTION_FAILED,
          'Failed to decrypt credential'
        ),
      };
    }
  }

  // ============================================================================
  // Grant Management
  // ============================================================================

  async grantWidgetAccess(
    credentialId: string,
    request: CredentialGrantRequest,
    options?: {
      permissionLevel?: CredentialPermissionLevel;
      allowedOperations?: ApiOperation[];
      dailyLimit?: number;
      expiresAt?: string | null;
      notes?: string;
    }
  ): Promise<PlatformResult<CredentialGrant>> {
    await this.ensureInitialized();

    // Verify credential exists
    const credential = this.credentialCache.get(credentialId);
    if (!credential) {
      return {
        success: false,
        error: createError(
          CREDENTIAL_ERROR_CODES.NOT_FOUND,
          'Credential not found'
        ),
      };
    }

    // Check for existing grant
    const existingGrant = Array.from(this.grantCache.values()).find(
      g => g.credentialId === credentialId &&
           g.widgetId === request.widgetId &&
           g.canvasId === request.canvasId &&
           g.isActive
    );

    if (existingGrant) {
      // Update existing grant instead of creating new
      return this.updateGrant(existingGrant.id, {
        permissionLevel: options?.permissionLevel,
        allowedOperations: options?.allowedOperations,
        dailyRequestLimit: options?.dailyLimit,
        expiresAt: options?.expiresAt,
        notes: options?.notes,
        isActive: true,
      });
    }

    // Create new grant
    const now = new Date().toISOString();
    const grant: CredentialGrant = {
      id: generateSecureToken(16),
      userId: this.userId,
      credentialId,
      credentialType: credential.type,
      widgetId: request.widgetId,
      widgetName: request.widgetName,
      canvasId: request.canvasId,
      permissionLevel: options?.permissionLevel ?? 'standard',
      allowedOperations: options?.allowedOperations ?? request.requestedOperations,
      dailyRequestLimit: options?.dailyLimit ?? 1000,
      dailyRequestsUsed: 0,
      dailyResetAt: getTodayString() + 'T00:00:00.000Z',
      totalRequests: 0,
      createdAt: now,
      expiresAt: options?.expiresAt ?? null,
      isActive: true,
      notes: options?.notes,
    };

    // Store and persist
    this.grantCache.set(grant.id, grant);
    await this.persistGrants();

    // Emit event
    this.emitEvent({ type: 'grant:created', payload: { grant } });

    console.log(`[CredentialService] Granted access: ${request.widgetName} -> ${credential.name}`);

    return { success: true, data: grant };
  }

  async revokeWidgetAccess(grantId: string): Promise<PlatformResult<void>> {
    await this.ensureInitialized();

    const grant = this.grantCache.get(grantId);
    if (!grant) {
      return {
        success: false,
        error: createError(
          CREDENTIAL_ERROR_CODES.GRANT_NOT_FOUND,
          'Grant not found'
        ),
      };
    }

    // Mark as inactive rather than delete for audit trail
    grant.isActive = false;
    await this.persistGrants();

    // Emit event
    this.emitEvent({ type: 'grant:revoked', payload: { grantId } });

    console.log(`[CredentialService] Revoked grant: ${grantId}`);

    return { success: true };
  }

  async updateGrant(
    grantId: string,
    updates: Partial<Pick<CredentialGrant,
      'permissionLevel' | 'allowedOperations' | 'dailyRequestLimit' |
      'expiresAt' | 'isActive' | 'notes'
    >>
  ): Promise<PlatformResult<CredentialGrant>> {
    await this.ensureInitialized();

    const grant = this.grantCache.get(grantId);
    if (!grant) {
      return {
        success: false,
        error: createError(
          CREDENTIAL_ERROR_CODES.GRANT_NOT_FOUND,
          'Grant not found'
        ),
      };
    }

    // Apply updates
    if (updates.permissionLevel !== undefined) grant.permissionLevel = updates.permissionLevel;
    if (updates.allowedOperations !== undefined) grant.allowedOperations = updates.allowedOperations;
    if (updates.dailyRequestLimit !== undefined) grant.dailyRequestLimit = updates.dailyRequestLimit;
    if (updates.expiresAt !== undefined) grant.expiresAt = updates.expiresAt;
    if (updates.isActive !== undefined) grant.isActive = updates.isActive;
    if (updates.notes !== undefined) grant.notes = updates.notes;

    await this.persistGrants();

    // Emit event
    this.emitEvent({ type: 'grant:updated', payload: { grant } });

    return { success: true, data: grant };
  }

  async checkWidgetAccess(
    widgetId: string,
    canvasId: string,
    credentialType: CredentialType,
    operation: ApiOperation
  ): Promise<CredentialAccessCheck> {
    await this.ensureInitialized();

    // Find a credential of the requested type
    const credential = Array.from(this.credentialCache.values()).find(
      cred => cred.type === credentialType && cred.isActive
    );

    if (!credential) {
      return {
        hasAccess: false,
        reason: 'no-credential',
        message: `No ${credentialType} credential configured`,
      };
    }

    // Find an active grant for this widget
    const grant = Array.from(this.grantCache.values()).find(
      g => g.credentialId === credential.id &&
           g.widgetId === widgetId &&
           g.canvasId === canvasId &&
           g.isActive
    );

    if (!grant) {
      return {
        hasAccess: false,
        reason: 'no-grant',
        message: 'Widget has not been granted access to this credential',
      };
    }

    // Check expiration
    if (grant.expiresAt && new Date(grant.expiresAt) < new Date()) {
      return {
        hasAccess: false,
        grant,
        reason: 'grant-expired',
        message: 'Access grant has expired',
      };
    }

    // Check operation permission
    if (!grant.allowedOperations.includes(operation)) {
      return {
        hasAccess: false,
        grant,
        reason: 'operation-denied',
        message: `Operation '${operation}' is not allowed for this grant`,
      };
    }

    // Check daily limit
    if (!isToday(grant.dailyResetAt)) {
      // Reset daily counter
      grant.dailyRequestsUsed = 0;
      grant.dailyResetAt = getTodayString() + 'T00:00:00.000Z';
      await this.persistGrants();
    }

    if (grant.dailyRequestLimit > 0 && grant.dailyRequestsUsed >= grant.dailyRequestLimit) {
      return {
        hasAccess: false,
        grant,
        reason: 'daily-limit',
        message: `Daily request limit (${grant.dailyRequestLimit}) exceeded`,
      };
    }

    return {
      hasAccess: true,
      grant,
      message: 'Access granted',
    };
  }

  async getWidgetGrants(widgetId: string, canvasId: string): Promise<PlatformResult<CredentialGrant[]>> {
    await this.ensureInitialized();

    const grants = Array.from(this.grantCache.values()).filter(
      g => g.widgetId === widgetId && g.canvasId === canvasId
    );

    return { success: true, data: grants };
  }

  async getCredentialGrants(credentialId: string): Promise<PlatformResult<CredentialGrant[]>> {
    await this.ensureInitialized();

    const grants = Array.from(this.grantCache.values()).filter(
      g => g.credentialId === credentialId
    );

    return { success: true, data: grants };
  }

  // ============================================================================
  // API Proxy
  // ============================================================================

  async proxyApiCall<T = unknown>(
    widgetId: string,
    canvasId: string,
    request: ProxyApiRequest
  ): Promise<ProxyApiResponse<T>> {
    const startTime = Date.now();

    // Emit request event
    this.emitEvent({
      type: 'proxy:request',
      payload: {
        widgetId,
        credentialType: request.credentialType,
        operation: request.operation,
      },
    });

    // Check access
    const accessCheck = await this.checkWidgetAccess(
      widgetId,
      canvasId,
      request.credentialType,
      request.operation
    );

    if (!accessCheck.hasAccess || !accessCheck.grant) {
      this.emitEvent({
        type: 'proxy:error',
        payload: {
          widgetId,
          credentialType: request.credentialType,
          error: accessCheck.message,
        },
      });

      return {
        success: false,
        status: 403,
        error: {
          code: CREDENTIAL_ERROR_CODES.NO_ACCESS,
          message: accessCheck.message,
          retryable: false,
        },
        durationMs: Date.now() - startTime,
      };
    }

    // Get decrypted credential
    const credentialResult = await this.getDecryptedCredential(accessCheck.grant.credentialId);
    if (!credentialResult.success || !credentialResult.data) {
      return {
        success: false,
        status: 500,
        error: {
          code: CREDENTIAL_ERROR_CODES.DECRYPTION_FAILED,
          message: 'Failed to access credential',
          retryable: false,
        },
        durationMs: Date.now() - startTime,
      };
    }

    const { credential, data: credentialData } = credentialResult.data;

    // Build the request URL
    const baseUrl = credential.metadata.customBaseUrl ||
      this.getDefaultBaseUrl(request.credentialType);

    if (!baseUrl) {
      return {
        success: false,
        status: 400,
        error: {
          code: CREDENTIAL_ERROR_CODES.INVALID_DATA,
          message: 'No base URL configured for this credential type',
          retryable: false,
        },
        durationMs: Date.now() - startTime,
      };
    }

    const url = new URL(request.endpoint, baseUrl);
    if (request.query) {
      Object.entries(request.query).forEach(([key, value]) => {
        url.searchParams.set(key, value);
      });
    }

    // Build headers with authentication
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...this.buildAuthHeaders(request.credentialType, credentialData, credential.metadata),
      ...request.headers,
    };

    try {
      // Make the API call
      const response = await fetch(url.toString(), {
        method: request.method,
        headers,
        body: request.body ? JSON.stringify(request.body) : undefined,
        signal: request.timeout
          ? AbortSignal.timeout(request.timeout)
          : undefined,
      });

      // Update usage stats
      accessCheck.grant.dailyRequestsUsed++;
      accessCheck.grant.totalRequests++;
      credential.lastUsedAt = new Date().toISOString();
      credential.metadata.stats = credential.metadata.stats || { totalRequests: 0 };
      credential.metadata.stats.totalRequests++;

      await this.persistGrants();
      await this.persistCredentials();

      const durationMs = Date.now() - startTime;

      if (!response.ok) {
        const errorBody = await response.text();
        let errorMessage = `API returned status ${response.status}`;

        try {
          const errorJson = JSON.parse(errorBody);
          errorMessage = errorJson.error?.message || errorJson.message || errorMessage;
        } catch {
          // Use default message
        }

        // Update error stats
        credential.metadata.stats.lastError = errorMessage;
        credential.metadata.stats.lastErrorAt = new Date().toISOString();
        await this.persistCredentials();

        this.emitEvent({
          type: 'proxy:error',
          payload: {
            widgetId,
            credentialType: request.credentialType,
            error: errorMessage,
          },
        });

        return {
          success: false,
          status: response.status,
          error: {
            code: CREDENTIAL_ERROR_CODES.PROXY_FAILED,
            message: errorMessage,
            retryable: response.status >= 500 || response.status === 429,
            retryAfterMs: response.status === 429
              ? parseInt(response.headers.get('Retry-After') || '60', 10) * 1000
              : undefined,
          },
          durationMs,
        };
      }

      // Parse response
      const responseData = await response.json() as T;

      // Extract token usage if applicable
      let tokensUsed: ProxyApiResponse['tokensUsed'];
      if (typeof responseData === 'object' && responseData !== null) {
        const usage = (responseData as Record<string, unknown>).usage as
          Record<string, number> | undefined;
        if (usage) {
          tokensUsed = {
            prompt: usage.prompt_tokens,
            completion: usage.completion_tokens,
            total: usage.total_tokens,
          };
          if (tokensUsed.total) {
            credential.metadata.stats.totalTokens =
              (credential.metadata.stats.totalTokens || 0) + tokensUsed.total;
            await this.persistCredentials();
          }
        }
      }

      // Emit success event
      this.emitEvent({
        type: 'proxy:success',
        payload: {
          widgetId,
          credentialType: request.credentialType,
          durationMs,
        },
      });

      return {
        success: true,
        status: response.status,
        data: responseData,
        durationMs,
        tokensUsed,
      };
    } catch (error) {
      const durationMs = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';

      // Update error stats
      credential.metadata.stats = credential.metadata.stats || { totalRequests: 0 };
      credential.metadata.stats.lastError = errorMessage;
      credential.metadata.stats.lastErrorAt = new Date().toISOString();
      await this.persistCredentials();

      this.emitEvent({
        type: 'proxy:error',
        payload: {
          widgetId,
          credentialType: request.credentialType,
          error: errorMessage,
        },
      });

      return {
        success: false,
        status: 0,
        error: {
          code: CREDENTIAL_ERROR_CODES.PROXY_FAILED,
          message: errorMessage,
          retryable: errorMessage.includes('timeout') || errorMessage.includes('network'),
        },
        durationMs,
      };
    }
  }

  /**
   * Build authentication headers for different credential types
   */
  private buildAuthHeaders(
    type: CredentialType,
    data: DecryptedCredential,
    metadata: CredentialMetadata
  ): Record<string, string> {
    const headers: Record<string, string> = {};

    switch (type) {
      case 'openai':
        headers['Authorization'] = `Bearer ${data.apiKey}`;
        if (data.organizationId) {
          headers['OpenAI-Organization'] = data.organizationId;
        }
        break;

      case 'anthropic':
        headers['x-api-key'] = data.apiKey;
        headers['anthropic-version'] = '2024-01-01';
        break;

      case 'google-ai':
        // Google AI uses query param, but can also use header
        headers['x-goog-api-key'] = data.apiKey;
        break;

      case 'github':
        headers['Authorization'] = `Bearer ${data.accessToken || data.apiKey}`;
        headers['Accept'] = 'application/vnd.github+json';
        headers['X-GitHub-Api-Version'] = '2022-11-28';
        break;

      case 'notion':
        headers['Authorization'] = `Bearer ${data.accessToken || data.apiKey}`;
        headers['Notion-Version'] = '2022-06-28';
        break;

      case 'stripe':
        headers['Authorization'] = `Bearer ${data.apiKey}`;
        break;

      case 'twilio':
        // Basic auth for Twilio
        const credentials = Buffer.from(`${data.apiKey}:${data.apiSecret}`).toString('base64');
        headers['Authorization'] = `Basic ${credentials}`;
        break;

      case 'custom':
        // Custom header configuration
        const headerName = metadata.customHeaders?.['X-Auth-Header-Name'] || 'Authorization';
        const headerPrefix = metadata.customHeaders?.['X-Auth-Header-Prefix'] || 'Bearer';
        headers[headerName] = `${headerPrefix} ${data.apiKey}`;
        break;

      default:
        // Default bearer token
        headers['Authorization'] = `Bearer ${data.apiKey}`;
    }

    // Add any custom headers from metadata
    if (metadata.customHeaders) {
      Object.entries(metadata.customHeaders).forEach(([key, value]) => {
        if (!key.startsWith('X-Auth-')) {
          headers[key] = value;
        }
      });
    }

    return headers;
  }

  /**
   * Get default base URL for a credential type
   */
  private getDefaultBaseUrl(type: CredentialType): string | undefined {
    const registry: Record<CredentialType, string | undefined> = {
      openai: 'https://api.openai.com/v1',
      anthropic: 'https://api.anthropic.com/v1',
      'google-ai': 'https://generativelanguage.googleapis.com/v1beta',
      stability: 'https://api.stability.ai/v1',
      replicate: 'https://api.replicate.com/v1',
      huggingface: 'https://api-inference.huggingface.co',
      github: 'https://api.github.com',
      notion: 'https://api.notion.com/v1',
      airtable: 'https://api.airtable.com/v0',
      stripe: 'https://api.stripe.com/v1',
      twilio: 'https://api.twilio.com/2010-04-01',
      sendgrid: 'https://api.sendgrid.com/v3',
      weather: undefined, // Requires custom URL
      maps: undefined, // Requires custom URL
      firebase: undefined, // Requires custom URL
      supabase: undefined, // Requires custom URL
      custom: undefined, // Requires custom URL
    };

    return registry[type];
  }

  // ============================================================================
  // Events
  // ============================================================================

  onCredentialEvent(callback: (event: CredentialEvent) => void): () => void {
    this.eventListeners.add(callback);
    return () => {
      this.eventListeners.delete(callback);
    };
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  /**
   * Clean up resources
   */
  dispose(): void {
    this.eventListeners.clear();
    this.credentialCache.clear();
    this.grantCache.clear();
    this.cacheInitialized = false;
  }
}

// ============================================================================
// Singleton Management
// ============================================================================

const credentialServiceInstances = new Map<string, SecureCredentialService>();

/**
 * Get a credential service instance for a user
 */
export function getCredentialService(userId: string): SecureCredentialService {
  let instance = credentialServiceInstances.get(userId);
  if (!instance) {
    instance = new SecureCredentialService(userId);
    credentialServiceInstances.set(userId, instance);
  }
  return instance;
}

/**
 * Clear all credential service instances (for testing)
 */
export function clearCredentialServices(): void {
  credentialServiceInstances.forEach(instance => instance.dispose());
  credentialServiceInstances.clear();
}
