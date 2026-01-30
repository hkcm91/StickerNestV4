/**
 * StickerNest v5 - Credential System Types
 *
 * Type definitions for the API credential management system.
 * This module defines the contracts for secure credential storage,
 * widget permission grants, and API proxying.
 *
 * Security Model:
 * - Credentials are encrypted at rest using platform encryption
 * - Widgets NEVER receive raw API keys
 * - All API calls are proxied through the platform layer
 * - Users can grant/revoke widget access at any time
 *
 * @module platform/credentials/types
 * @version 5.0.0
 */

import type { PlatformResult } from '../types';

// ============================================================================
// Credential Types
// ============================================================================

/**
 * Supported credential types for external APIs.
 * Each type has specific proxy handlers and validation rules.
 */
export type CredentialType =
  | 'openai'         // OpenAI API (GPT, DALL-E, Whisper)
  | 'anthropic'      // Anthropic API (Claude)
  | 'google-ai'      // Google AI (Gemini, PaLM)
  | 'stability'      // Stability AI (Stable Diffusion)
  | 'replicate'      // Replicate (various models)
  | 'huggingface'    // Hugging Face Inference API
  | 'weather'        // Weather APIs (OpenWeatherMap, etc.)
  | 'maps'           // Maps APIs (Google Maps, Mapbox)
  | 'github'         // GitHub API
  | 'notion'         // Notion API
  | 'airtable'       // Airtable API
  | 'stripe'         // Stripe API (payments)
  | 'twilio'         // Twilio API (SMS/voice)
  | 'sendgrid'       // SendGrid API (email)
  | 'firebase'       // Firebase services
  | 'supabase'       // Supabase (external instances)
  | 'custom';        // User-defined custom API

/**
 * Credential type metadata for UI display and validation
 */
export interface CredentialTypeInfo {
  id: CredentialType;
  name: string;
  description: string;
  icon: string;
  /** Base URL for API calls (used by proxy) */
  baseUrl?: string;
  /** Documentation link */
  docsUrl?: string;
  /** Required fields for this credential type */
  requiredFields: CredentialField[];
  /** Optional fields */
  optionalFields?: CredentialField[];
  /** Supported API operations */
  supportedOperations: ApiOperation[];
  /** Rate limit configuration */
  rateLimit?: RateLimitConfig;
}

/**
 * Field definition for credential configuration
 */
export interface CredentialField {
  name: string;
  label: string;
  type: 'string' | 'secret' | 'url' | 'select';
  required: boolean;
  description?: string;
  placeholder?: string;
  options?: Array<{ value: string; label: string }>;
  validation?: {
    pattern?: string;
    minLength?: number;
    maxLength?: number;
  };
}

/**
 * API operation types that can be performed with credentials
 */
export type ApiOperation =
  | 'chat'           // Chat completion
  | 'completion'     // Text completion
  | 'embedding'      // Text embedding
  | 'image-gen'      // Image generation
  | 'image-edit'     // Image editing
  | 'audio-transcribe' // Audio transcription
  | 'audio-generate' // Audio generation (TTS)
  | 'data-read'      // Read data from API
  | 'data-write'     // Write data to API
  | 'search'         // Search operations
  | 'notify'         // Send notifications
  | 'payment'        // Payment operations
  | 'custom';        // Custom operations

/**
 * Rate limit configuration for credential types
 */
export interface RateLimitConfig {
  /** Maximum requests per window */
  maxRequests: number;
  /** Window duration in milliseconds */
  windowMs: number;
  /** Whether to queue requests that exceed limit */
  queueExcess?: boolean;
}

// ============================================================================
// Stored Credential
// ============================================================================

/**
 * A credential stored by the user (encrypted at rest)
 */
export interface StoredCredential {
  /** Unique identifier */
  id: string;
  /** User who owns this credential */
  userId: string;
  /** Type of credential */
  type: CredentialType;
  /** Display name for this credential */
  name: string;
  /** Encrypted credential data (API key, tokens, etc.) */
  encryptedData: string;
  /** Additional metadata (not encrypted) */
  metadata: CredentialMetadata;
  /** When the credential was stored */
  createdAt: string;
  /** When the credential was last updated */
  updatedAt: string;
  /** When the credential was last used */
  lastUsedAt?: string;
  /** Whether this credential is currently active */
  isActive: boolean;
}

