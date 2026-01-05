/**
 * StickerNest v2 - Widget Request Bridge
 * Enables iframe widgets to make authenticated API calls through the host
 *
 * Security benefits:
 * - Widgets don't handle credentials directly
 * - API endpoints are whitelisted
 * - Rate limiting can be applied per widget
 * - Host can audit/log all widget API usage
 */

import { EventBus } from './EventBus';

// ============================================
// Types
// ============================================

/** Request message from widget iframe */
export interface WidgetRequestMessage {
  type: 'widget-request';
  widgetId: string;
  requestId: string;
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  body?: unknown;
  headers?: Record<string, string>;
}

/** Response message to widget iframe */
export interface WidgetResponseMessage {
  type: 'widget-response';
  widgetId: string;
  requestId: string;
  success: boolean;
  status?: number;
  data?: unknown;
  error?: string;
}

/** Allowed API endpoint pattern */
interface AllowedEndpoint {
  pattern: RegExp;
  methods: ('GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH')[];
  requiresAuth?: boolean;
  rateLimit?: number; // requests per minute
}

/** Bridge configuration */
export interface WidgetRequestBridgeConfig {
  eventBus: EventBus;
  apiBase?: string;
  debugEnabled?: boolean;
  customEndpoints?: AllowedEndpoint[];
}

// ============================================
// Allowed Endpoints (Whitelist)
// ============================================

const DEFAULT_ALLOWED_ENDPOINTS: AllowedEndpoint[] = [
  // Commerce - Products (read-only for widgets)
  { pattern: /^\/commerce\/products\/?$/, methods: ['GET'] },
  { pattern: /^\/commerce\/products\/[^/]+$/, methods: ['GET'] },
  { pattern: /^\/commerce\/products\/[^/]+\/checkout$/, methods: ['POST'] },

  // Commerce - Checkout
  { pattern: /^\/commerce\/checkout\/success$/, methods: ['GET'] },

  // Commerce - Customer (authenticated)
  { pattern: /^\/commerce\/customer\/session$/, methods: ['GET'], requiresAuth: true },
  { pattern: /^\/commerce\/customer\/access$/, methods: ['GET'], requiresAuth: true },
  { pattern: /^\/commerce\/customer\/orders$/, methods: ['GET'], requiresAuth: true },
  { pattern: /^\/commerce\/customer\/cart$/, methods: ['GET', 'PUT', 'DELETE'], requiresAuth: true },
  { pattern: /^\/commerce\/customer\/profile$/, methods: ['GET', 'PUT'], requiresAuth: true },
  { pattern: /^\/commerce\/customer\/subscription$/, methods: ['GET', 'POST', 'DELETE'], requiresAuth: true },

  // Commerce - Downloads
  { pattern: /^\/commerce\/downloads$/, methods: ['GET'], requiresAuth: true },
  { pattern: /^\/commerce\/downloads\/[^/]+\/status$/, methods: ['GET'], requiresAuth: true },
  { pattern: /^\/commerce\/downloads\/[^/]+\/request$/, methods: ['POST'], requiresAuth: true },

  // Commerce - Forms
  { pattern: /^\/commerce\/forms\/submit$/, methods: ['POST'], rateLimit: 5 },

  // Commerce - Coupons
  { pattern: /^\/commerce\/coupons\/validate$/, methods: ['POST'], rateLimit: 10 },

  // Commerce - Auth (magic link)
  { pattern: /^\/commerce\/customer\/magic-link$/, methods: ['POST'], rateLimit: 3 },
  { pattern: /^\/commerce\/customer\/verify-magic-link$/, methods: ['POST'], rateLimit: 5 },
  { pattern: /^\/commerce\/customer\/login$/, methods: ['POST'], rateLimit: 5 },
  { pattern: /^\/commerce\/customer\/register$/, methods: ['POST'], rateLimit: 5 },
  { pattern: /^\/commerce\/customer\/logout$/, methods: ['POST'] },

  // Canvas - Public data
  { pattern: /^\/canvases\/[^/]+$/, methods: ['GET'] },
  { pattern: /^\/canvases\/slug\/[^/]+$/, methods: ['GET'] },
];

// ============================================
// Rate Limiting
// ============================================

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

class RateLimiter {
  private limits: Map<string, RateLimitEntry> = new Map();

  check(key: string, limit: number): boolean {
    const now = Date.now();
    const entry = this.limits.get(key);

    if (!entry || entry.resetAt < now) {
      this.limits.set(key, { count: 1, resetAt: now + 60000 });
      return true;
    }

    if (entry.count >= limit) {
      return false;
    }

    entry.count++;
    return true;
  }

  // Cleanup old entries periodically
  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.limits.entries()) {
      if (entry.resetAt < now) {
        this.limits.delete(key);
      }
    }
  }
}

