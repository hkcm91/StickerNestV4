/**
 * StickerNest v5 - Platform Security Utilities
 *
 * Provides secure token generation, basic encryption, and
 * security-related helpers for the platform layer.
 *
 * @module platform/utils/security
 * @version 5.0.0
 */

// ============================================================================
// Secure Token Generation
// ============================================================================

/**
 * Generate a cryptographically secure random token
 *
 * @param length - Length of the token in bytes (default 32)
 * @returns Hex-encoded random token
 */
export function generateSecureToken(length: number = 32): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // Fallback for environments without crypto API
  let token = '';
  const chars = 'abcdef0123456789';
  for (let i = 0; i < length * 2; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}

/**
 * Generate a dev mode session token
 * Includes timestamp for uniqueness and can be invalidated
 */
export function generateDevSessionToken(): string {
  const timestamp = Date.now().toString(36);
  const random = generateSecureToken(16);
  return `dev_${timestamp}_${random}`;
}

/**
 * Validate a dev session token format
 */
export function isValidDevToken(token: string): boolean {
  if (!token || typeof token !== 'string') return false;
  return token.startsWith('dev_') && token.length >= 40;
}

// ============================================================================
// Basic Encryption (for localStorage sensitive data)
// ============================================================================

/**
 * Simple XOR-based obfuscation for localStorage values.
 * NOTE: This is NOT cryptographically secure encryption.
 * For production, use Web Crypto API with proper key management.
 * This provides basic protection against casual inspection.
 */
const OBFUSCATION_KEY = 'stickernest-local-v5';

/**
 * Obfuscate a string for localStorage storage
 * @param data - Plain text data
 * @returns Base64-encoded obfuscated string
 */
export function obfuscate(data: string): string {
  if (!data) return '';

  let result = '';
  for (let i = 0; i < data.length; i++) {
    const charCode = data.charCodeAt(i) ^ OBFUSCATION_KEY.charCodeAt(i % OBFUSCATION_KEY.length);
    result += String.fromCharCode(charCode);
  }

  // Base64 encode for safe storage
  try {
    return btoa(result);
  } catch {
    return result;
  }
}

/**
 * De-obfuscate a string from localStorage
 * @param encoded - Base64-encoded obfuscated string
 * @returns Plain text data
 */
export function deobfuscate(encoded: string): string {
  if (!encoded) return '';

  let data: string;
  try {
    data = atob(encoded);
  } catch {
    data = encoded;
  }

  let result = '';
  for (let i = 0; i < data.length; i++) {
    const charCode = data.charCodeAt(i) ^ OBFUSCATION_KEY.charCodeAt(i % OBFUSCATION_KEY.length);
    result += String.fromCharCode(charCode);
  }

  return result;
}

// ============================================================================
// Rate Limiting
// ============================================================================

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

/**
 * Check if an operation should be rate limited
 *
 * @param key - Unique identifier for the operation (e.g., 'sync:userId:sourceId')
 * @param maxRequests - Maximum requests allowed in the window
 * @param windowMs - Time window in milliseconds
 * @returns Object with allowed status and retry info
 */
export function checkRateLimit(
  key: string,
  maxRequests: number = 10,
  windowMs: number = 60000
): { allowed: boolean; retryAfterMs?: number; remaining: number } {
  const now = Date.now();
  const entry = rateLimitStore.get(key);

  // Clean up expired entries
  if (entry && now >= entry.resetTime) {
    rateLimitStore.delete(key);
  }

  const current = rateLimitStore.get(key);

  if (!current) {
    // First request in this window
    rateLimitStore.set(key, {
      count: 1,
      resetTime: now + windowMs,
    });
    return { allowed: true, remaining: maxRequests - 1 };
  }

  if (current.count >= maxRequests) {
    // Rate limit exceeded
    return {
      allowed: false,
      retryAfterMs: current.resetTime - now,
      remaining: 0,
    };
  }

  // Increment counter
  current.count++;
  return { allowed: true, remaining: maxRequests - current.count };
}

/**
 * Reset rate limit for a specific key
 */
export function resetRateLimit(key: string): void {
  rateLimitStore.delete(key);
}

/**
 * Clear all rate limit entries (for testing)
 */
export function clearAllRateLimits(): void {
  rateLimitStore.clear();
}

// ============================================================================
// Debounce Helper
// ============================================================================

const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * Debounce an async operation
 *
 * @param key - Unique identifier for the operation
 * @param fn - Function to execute
 * @param delayMs - Delay in milliseconds
 * @returns Promise that resolves with the function result
 */
export function debounceAsync<T>(
  key: string,
  fn: () => Promise<T>,
  delayMs: number = 300
): Promise<T> {
  return new Promise((resolve, reject) => {
    const existing = debounceTimers.get(key);
    if (existing) {
      clearTimeout(existing);
    }

    const timer = setTimeout(async () => {
      debounceTimers.delete(key);
      try {
        const result = await fn();
        resolve(result);
      } catch (error) {
        reject(error);
      }
    }, delayMs);

    debounceTimers.set(key, timer);
  });
}

/**
 * Cancel a pending debounced operation
 */
export function cancelDebounce(key: string): void {
  const timer = debounceTimers.get(key);
  if (timer) {
    clearTimeout(timer);
    debounceTimers.delete(key);
  }
}

// ============================================================================
// Input Sanitization
// ============================================================================

/**
 * Sanitize a string for safe storage/display
 * Removes potentially dangerous characters
 */
export function sanitizeString(input: string, maxLength: number = 1000): string {
  if (!input || typeof input !== 'string') return '';

  return input
    .slice(0, maxLength)
    .replace(/[<>]/g, '') // Remove HTML brackets
    .replace(/javascript:/gi, '') // Remove javascript: protocol
    .replace(/on\w+=/gi, '') // Remove event handlers
    .trim();
}

/**
 * Validate an email address format
 */
export function isValidEmail(email: string): boolean {
  if (!email || typeof email !== 'string') return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 254;
}

/**
 * Validate a URL format
 */
export function isValidUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return ['http:', 'https:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}