/**
 * Metadata about a stored credential (visible without decryption)
 */
export interface CredentialMetadata {
  /** Description or notes */
  description?: string;
  /** Custom base URL (for custom credentials) */
  customBaseUrl?: string;
  /** Custom headers to include in requests */
  customHeaders?: Record<string, string>;
  /** Allowed operations for this credential */
  allowedOperations?: ApiOperation[];
  /** Usage statistics */
  stats?: {
    totalRequests: number;
    totalTokens?: number;
    totalCost?: number;
    lastError?: string;
    lastErrorAt?: string;
  };
}

/**
 * Decrypted credential data (internal use only)
 */
export interface DecryptedCredential {
  /** Primary API key */
  apiKey: string;
  /** Secondary key (for services that require it) */
  apiSecret?: string;
  /** Organization ID (OpenAI, etc.) */
  organizationId?: string;
  /** Project ID */
  projectId?: string;
  /** Access token (OAuth) */
  accessToken?: string;
  /** Refresh token (OAuth) */
  refreshToken?: string;
  /** Custom fields for custom credentials */
  customFields?: Record<string, string>;
}

// ============================================================================
// Credential Grants (Widget Permissions)
// ============================================================================

/**
 * Permission level for credential access
 */
export type CredentialPermissionLevel =
  | 'read-only'      // Can only read data (GET requests)
  | 'standard'       // Can perform standard operations
  | 'full';          // Full access to all operations

/**
 * A grant giving a widget access to a credential
 */
export interface CredentialGrant {
  /** Unique grant ID */
  id: string;
  /** User who owns the credential */
  userId: string;
  /** Credential being granted access to */
  credentialId: string;
  /** Credential type (denormalized for quick access) */
  credentialType: CredentialType;
  /** Widget definition ID (from manifest) */
  widgetId: string;
  /** Widget display name (for UI) */
  widgetName: string;
  /** Canvas where the widget is running */
  canvasId: string;
  /** Permission level */
  permissionLevel: CredentialPermissionLevel;
  /** Allowed operations (subset of credential's allowed operations) */
  allowedOperations: ApiOperation[];
  /** Maximum requests per day (0 = unlimited) */
  dailyRequestLimit: number;
  /** Requests made today */
  dailyRequestsUsed: number;
  /** When the daily counter resets */
  dailyResetAt: string;
  /** Total requests made with this grant */
  totalRequests: number;
  /** When the grant was created */
  createdAt: string;
  /** When the grant expires (null = never) */
  expiresAt: string | null;
  /** Whether the grant is currently active */
  isActive: boolean;
  /** User notes about this grant */
  notes?: string;
}

/**
 * Request for a new credential grant
 */
export interface CredentialGrantRequest {
  /** Widget requesting access */
  widgetId: string;
  /** Widget display name */
  widgetName: string;
  /** Canvas context */
  canvasId: string;
  /** Credential type needed */
  credentialType: CredentialType;
  /** Operations the widget needs */
  requestedOperations: ApiOperation[];
  /** Reason for the request (shown to user) */
  reason: string;
  /** Suggested permission level */
  suggestedPermissionLevel?: CredentialPermissionLevel;
}

/**
 * Result of checking widget access to a credential
 */
export interface CredentialAccessCheck {
  /** Whether access is granted */
  hasAccess: boolean;
  /** The grant if access is allowed */
  grant?: CredentialGrant;
  /** Reason if access is denied */
  reason?: CredentialAccessDeniedReason;
  /** Human-readable message */
  message: string;
}

/**
 * Reasons for credential access denial
 */
export type CredentialAccessDeniedReason =
  | 'no-credential'        // User hasn't stored this credential type
  | 'no-grant'             // No grant exists for this widget
  | 'grant-expired'        // Grant has expired
  | 'grant-revoked'        // Grant was revoked
  | 'daily-limit'          // Daily request limit exceeded
  | 'operation-denied'     // Requested operation not allowed
  | 'credential-inactive'; // Credential is disabled

// ============================================================================
// API Proxy Types
// ============================================================================

/**
 * Request to proxy an API call through the credential system
 */
