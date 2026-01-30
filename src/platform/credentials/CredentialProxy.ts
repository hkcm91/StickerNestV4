/**
 * StickerNest v5 - Credential Proxy Handler
 *
 * Provides the handler interface for widget credential requests.
 * This module is used by WidgetSandboxHost to process credential
 * API requests from sandboxed widgets.
 *
 * The proxy ensures widgets never receive raw API keys:
 * 1. Widget sends a credential request to the sandbox host
 * 2. Host validates the request and checks permissions
 * 3. If allowed, host makes the actual API call with credentials
 * 4. Response (without credentials) is sent back to the widget
 *
 * @module platform/credentials/CredentialProxy
 * @version 5.0.0
 */

import { getCredentialService, SecureCredentialService } from './CredentialService';
import type {
  CredentialType,
  CredentialGrant,
  CredentialGrantRequest,
  CredentialAccessCheck,
  ApiOperation,
  ProxyApiRequest,
  ProxyApiResponse,
} from './types';

// ============================================================================
// Widget Credential Request Types
// ============================================================================

/**
 * Request from widget to check if a credential is available
 */
export interface WidgetCredentialCheckRequest {
  action: 'credential:check';
  credentialType: CredentialType;
}

/**
 * Request from widget to get its current grants
 */
export interface WidgetCredentialGrantsRequest {
  action: 'credential:grants';
}

/**
 * Request from widget to request access to a credential
 */
export interface WidgetCredentialAccessRequest {
  action: 'credential:requestAccess';
  credentialType: CredentialType;
  operations: ApiOperation[];
  reason: string;
}

/**
 * Request from widget to proxy an API call
 */
export interface WidgetCredentialProxyRequest {
  action: 'credential:proxy';
  credentialType: CredentialType;
  operation: ApiOperation;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  endpoint: string;
  query?: Record<string, string>;
  body?: unknown;
  headers?: Record<string, string>;
  timeout?: number;
}

/**
 * All credential request types from widgets
 */
export type WidgetCredentialRequest =
  | WidgetCredentialCheckRequest
  | WidgetCredentialGrantsRequest
  | WidgetCredentialAccessRequest
  | WidgetCredentialProxyRequest;

// ============================================================================
// Widget Credential Response Types
// ============================================================================

/**
 * Response to credential check request
 */
export interface WidgetCredentialCheckResponse {
  hasCredential: boolean;
  hasAccess: boolean;
  credentialName?: string;
  grantedOperations?: ApiOperation[];
}

/**
 * Response to grants request
 */
export interface WidgetCredentialGrantsResponse {
  grants: Array<{
    credentialType: CredentialType;
    credentialName: string;
    operations: ApiOperation[];
    permissionLevel: string;
    dailyLimit: number;
    dailyUsed: number;
    expiresAt: string | null;
  }>;
}

/**
 * Response to access request
 */
export interface WidgetCredentialAccessResponse {
  granted: boolean;
  requiresUserApproval: boolean;
  message: string;
}

/**
 * Response to proxy request
 */
export interface WidgetCredentialProxyResponse<T = unknown> extends ProxyApiResponse<T> {}

// ============================================================================
// Handler Context
// ============================================================================

/**
 * Context provided to the credential handler
 */
export interface CredentialHandlerContext {
  /** Widget instance ID */
  widgetInstanceId: string;
  /** Widget definition ID (from manifest) */
  widgetId: string;
  /** Widget display name */
  widgetName: string;
  /** Canvas ID where widget is running */
  canvasId: string;
  /** User ID who owns the canvas */
  userId: string;
  /** Event bus for emitting grant requests to UI */
  emitEvent?: (event: { type: string; payload: unknown }) => void;
}

// ============================================================================
// Credential Handler
// ============================================================================

/**
 * Handle a credential request from a widget
 *
 * This is the main entry point for processing credential requests
 * from sandboxed widgets. It delegates to the appropriate handler
 * based on the request action.
 *
 * @param request - The credential request from the widget
 * @param context - Handler context with widget/user info
 * @returns Response to send back to the widget
 */
