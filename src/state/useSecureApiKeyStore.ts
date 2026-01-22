/**
 * StickerNest v2 - Secure API Key Store
 * Zustand store for managing encrypted API keys using AES-GCM encryption.
 * Keys are encrypted client-side before storage to prevent plaintext exposure.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

// ============================================
// Types
// ============================================

/** Supported AI providers for image generation */
export type SecureAIProvider = 'openai' | 'replicate' | 'anthropic';

/** Key validation status */
export type KeyStatus = 'valid' | 'invalid' | 'missing' | 'validating';

/** Encrypted key data stored in localStorage */
interface EncryptedKeyData {
  encrypted: string;  // Base64 encoded encrypted data
  iv: string;         // Base64 encoded IV
  timestamp: number;  // When key was stored
}

/** Store state */
interface SecureApiKeyState {
  /** Encrypted keys by provider (Base64 encoded) */
  encryptedKeys: Record<SecureAIProvider, EncryptedKeyData | null>;
  /** Validation status per provider */
  keyStatus: Record<SecureAIProvider, KeyStatus>;
  /** Whether to use server keys (fallback) vs personal keys */
  useServerKeys: boolean;
  /** Last validation timestamps */
  lastValidated: Record<SecureAIProvider, number | null>;
}

interface SecureApiKeyActions {
  /** Set and encrypt an API key for a provider */
  setApiKey: (provider: SecureAIProvider, plainKey: string) => Promise<void>;
  /** Get and decrypt an API key for a provider */
  getApiKey: (provider: SecureAIProvider) => Promise<string | null>;
  /** Remove an API key for a provider */
  removeApiKey: (provider: SecureAIProvider) => void;
  /** Validate an API key by testing the provider's endpoint */
  validateKey: (provider: SecureAIProvider) => Promise<boolean>;
  /** Check if a provider has a key configured */
  hasKey: (provider: SecureAIProvider) => boolean;
  /** Set whether to use server keys */
  setUseServerKeys: (use: boolean) => void;
  /** Clear all stored keys */
  clearAllKeys: () => void;
  /** Get key status for a provider */
  getKeyStatus: (provider: SecureAIProvider) => KeyStatus;
  /** Check if encryption is supported */
  isEncryptionSupported: () => boolean;
}

// ============================================
// Encryption Utilities (AES-GCM)
// ============================================

const ALGORITHM = 'AES-GCM';
const KEY_LENGTH = 256;
const IV_LENGTH = 12;

// Derive a consistent encryption key from a seed (browser fingerprint + app ID)
async function getEncryptionKey(): Promise<CryptoKey> {
  // Use a combination of origin and app identifier as the key seed
  const seed = `stickernest-secure-keys-${window.location.origin}`;
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(seed),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  // Use a fixed salt (this is acceptable since the seed is already unique per origin)
  const salt = encoder.encode('stickernest-api-key-salt-v1');

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: ALGORITHM, length: KEY_LENGTH },
    false,
    ['encrypt', 'decrypt']
  );
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function encryptString(plaintext: string): Promise<EncryptedKeyData> {
  const key = await getEncryptionKey();
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const encoder = new TextEncoder();
  const encoded = encoder.encode(plaintext);

  const encrypted = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv },
    key,
    encoded
  );

  return {
    encrypted: arrayBufferToBase64(encrypted),
    iv: arrayBufferToBase64(iv.buffer),
    timestamp: Date.now(),
  };
}

async function decryptString(data: EncryptedKeyData): Promise<string> {
  const key = await getEncryptionKey();
  const iv = new Uint8Array(base64ToArrayBuffer(data.iv));
  const encrypted = base64ToArrayBuffer(data.encrypted);

  const decrypted = await crypto.subtle.decrypt(
    { name: ALGORITHM, iv },
    key,
    encrypted
  );

  return new TextDecoder().decode(decrypted);
}

function isWebCryptoSupported(): boolean {
  return (
    typeof crypto !== 'undefined' &&
    typeof crypto.subtle !== 'undefined' &&
    typeof crypto.subtle.encrypt === 'function'
  );
}

// ============================================
// API Validation Endpoints
// ============================================

const VALIDATION_ENDPOINTS: Record<SecureAIProvider, { url: string; headerFormat: (key: string) => Record<string, string> }> = {
  openai: {
    url: 'https://api.openai.com/v1/models',
    headerFormat: (key) => ({ 'Authorization': `Bearer ${key}` }),
  },
  replicate: {
    url: 'https://api.replicate.com/v1/account',
    headerFormat: (key) => ({ 'Authorization': `Bearer ${key}` }),
  },
  anthropic: {
    url: 'https://api.anthropic.com/v1/models',
    headerFormat: (key) => ({
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
    }),
  },
};

// ============================================
// Store Creation
// ============================================

const INITIAL_STATE: SecureApiKeyState = {
  encryptedKeys: {
    openai: null,
    replicate: null,
    anthropic: null,
  },
  keyStatus: {
    openai: 'missing',
    replicate: 'missing',
    anthropic: 'missing',
  },
  useServerKeys: false,
  lastValidated: {
    openai: null,
    replicate: null,
    anthropic: null,
  },
};