export interface ProxyApiRequest {
  /** Credential type to use */
  credentialType: CredentialType;
  /** API operation being performed */
  operation: ApiOperation;
  /** HTTP method */
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** API endpoint path (relative to base URL) */
  endpoint: string;
  /** Query parameters */
  query?: Record<string, string>;
  /** Request body (for POST/PUT/PATCH) */
  body?: unknown;
  /** Custom headers (merged with credential headers) */
  headers?: Record<string, string>;
  /** Request timeout in milliseconds */
  timeout?: number;
}

/**
 * Response from a proxied API call
 */
export interface ProxyApiResponse<T = unknown> {
  /** Whether the request succeeded */
  success: boolean;
  /** HTTP status code */
  status: number;
  /** Response data */
  data?: T;
  /** Error information */
  error?: ProxyApiError;
  /** Response headers (sanitized) */
  headers?: Record<string, string>;
  /** Request duration in milliseconds */
  durationMs: number;
  /** Tokens used (for AI APIs) */
  tokensUsed?: {
    prompt?: number;
    completion?: number;
    total?: number;
  };
}

/**
 * Error from a proxied API call
 */
export interface ProxyApiError {
  /** Error code */
  code: string;
  /** Error message (sanitized, no credential info) */
  message: string;
  /** Error details */
  details?: Record<string, unknown>;
  /** Whether the error is retryable */
  retryable: boolean;
  /** Suggested retry delay in milliseconds */
  retryAfterMs?: number;
}

// ============================================================================
// Service Interface
// ============================================================================

/**
 * Credential service interface - contract for credential management
 */
export interface ICredentialService {
  // === Credential Management ===

  /**
   * Store a new credential
   */
  storeCredential(
    type: CredentialType,
    data: DecryptedCredential,
    name: string,
    metadata?: Partial<CredentialMetadata>
  ): Promise<PlatformResult<StoredCredential>>;

  /**
   * Update an existing credential
   */
  updateCredential(
    credentialId: string,
    updates: {
      data?: DecryptedCredential;
      name?: string;
      metadata?: Partial<CredentialMetadata>;
      isActive?: boolean;
    }
  ): Promise<PlatformResult<StoredCredential>>;

  /**
   * Delete a credential and all associated grants
   */
  deleteCredential(credentialId: string): Promise<PlatformResult<void>>;

  /**
   * List all credentials for the current user (no secrets)
   */
  listCredentials(): Promise<PlatformResult<StoredCredential[]>>;

  /**
   * Get a single credential (no secrets)
   */
  getCredential(credentialId: string): Promise<PlatformResult<StoredCredential>>;

  /**
   * Check if user has a credential of a specific type
   */
  hasCredentialType(type: CredentialType): Promise<PlatformResult<boolean>>;

  // === Grant Management ===

  /**
   * Grant a widget access to a credential
   */
  grantWidgetAccess(
    credentialId: string,
    request: CredentialGrantRequest,
    options?: {
      permissionLevel?: CredentialPermissionLevel;
      allowedOperations?: ApiOperation[];
      dailyLimit?: number;
      expiresAt?: string | null;
      notes?: string;
    }
  ): Promise<PlatformResult<CredentialGrant>>;

  /**
   * Revoke a widget's access to a credential
   */
  revokeWidgetAccess(grantId: string): Promise<PlatformResult<void>>;

  /**
   * Update an existing grant
   */
  updateGrant(
    grantId: string,
    updates: Partial<Pick<CredentialGrant,
      'permissionLevel' | 'allowedOperations' | 'dailyRequestLimit' |
      'expiresAt' | 'isActive' | 'notes'
    >>
  ): Promise<PlatformResult<CredentialGrant>>;

  /**
   * Check if a widget has access to a credential
   */
  checkWidgetAccess(
    widgetId: string,
    canvasId: string,
    credentialType: CredentialType,
    operation: ApiOperation
  ): Promise<CredentialAccessCheck>;

  /**
   * Get all grants for a widget
   */
  getWidgetGrants(widgetId: string, canvasId: string): Promise<PlatformResult<CredentialGrant[]>>;

  /**
   * Get all grants for a credential
   */
  getCredentialGrants(credentialId: string): Promise<PlatformResult<CredentialGrant[]>>;

  // === API Proxy ===

  /**
   * Proxy an API call for a widget
   * This is the ONLY way widgets can use credentials
   */
  proxyApiCall<T = unknown>(
    widgetId: string,
    canvasId: string,
    request: ProxyApiRequest
  ): Promise<ProxyApiResponse<T>>;