// ============================================
// Widget Request Bridge
// ============================================

export class WidgetRequestBridge {
  private eventBus: EventBus;
  private apiBase: string;
  private debugEnabled: boolean;
  private allowedEndpoints: AllowedEndpoint[];
  private rateLimiter: RateLimiter;
  private cleanupInterval: number;

  /** Map of widget instance ID to iframe element */
  private iframeRegistry: Map<string, HTMLIFrameElement> = new Map();

  /** Bound message handler for cleanup */
  private messageHandler: (event: MessageEvent) => void;

  constructor(config: WidgetRequestBridgeConfig) {
    this.eventBus = config.eventBus;
    this.apiBase = config.apiBase || '/api';
    this.debugEnabled = config.debugEnabled ?? false;
    this.allowedEndpoints = [
      ...DEFAULT_ALLOWED_ENDPOINTS,
      ...(config.customEndpoints || []),
    ];
    this.rateLimiter = new RateLimiter();

    // Bind and register message handler
    this.messageHandler = this.handleMessage.bind(this);
    window.addEventListener('message', this.messageHandler);

    // Cleanup rate limiter periodically
    this.cleanupInterval = window.setInterval(() => {
      this.rateLimiter.cleanup();
    }, 60000);

    this.log('WidgetRequestBridge initialized');
  }

  /**
   * Register a widget iframe for request handling
   */
  registerWidget(instanceId: string, iframe: HTMLIFrameElement): void {
    this.iframeRegistry.set(instanceId, iframe);
    this.log(`Registered widget for requests: ${instanceId}`);
  }

  /**
   * Unregister a widget iframe
   */
  unregisterWidget(instanceId: string): void {
    this.iframeRegistry.delete(instanceId);
    this.log(`Unregistered widget: ${instanceId}`);
  }

  /**
   * Handle incoming postMessage from widget iframes
   */
  private handleMessage(event: MessageEvent): void {
    // Validate message structure
    if (!event.data || typeof event.data !== 'object') return;
    if (event.data.type !== 'widget-request') return;

    const message = event.data as WidgetRequestMessage;

    // Find the widget by source window
    let widgetId = message.widgetId;
    const matchingEntry = Array.from(this.iframeRegistry.entries()).find(
      ([, el]) => el.contentWindow === event.source
    );

    if (matchingEntry) {
      widgetId = matchingEntry[0];
    }

    // Process the request
    this.processRequest(widgetId, message, event.source as Window);
  }

  /**
   * Process a widget API request
   */
  private async processRequest(
    widgetId: string,
    message: WidgetRequestMessage,
    source: Window
  ): Promise<void> {
    const { requestId, endpoint, method, body, headers } = message;

    try {
      // Validate endpoint
      const endpointConfig = this.findAllowedEndpoint(endpoint, method);
      if (!endpointConfig) {
        this.sendResponse(source, widgetId, requestId, {
          success: false,
          status: 403,
          error: `Endpoint not allowed: ${method} ${endpoint}`,
        });
        return;
      }

      // Check rate limit
      if (endpointConfig.rateLimit) {
        const rateLimitKey = `${widgetId}:${endpoint}`;
        if (!this.rateLimiter.check(rateLimitKey, endpointConfig.rateLimit)) {
          this.sendResponse(source, widgetId, requestId, {
            success: false,
            status: 429,
            error: 'Rate limit exceeded. Please try again later.',
          });
          return;
        }
      }

      // Build request URL
      const url = `${this.apiBase}${endpoint}`;

      // Build request options
      const fetchOptions: RequestInit = {
        method,
        credentials: 'include', // Include cookies for authenticated requests
        headers: {
          'Content-Type': 'application/json',
          'X-Widget-Request': 'true',
          'X-Widget-Id': widgetId,
          ...(headers || {}),
        },
      };

      if (body && method !== 'GET') {
        fetchOptions.body = JSON.stringify(body);
      }

      this.log(`Widget request: ${method} ${endpoint}`, 'debug', { widgetId, body });

      // Make the request
      const response = await fetch(url, fetchOptions);
      const responseData = await response.json().catch(() => null);

      // Send response back to widget
      this.sendResponse(source, widgetId, requestId, {
        success: response.ok,
        status: response.status,
        data: responseData,
        error: !response.ok ? (responseData?.error?.message || `HTTP ${response.status}`) : undefined,
      });

      // Emit audit event
      this.eventBus.emit({
        type: 'widget:request:complete',
        scope: 'canvas',
        payload: {
          widgetId,
          endpoint,
          method,
          status: response.status,
          success: response.ok,
        },
      });

    } catch (error) {
      this.log(`Widget request failed: ${endpoint}`, 'error', error);

      this.sendResponse(source, widgetId, requestId, {
        success: false,
        status: 500,
        error: error instanceof Error ? error.message : 'Request failed',
      });
    }
  }