export async function handleCredentialRequest(
  request: WidgetCredentialRequest,
  context: CredentialHandlerContext
): Promise<unknown> {
  const service = getCredentialService(context.userId);

  switch (request.action) {
    case 'credential:check':
      return handleCredentialCheck(request, context, service);

    case 'credential:grants':
      return handleCredentialGrants(context, service);

    case 'credential:requestAccess':
      return handleCredentialAccessRequest(request, context, service);

    case 'credential:proxy':
      return handleCredentialProxy(request, context, service);

    default:
      throw new Error(`Unknown credential action: ${(request as any).action}`);
  }
}

/**
 * Handle credential availability check
 */
async function handleCredentialCheck(
  request: WidgetCredentialCheckRequest,
  context: CredentialHandlerContext,
  service: SecureCredentialService
): Promise<WidgetCredentialCheckResponse> {
  // Check if user has this credential type
  const hasResult = await service.hasCredentialType(request.credentialType);
  const hasCredential = hasResult.success && hasResult.data === true;

  if (!hasCredential) {
    return {
      hasCredential: false,
      hasAccess: false,
    };
  }

  // Check if widget has access
  // Use 'data-read' as a generic operation check
  const accessCheck = await service.checkWidgetAccess(
    context.widgetId,
    context.canvasId,
    request.credentialType,
    'data-read'
  );

  // Get credential name if accessible
  let credentialName: string | undefined;
  let grantedOperations: ApiOperation[] | undefined;

  if (accessCheck.hasAccess && accessCheck.grant) {
    // Get the credential details
    const credResult = await service.getCredential(accessCheck.grant.credentialId);
    if (credResult.success && credResult.data) {
      credentialName = credResult.data.name;
    }
    grantedOperations = accessCheck.grant.allowedOperations;
  }

  return {
    hasCredential,
    hasAccess: accessCheck.hasAccess,
    credentialName,
    grantedOperations,
  };
}

/**
 * Handle grants list request
 */
async function handleCredentialGrants(
  context: CredentialHandlerContext,
  service: SecureCredentialService
): Promise<WidgetCredentialGrantsResponse> {
  const grantsResult = await service.getWidgetGrants(context.widgetId, context.canvasId);

  if (!grantsResult.success || !grantsResult.data) {
    return { grants: [] };
  }

  // Enrich grants with credential names
  const enrichedGrants = await Promise.all(
    grantsResult.data
      .filter(grant => grant.isActive)
      .map(async grant => {
        const credResult = await service.getCredential(grant.credentialId);
        const credentialName = credResult.success && credResult.data
          ? credResult.data.name
          : 'Unknown';

        return {
          credentialType: grant.credentialType,
          credentialName,
          operations: grant.allowedOperations,
          permissionLevel: grant.permissionLevel,
          dailyLimit: grant.dailyRequestLimit,
          dailyUsed: grant.dailyRequestsUsed,
          expiresAt: grant.expiresAt,
        };
      })
  );

  return { grants: enrichedGrants };
}

/**
 * Handle access request from widget
 *
 * This emits an event to the UI to prompt the user for approval.
 * The actual grant is created when the user approves.
 */
async function handleCredentialAccessRequest(
  request: WidgetCredentialAccessRequest,
  context: CredentialHandlerContext,
  service: SecureCredentialService
): Promise<WidgetCredentialAccessResponse> {
  // Check if user has this credential type
  const hasResult = await service.hasCredentialType(request.credentialType);

  if (!hasResult.success || !hasResult.data) {
    return {
      granted: false,
      requiresUserApproval: false,
      message: `No ${request.credentialType} credential configured. Please add one in Settings > API Credentials.`,
    };
  }

  // Check if widget already has access
  const accessCheck = await service.checkWidgetAccess(
    context.widgetId,
    context.canvasId,
    request.credentialType,
    request.operations[0] || 'data-read'
  );

  if (accessCheck.hasAccess) {
    return {
      granted: true,
      requiresUserApproval: false,
      message: 'Access already granted',
    };
  }

  // Emit event to request user approval
  const grantRequest: CredentialGrantRequest = {
    widgetId: context.widgetId,
    widgetName: context.widgetName,
    canvasId: context.canvasId,
    credentialType: request.credentialType,
    requestedOperations: request.operations,
    reason: request.reason,
  };

  if (context.emitEvent) {
    context.emitEvent({
      type: 'credential:accessRequest',
      payload: {
        request: grantRequest,
        widgetInstanceId: context.widgetInstanceId,
      },
    });
  }

  return {
    granted: false,
    requiresUserApproval: true,
    message: 'Access request sent. Please approve in the credential permissions dialog.',
  };
}