  // === Events ===

  /**
   * Subscribe to credential events
   */
  onCredentialEvent(
    callback: (event: CredentialEvent) => void
  ): () => void;
}

// ============================================================================
// Events
// ============================================================================

/**
 * Credential-related events
 */
export type CredentialEvent =
  | { type: 'credential:stored'; payload: { credential: StoredCredential } }
  | { type: 'credential:updated'; payload: { credential: StoredCredential } }
  | { type: 'credential:deleted'; payload: { credentialId: string } }
  | { type: 'grant:created'; payload: { grant: CredentialGrant } }
  | { type: 'grant:updated'; payload: { grant: CredentialGrant } }
  | { type: 'grant:revoked'; payload: { grantId: string } }
  | { type: 'grant:request'; payload: { request: CredentialGrantRequest } }
  | { type: 'proxy:request'; payload: { widgetId: string; credentialType: CredentialType; operation: ApiOperation } }
  | { type: 'proxy:success'; payload: { widgetId: string; credentialType: CredentialType; durationMs: number } }
  | { type: 'proxy:error'; payload: { widgetId: string; credentialType: CredentialType; error: string } };

// ============================================================================
// Credential Type Registry
// ============================================================================

/**
 * Registry of supported credential types with metadata
 */
export const CREDENTIAL_TYPE_REGISTRY: Record<CredentialType, CredentialTypeInfo> = {
  openai: {
    id: 'openai',
    name: 'OpenAI',
    description: 'GPT models, DALL-E, Whisper, and more',
    icon: 'sparkles',
    baseUrl: 'https://api.openai.com/v1',
    docsUrl: 'https://platform.openai.com/docs',
    requiredFields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'secret',
        required: true,
        description: 'Your OpenAI API key (starts with sk-)',
        placeholder: 'sk-...',
        validation: { pattern: '^sk-[a-zA-Z0-9-_]+$' },
      },
    ],
    optionalFields: [
      {
        name: 'organizationId',
        label: 'Organization ID',
        type: 'string',
        required: false,
        description: 'Optional organization ID for team accounts',
        placeholder: 'org-...',
      },
    ],
    supportedOperations: ['chat', 'completion', 'embedding', 'image-gen', 'audio-transcribe', 'audio-generate'],
    rateLimit: { maxRequests: 60, windowMs: 60000 },
  },

  anthropic: {
    id: 'anthropic',
    name: 'Anthropic',
    description: 'Claude AI models',
    icon: 'message-circle',
    baseUrl: 'https://api.anthropic.com/v1',
    docsUrl: 'https://docs.anthropic.com',
    requiredFields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'secret',
        required: true,
        description: 'Your Anthropic API key',
        placeholder: 'sk-ant-...',
        validation: { pattern: '^sk-ant-[a-zA-Z0-9-_]+$' },
      },
    ],
    supportedOperations: ['chat', 'completion'],
    rateLimit: { maxRequests: 60, windowMs: 60000 },
  },

  'google-ai': {
    id: 'google-ai',
    name: 'Google AI',
    description: 'Gemini and PaLM models',
    icon: 'brain',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    docsUrl: 'https://ai.google.dev/docs',
    requiredFields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'secret',
        required: true,
        description: 'Your Google AI API key',
      },
    ],
    supportedOperations: ['chat', 'completion', 'embedding', 'image-gen'],
    rateLimit: { maxRequests: 60, windowMs: 60000 },
  },

  stability: {
    id: 'stability',
    name: 'Stability AI',
    description: 'Stable Diffusion and related models',
    icon: 'image',
    baseUrl: 'https://api.stability.ai/v1',
    docsUrl: 'https://platform.stability.ai/docs',
    requiredFields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'secret',
        required: true,
        description: 'Your Stability AI API key',
      },
    ],
    supportedOperations: ['image-gen', 'image-edit'],
    rateLimit: { maxRequests: 30, windowMs: 60000 },
  },

  replicate: {
    id: 'replicate',
    name: 'Replicate',
    description: 'Run open-source ML models',
    icon: 'cpu',
    baseUrl: 'https://api.replicate.com/v1',
    docsUrl: 'https://replicate.com/docs',
    requiredFields: [
      {
        name: 'apiKey',
        label: 'API Token',
        type: 'secret',
        required: true,
        description: 'Your Replicate API token',
      },
    ],
    supportedOperations: ['image-gen', 'image-edit', 'audio-generate', 'custom'],
    rateLimit: { maxRequests: 60, windowMs: 60000 },
  },

  huggingface: {
    id: 'huggingface',
    name: 'Hugging Face',
    description: 'Hugging Face Inference API',
    icon: 'smile',
    baseUrl: 'https://api-inference.huggingface.co',
    docsUrl: 'https://huggingface.co/docs/api-inference',
    requiredFields: [
      {
        name: 'apiKey',
        label: 'API Token',
        type: 'secret',
        required: true,
        description: 'Your Hugging Face API token',
        placeholder: 'hf_...',
      },
    ],
    supportedOperations: ['chat', 'completion', 'embedding', 'image-gen', 'custom'],
    rateLimit: { maxRequests: 30, windowMs: 60000 },
  },

  weather: {
    id: 'weather',
    name: 'Weather API',
    description: 'Weather data (OpenWeatherMap, etc.)',
    icon: 'cloud',
    docsUrl: 'https://openweathermap.org/api',
    requiredFields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'secret',
        required: true,
        description: 'Your weather API key',
      },
      {
        name: 'customBaseUrl',
        label: 'API Base URL',
        type: 'url',
        required: true,
        description: 'Base URL for the weather API',
        placeholder: 'https://api.openweathermap.org/data/2.5',
      },
    ],
    supportedOperations: ['data-read'],
    rateLimit: { maxRequests: 60, windowMs: 60000 },
  },

  maps: {
    id: 'maps',
    name: 'Maps API',
    description: 'Maps and geocoding (Google Maps, Mapbox)',
    icon: 'map',
    requiredFields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'secret',
        required: true,
        description: 'Your maps API key',
      },
      {
        name: 'customBaseUrl',
        label: 'API Base URL',
        type: 'url',
        required: true,
        description: 'Base URL for the maps API',
      },
    ],
    supportedOperations: ['data-read', 'search'],
    rateLimit: { maxRequests: 100, windowMs: 60000 },
  },

  github: {
    id: 'github',
    name: 'GitHub',
    description: 'GitHub API for repositories and issues',
    icon: 'github',
    baseUrl: 'https://api.github.com',
    docsUrl: 'https://docs.github.com/en/rest',
    requiredFields: [
      {
        name: 'accessToken',
        label: 'Personal Access Token',
        type: 'secret',
        required: true,
        description: 'GitHub personal access token',
        placeholder: 'ghp_...',
      },
    ],
    supportedOperations: ['data-read', 'data-write', 'search'],
    rateLimit: { maxRequests: 30, windowMs: 60000 },
  },

  notion: {
    id: 'notion',
    name: 'Notion',
    description: 'Notion API for databases and pages',
    icon: 'book',
    baseUrl: 'https://api.notion.com/v1',
    docsUrl: 'https://developers.notion.com',
    requiredFields: [
      {
        name: 'accessToken',
        label: 'Integration Token',
        type: 'secret',
        required: true,
        description: 'Notion integration token',
        placeholder: 'secret_...',
      },
    ],
    supportedOperations: ['data-read', 'data-write', 'search'],
    rateLimit: { maxRequests: 30, windowMs: 60000 },
  },

  airtable: {
    id: 'airtable',
    name: 'Airtable',
    description: 'Airtable API for bases and tables',
    icon: 'table',
    baseUrl: 'https://api.airtable.com/v0',
    docsUrl: 'https://airtable.com/developers/web/api',
    requiredFields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'secret',
        required: true,
        description: 'Airtable personal access token',
        placeholder: 'pat...',
      },
    ],
    supportedOperations: ['data-read', 'data-write'],
    rateLimit: { maxRequests: 5, windowMs: 1000 },
  },

  stripe: {
    id: 'stripe',
    name: 'Stripe',
    description: 'Stripe payment processing',
    icon: 'credit-card',
    baseUrl: 'https://api.stripe.com/v1',
    docsUrl: 'https://stripe.com/docs/api',
    requiredFields: [
      {
        name: 'apiKey',
        label: 'Secret Key',
        type: 'secret',
        required: true,
        description: 'Stripe secret key (starts with sk_)',
        placeholder: 'sk_...',
        validation: { pattern: '^sk_(test_|live_)[a-zA-Z0-9]+$' },
      },
    ],
    supportedOperations: ['payment', 'data-read'],
    rateLimit: { maxRequests: 100, windowMs: 1000 },
  },

  twilio: {
    id: 'twilio',
    name: 'Twilio',
    description: 'SMS and voice communications',
    icon: 'phone',
    baseUrl: 'https://api.twilio.com/2010-04-01',
    docsUrl: 'https://www.twilio.com/docs',
    requiredFields: [
      {
        name: 'apiKey',
        label: 'Account SID',
        type: 'string',
        required: true,
        description: 'Twilio Account SID',
        placeholder: 'AC...',
      },
      {
        name: 'apiSecret',
        label: 'Auth Token',
        type: 'secret',
        required: true,
        description: 'Twilio Auth Token',
      },
    ],
    supportedOperations: ['notify'],
    rateLimit: { maxRequests: 30, windowMs: 60000 },
  },

  sendgrid: {
    id: 'sendgrid',
    name: 'SendGrid',
    description: 'Email delivery service',
    icon: 'mail',
    baseUrl: 'https://api.sendgrid.com/v3',
    docsUrl: 'https://docs.sendgrid.com',
    requiredFields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'secret',
        required: true,
        description: 'SendGrid API key',
        placeholder: 'SG...',
      },
    ],
    supportedOperations: ['notify'],
    rateLimit: { maxRequests: 100, windowMs: 60000 },
  },

  firebase: {
    id: 'firebase',
    name: 'Firebase',
    description: 'Firebase services (Firestore, Storage, etc.)',
    icon: 'flame',
    docsUrl: 'https://firebase.google.com/docs',
    requiredFields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'secret',
        required: true,
        description: 'Firebase Web API key',
      },
      {
        name: 'projectId',
        label: 'Project ID',
        type: 'string',
        required: true,
        description: 'Firebase project ID',
      },
    ],
    supportedOperations: ['data-read', 'data-write'],
    rateLimit: { maxRequests: 100, windowMs: 60000 },
  },

  supabase: {
    id: 'supabase',
    name: 'Supabase (External)',
    description: 'External Supabase project',
    icon: 'database',
    docsUrl: 'https://supabase.com/docs',
    requiredFields: [
      {
        name: 'apiKey',
        label: 'Anon/Service Key',
        type: 'secret',
        required: true,
        description: 'Supabase anon or service role key',
      },
      {
        name: 'customBaseUrl',
        label: 'Project URL',
        type: 'url',
        required: true,
        description: 'Supabase project URL',
        placeholder: 'https://xxxx.supabase.co',
      },
    ],
    supportedOperations: ['data-read', 'data-write', 'search'],
    rateLimit: { maxRequests: 100, windowMs: 60000 },
  },

  custom: {
    id: 'custom',
    name: 'Custom API',
    description: 'User-defined custom API endpoint',
    icon: 'settings',
    requiredFields: [
      {
        name: 'apiKey',
        label: 'API Key / Token',
        type: 'secret',
        required: true,
        description: 'Authentication key or token',
      },
      {
        name: 'customBaseUrl',
        label: 'Base URL',
        type: 'url',
        required: true,
        description: 'API base URL',
        placeholder: 'https://api.example.com',
      },
    ],
    optionalFields: [
      {
        name: 'customHeaderName',
        label: 'Auth Header Name',
        type: 'string',
        required: false,
        description: 'Custom authorization header name',
        placeholder: 'Authorization',
      },
      {
        name: 'customHeaderPrefix',
        label: 'Auth Header Prefix',
        type: 'string',
        required: false,
        description: 'Prefix for the auth header value',
        placeholder: 'Bearer',
      },
    ],
    supportedOperations: ['data-read', 'data-write', 'search', 'custom'],
    rateLimit: { maxRequests: 60, windowMs: 60000 },
  },
};

/**
 * Get credential type info by type
 */
export function getCredentialTypeInfo(type: CredentialType): CredentialTypeInfo {
  return CREDENTIAL_TYPE_REGISTRY[type];
}

/**
 * List all available credential types
 */
export function listCredentialTypes(): CredentialTypeInfo[] {
  return Object.values(CREDENTIAL_TYPE_REGISTRY);
}