  /**
   * Find allowed endpoint configuration
   */
  private findAllowedEndpoint(
    endpoint: string,
    method: string
  ): AllowedEndpoint | null {
    // Remove query string for pattern matching
    const pathOnly = endpoint.split('?')[0];

    for (const allowed of this.allowedEndpoints) {
      if (allowed.pattern.test(pathOnly) && allowed.methods.includes(method as any)) {
        return allowed;
      }
    }

    return null;
  }

  /**
   * Send response to widget iframe
   */
  private sendResponse(
    source: Window,
    widgetId: string,
    requestId: string,
    result: { success: boolean; status?: number; data?: unknown; error?: string }
  ): void {
    const response: WidgetResponseMessage = {
      type: 'widget-response',
      widgetId,
      requestId,
      ...result,
    };

    source.postMessage(response, '*');
  }

  /**
   * Cleanup and destroy the bridge
   */
  destroy(): void {
    window.removeEventListener('message', this.messageHandler);
    window.clearInterval(this.cleanupInterval);
    this.iframeRegistry.clear();
    this.log('WidgetRequestBridge destroyed');
  }

  /**
   * Debug logging
   */
  private log(
    message: string,
    level: 'debug' | 'info' | 'warn' | 'error' = 'info',
    data?: unknown
  ): void {
    if (!this.debugEnabled && level === 'debug') return;

    const prefix = '[WidgetRequestBridge]';
    switch (level) {
      case 'debug':
        console.debug(prefix, message, data ?? '');
        break;
      case 'warn':
        console.warn(prefix, message, data ?? '');
        break;
      case 'error':
        console.error(prefix, message, data ?? '');
        break;
      default:
        console.log(prefix, message, data ?? '');
    }
  }
}

// ============================================
// Singleton Instance
// ============================================

let bridgeInstance: WidgetRequestBridge | null = null;

/**
 * Get or create the global WidgetRequestBridge instance
 */
export function getWidgetRequestBridge(
  config?: WidgetRequestBridgeConfig
): WidgetRequestBridge {
  if (!bridgeInstance && config) {
    bridgeInstance = new WidgetRequestBridge(config);
  }
  if (!bridgeInstance) {
    throw new Error('WidgetRequestBridge not initialized. Call with config first.');
  }
  return bridgeInstance;
}

/**
 * Destroy the global bridge instance
 */
export function destroyWidgetRequestBridge(): void {
  if (bridgeInstance) {
    bridgeInstance.destroy();
    bridgeInstance = null;
  }
}

// ============================================
// Widget-side Helper (to be included in widget bundles)
// ============================================

/**
 * Helper function for widgets to make API requests through the bridge
 * Include this in widget code to easily make authenticated API calls
 */
export const widgetRequestHelper = `
// Widget API Request Helper
// Use this instead of direct fetch() for authenticated API calls

window.__widgetRequestId = 0;
window.__widgetRequestCallbacks = new Map();

// Handle responses from host
window.addEventListener('message', (event) => {
  if (event.data?.type === 'widget-response') {
    const callback = window.__widgetRequestCallbacks.get(event.data.requestId);
    if (callback) {
      window.__widgetRequestCallbacks.delete(event.data.requestId);
      callback(event.data);
    }
  }
});

// Make an API request through the host bridge
window.widgetRequest = function(endpoint, options = {}) {
  return new Promise((resolve, reject) => {
    const requestId = 'req_' + (++window.__widgetRequestId);
    const widgetId = window.__WIDGET_ID__ || 'unknown';

    window.__widgetRequestCallbacks.set(requestId, (response) => {
      if (response.success) {
        resolve({ ok: true, status: response.status, data: response.data });
      } else {
        reject(new Error(response.error || 'Request failed'));
      }
    });

    // Timeout after 30 seconds
    setTimeout(() => {
      if (window.__widgetRequestCallbacks.has(requestId)) {
        window.__widgetRequestCallbacks.delete(requestId);
        reject(new Error('Request timeout'));
      }
    }, 30000);

    parent.postMessage({
      type: 'widget-request',
      widgetId: widgetId,
      requestId: requestId,
      endpoint: endpoint,
      method: options.method || 'GET',
      body: options.body,
      headers: options.headers,
    }, '*');
  });
};

// Convenience methods
window.widgetGet = (endpoint) => window.widgetRequest(endpoint, { method: 'GET' });
window.widgetPost = (endpoint, body) => window.widgetRequest(endpoint, { method: 'POST', body });
window.widgetPut = (endpoint, body) => window.widgetRequest(endpoint, { method: 'PUT', body });
window.widgetDelete = (endpoint) => window.widgetRequest(endpoint, { method: 'DELETE' });
`;