/**
 * Handle API proxy request from widget
 */
async function handleCredentialProxy<T = unknown>(
  request: WidgetCredentialProxyRequest,
  context: CredentialHandlerContext,
  service: SecureCredentialService
): Promise<WidgetCredentialProxyResponse<T>> {
  const proxyRequest: ProxyApiRequest = {
    credentialType: request.credentialType,
    operation: request.operation,
    method: request.method,
    endpoint: request.endpoint,
    query: request.query,
    body: request.body,
    headers: request.headers,
    timeout: request.timeout,
  };

  return service.proxyApiCall<T>(
    context.widgetId,
    context.canvasId,
    proxyRequest
  );
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Check if a request is a credential request
 */
export function isCredentialRequest(request: unknown): request is WidgetCredentialRequest {
  if (!request || typeof request !== 'object') return false;
  const action = (request as Record<string, unknown>).action;
  return typeof action === 'string' && action.startsWith('credential:');
}

/**
 * Get the credential type from a request
 */
export function getCredentialTypeFromRequest(
  request: WidgetCredentialRequest
): CredentialType | undefined {
  if ('credentialType' in request) {
    return request.credentialType;
  }
  return undefined;
}

// ============================================================================
// Widget API Types (for use in widget code)
// ============================================================================

/**
 * Simplified credential API for widgets
 *
 * This interface documents what widgets can access via the credential system.
 * Widgets use WidgetAPI.credential to access these methods.
 */
export interface WidgetCredentialAPI {
  /**
   * Check if a credential type is available and accessible
   */
  check(credentialType: CredentialType): Promise<WidgetCredentialCheckResponse>;

  /**
   * Get all active credential grants for this widget
   */
  getGrants(): Promise<WidgetCredentialGrantsResponse>;

  /**
   * Request access to a credential type
   * This will prompt the user to approve access
   */
  requestAccess(
    credentialType: CredentialType,
    operations: ApiOperation[],
    reason: string
  ): Promise<WidgetCredentialAccessResponse>;

  /**
   * Make an API call using a credential
   * The widget never sees the actual API key
   */
  fetch<T = unknown>(
    credentialType: CredentialType,
    operation: ApiOperation,
    options: {
      method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
      endpoint: string;
      query?: Record<string, string>;
      body?: unknown;
      headers?: Record<string, string>;
      timeout?: number;
    }
  ): Promise<ProxyApiResponse<T>>;
}

/**
 * Pre-built helpers for common AI API calls
 */
export interface WidgetAIAPI {
  /**
   * Send a chat completion request to OpenAI
   */
  openaiChat(messages: Array<{ role: string; content: string }>, options?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
  }): Promise<ProxyApiResponse<{ choices: Array<{ message: { content: string } }> }>>;

  /**
   * Send a message to Anthropic Claude
   */
  claudeMessage(messages: Array<{ role: string; content: string }>, options?: {
    model?: string;
    maxTokens?: number;
  }): Promise<ProxyApiResponse<{ content: Array<{ text: string }> }>>;

  /**
   * Generate an image with DALL-E
   */
  dalleGenerate(prompt: string, options?: {
    model?: string;
    size?: string;
    quality?: string;
    n?: number;
  }): Promise<ProxyApiResponse<{ data: Array<{ url: string }> }>>;

  /**
   * Generate embeddings with OpenAI
   */
  openaiEmbed(input: string | string[], options?: {
    model?: string;
  }): Promise<ProxyApiResponse<{ data: Array<{ embedding: number[] }> }>>;
}