export const useSecureApiKeyStore = create<SecureApiKeyState & SecureApiKeyActions>()(
  persist(
    (set, get) => ({
      ...INITIAL_STATE,

      setApiKey: async (provider, plainKey) => {
        if (!isWebCryptoSupported()) {
          console.error('[SecureApiKeyStore] WebCrypto not supported');
          return;
        }

        if (!plainKey || plainKey.trim() === '') {
          // Remove key if empty
          get().removeApiKey(provider);
          return;
        }

        try {
          const encrypted = await encryptString(plainKey.trim());
          set((state) => ({
            encryptedKeys: {
              ...state.encryptedKeys,
              [provider]: encrypted,
            },
            keyStatus: {
              ...state.keyStatus,
              [provider]: 'valid', // Assume valid until validation fails
            },
          }));
        } catch (error) {
          console.error(`[SecureApiKeyStore] Failed to encrypt key for ${provider}:`, error);
          set((state) => ({
            keyStatus: {
              ...state.keyStatus,
              [provider]: 'invalid',
            },
          }));
        }
      },

      getApiKey: async (provider) => {
        const { encryptedKeys, useServerKeys } = get();
        const encryptedData = encryptedKeys[provider];

        if (!encryptedData) {
          // Fall back to server keys if enabled
          if (useServerKeys) {
            return null; // Let the caller handle server key retrieval
          }
          return null;
        }

        if (!isWebCryptoSupported()) {
          console.error('[SecureApiKeyStore] WebCrypto not supported');
          return null;
        }

        try {
          return await decryptString(encryptedData);
        } catch (error) {
          console.error(`[SecureApiKeyStore] Failed to decrypt key for ${provider}:`, error);
          return null;
        }
      },

      removeApiKey: (provider) => {
        set((state) => ({
          encryptedKeys: {
            ...state.encryptedKeys,
            [provider]: null,
          },
          keyStatus: {
            ...state.keyStatus,
            [provider]: 'missing',
          },
          lastValidated: {
            ...state.lastValidated,
            [provider]: null,
          },
        }));
      },

      validateKey: async (provider) => {
        const { encryptedKeys } = get();

        if (!encryptedKeys[provider]) {
          set((state) => ({
            keyStatus: { ...state.keyStatus, [provider]: 'missing' },
          }));
          return false;
        }

        set((state) => ({
          keyStatus: { ...state.keyStatus, [provider]: 'validating' },
        }));

        try {
          const apiKey = await get().getApiKey(provider);
          if (!apiKey) {
            set((state) => ({
              keyStatus: { ...state.keyStatus, [provider]: 'invalid' },
            }));
            return false;
          }

          const endpoint = VALIDATION_ENDPOINTS[provider];
          const response = await fetch(endpoint.url, {
            method: 'GET',
            headers: endpoint.headerFormat(apiKey),
          });

          const isValid = response.ok || response.status === 200;

          set((state) => ({
            keyStatus: {
              ...state.keyStatus,
              [provider]: isValid ? 'valid' : 'invalid',
            },
            lastValidated: {
              ...state.lastValidated,
              [provider]: Date.now(),
            },
          }));

          return isValid;
        } catch (error) {
          console.error(`[SecureApiKeyStore] Validation failed for ${provider}:`, error);
          set((state) => ({
            keyStatus: { ...state.keyStatus, [provider]: 'invalid' },
          }));
          return false;
        }
      },

      hasKey: (provider) => {
        return get().encryptedKeys[provider] !== null;
      },

      setUseServerKeys: (use) => {
        set({ useServerKeys: use });
      },

      clearAllKeys: () => {
        set({
          encryptedKeys: {
            openai: null,
            replicate: null,
            anthropic: null,
          },
          keyStatus: {
            openai: 'missing',
            replicate: 'missing',
            anthropic: 'missing',
          },
          lastValidated: {
            openai: null,
            replicate: null,
            anthropic: null,
          },
        });
      },

      getKeyStatus: (provider) => {
        return get().keyStatus[provider];
      },

      isEncryptionSupported: () => {
        return isWebCryptoSupported();
      },
    }),
    {
      name: 'stickernest-secure-api-keys',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        encryptedKeys: state.encryptedKeys,
        keyStatus: state.keyStatus,
        useServerKeys: state.useServerKeys,
        lastValidated: state.lastValidated,
      }),
    }
  )
);

// ============================================
// Selector Hooks
// ============================================

/** Get key status for a provider */
export const useKeyStatus = (provider: SecureAIProvider) =>
  useSecureApiKeyStore((state) => state.keyStatus[provider]);

/** Check if any key is configured */
export const useHasAnyKey = () =>
  useSecureApiKeyStore((state) =>
    Object.values(state.encryptedKeys).some((key) => key !== null)
  );

/** Get all key statuses */
export const useAllKeyStatuses = () =>
  useSecureApiKeyStore((state) => state.keyStatus);

/** Check if using server keys */
export const useUseServerKeys = () =>
  useSecureApiKeyStore((state) => state.useServerKeys);

export default useSecureApiKeyStore;
