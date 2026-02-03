/**
 * Runtime API key helpers
 * Allows reading keys from multiple sources:
 * - Secure encrypted storage (useSecureApiKeyStore)
 * - StickerNestConfig (runtime injection)
 * - Environment variables (Vite build-time)
 * - sessionStorage/localStorage (legacy fallback)
 * - Parent frame VITE_ENV (iframe embedding)
 */

import { getSecureApiKeySync, type SecureAIProvider } from '../../state/useSecureApiKeyStore';

export type RuntimeApiProvider = 'replicate' | 'openai' | 'anthropic' | 'google';

const ENV_VAR_BY_PROVIDER: Record<RuntimeApiProvider, string> = {
  replicate: 'VITE_REPLICATE_API_TOKEN',
  openai: 'VITE_OPENAI_API_KEY',
  anthropic: 'VITE_ANTHROPIC_API_KEY',
  google: 'VITE_GOOGLE_API_KEY',
};

// Map runtime providers to secure store providers (google not in secure store yet)
const SECURE_STORE_PROVIDER_MAP: Partial<Record<RuntimeApiProvider, SecureAIProvider>> = {
  replicate: 'replicate',
  openai: 'openai',
  anthropic: 'anthropic',
};

function readRuntimeEnvVar(name: string): string | null {
  if (typeof window === 'undefined') return null;

  const win = window as unknown as {
    StickerNestConfig?: Record<string, string>;
    parent?: { VITE_ENV?: Record<string, string> };
  };

  // 1. Check StickerNestConfig (runtime injection)
  if (win.StickerNestConfig?.[name]) {
    return win.StickerNestConfig[name];
  }

  // 2. Check Vite's import.meta.env (build-time injection from .env)
  try {
    const metaEnv = (import.meta as any).env;
    if (metaEnv?.[name]) {
      return metaEnv[name];
    }
  } catch {
    // Ignore if import.meta not available
  }

  // 3. Check sessionStorage (user-provided at runtime)
  try {
    const stored = sessionStorage.getItem(`sn_${name}`);
    if (stored) return stored;
  } catch {
    // Ignore storage access errors (e.g., blocked)
  }

  // 4. Check localStorage (user-provided at runtime)
  try {
    const stored = localStorage.getItem(`sn_${name}`);
    if (stored) return stored;
  } catch {
    // Ignore storage access errors (e.g., blocked)
  }

  // 5. Check parent frame VITE_ENV (iframe embedding)
  if (win.parent?.VITE_ENV?.[name]) {
    return win.parent.VITE_ENV[name];
  }

  return null;
}

/**
 * Get API key for a provider from all available sources.
 * Priority:
 * 1. Secure encrypted storage (user-saved keys from settings panel)
 * 2. StickerNestConfig (runtime injection)
 * 3. Environment variables (build-time)
 * 4. Session/local storage (legacy)
 * 5. Parent frame (iframe embedding)
 */
export function getRuntimeApiKey(provider: RuntimeApiProvider): string | null {
  // First, check the secure encrypted storage (highest priority for user-saved keys)
  const secureProvider = SECURE_STORE_PROVIDER_MAP[provider];
  if (secureProvider) {
    const secureKey = getSecureApiKeySync(secureProvider);
    if (secureKey) {
      return secureKey;
    }
  }

  // Fall back to environment variables and other sources
  const envVar = ENV_VAR_BY_PROVIDER[provider];
  return readRuntimeEnvVar(envVar);
}
