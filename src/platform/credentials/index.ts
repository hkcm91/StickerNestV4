/**
 * StickerNest v5 - Credentials Module
 *
 * Secure API credential management for widgets.
 *
 * This module provides:
 * - Encrypted credential storage
 * - Widget permission grants
 * - API call proxying (widgets never see raw keys)
 * - User control over widget access
 *
 * ## Usage
 *
 * ### Storing Credentials (User settings)
 * ```typescript
 * import { getCredentialService } from '@/platform/credentials';
 *
 * const credentialService = getCredentialService(userId);
 *
 * // Store an OpenAI API key
 * await credentialService.storeCredential(
 *   'openai',
 *   { apiKey: 'sk-...' },
 *   'My OpenAI Key'
 * );
 * ```
 *
 * ### Granting Widget Access (From approval dialog)
 * ```typescript
 * const request: CredentialGrantRequest = {
 *   widgetId: 'ai-chat-widget',
 *   widgetName: 'AI Chat',
 *   canvasId: 'canvas-123',
 *   credentialType: 'openai',
 *   requestedOperations: ['chat'],
 *   reason: 'To provide AI chat responses',
 * };
 *
 * await credentialService.grantWidgetAccess(credentialId, request);
 * ```
 *
 * ### Widget Making API Calls (Via sandbox host)
 * ```typescript
 * // In widget code (widgets use WidgetAPI.credential)
 * const response = await WidgetAPI.credential.fetch('openai', 'chat', {
 *   method: 'POST',
 *   endpoint: '/chat/completions',
 *   body: {
 *     model: 'gpt-4',
 *     messages: [{ role: 'user', content: 'Hello!' }],
 *   },
 * });
 * ```
 *
 * @module platform/credentials
 * @version 5.0.0
 */

// ============================================================================
// Types
// ============================================================================

export type {
  // Credential types
  CredentialType,
  CredentialTypeInfo,
  CredentialField,
  ApiOperation,
  RateLimitConfig,

  // Stored credential types
  StoredCredential,
  DecryptedCredential,
  CredentialMetadata,

  // Grant types
  CredentialGrant,
  CredentialGrantRequest,
  CredentialAccessCheck,
  CredentialAccessDeniedReason,
  CredentialPermissionLevel,

  // Proxy types
  ProxyApiRequest,
  ProxyApiResponse,
  ProxyApiError,

  // Service interface
  ICredentialService,

  // Events
  CredentialEvent,
} from './types';

export {
  // Registry and helpers
  CREDENTIAL_TYPE_REGISTRY,
  getCredentialTypeInfo,
  listCredentialTypes,
} from './types';

// ============================================================================
// Service
// ============================================================================

export {
  SecureCredentialService,
  getCredentialService,
  clearCredentialServices,
  CREDENTIAL_ERROR_CODES,
} from './CredentialService';

// ============================================================================
// Proxy Handler (for WidgetSandboxHost)
// ============================================================================

export {
  handleCredentialRequest,
  isCredentialRequest,
  getCredentialTypeFromRequest,
} from './CredentialProxy';

export type {
  // Widget request types
  WidgetCredentialRequest,
  WidgetCredentialCheckRequest,
  WidgetCredentialGrantsRequest,
  WidgetCredentialAccessRequest,
  WidgetCredentialProxyRequest,

  // Widget response types
  WidgetCredentialCheckResponse,
  WidgetCredentialGrantsResponse,
  WidgetCredentialAccessResponse,
  WidgetCredentialProxyResponse,

  // Handler context
  CredentialHandlerContext,

  // Widget API interfaces
  WidgetCredentialAPI,
  WidgetAIAPI,
} from './CredentialProxy';
