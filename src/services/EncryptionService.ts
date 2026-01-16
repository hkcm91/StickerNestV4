/**
 * Encryption Service
 *
 * Provides AES-GCM encryption for AI memory content.
 * Keys are derived per-user and stored securely in Supabase.
 */

import { supabaseClient, isLocalDevMode } from './supabaseClient';
import type { EncryptionKeyRow } from '../types/ai-memory';

// ============================================
// Constants
// ============================================

const ALGORITHM = 'AES-GCM';
const KEY_LENGTH = 256;
const IV_LENGTH = 12;
const SALT_LENGTH = 16;
const ITERATIONS = 100000;

// ============================================
// Helper Functions
// ============================================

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

function generateSalt(): string {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  return arrayBufferToBase64(salt.buffer);
}

function generateIV(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(IV_LENGTH));
}

// ============================================
// Encryption Service Class
// ============================================

export class EncryptionService {
  private userId: string;
  private cryptoKey: CryptoKey | null = null;
  private keyPromise: Promise<CryptoKey> | null = null;

  constructor(userId: string) {
    this.userId = userId;
  }

  // ============================================
  // Key Management
  // ============================================

  /**
   * Get or create the user's encryption key
   */
  async getKey(): Promise<CryptoKey> {
    // Return cached key if available
    if (this.cryptoKey) {
      return this.cryptoKey;
    }

    // Return pending key promise if already loading
    if (this.keyPromise) {
      return this.keyPromise;
    }

    // Load or create key
    this.keyPromise = this.loadOrCreateKey();
    this.cryptoKey = await this.keyPromise;
    this.keyPromise = null;

    return this.cryptoKey;
  }

  /**
   * Load existing key or create new one
   */
  private async loadOrCreateKey(): Promise<CryptoKey> {
    if (isLocalDevMode || !supabaseClient) {
      // In local dev mode, generate ephemeral key
      return this.generateKey();
    }

    // Try to load existing key
    const { data, error } = await supabaseClient
      .from('user_encryption_keys')
      .select('*')
      .eq('user_id', this.userId)
      .single();

    if (data && !error) {
      // Import existing key
      return this.importKey(data as EncryptionKeyRow);
    }

    // Generate and store new key
    return this.createAndStoreKey();
  }

  /**
   * Generate a new encryption key
   */
  private async generateKey(): Promise<CryptoKey> {
    return crypto.subtle.generateKey(
      { name: ALGORITHM, length: KEY_LENGTH },
      true,
      ['encrypt', 'decrypt']
    );
  }

  /**
   * Import key from database row
   */
  private async importKey(row: EncryptionKeyRow): Promise<CryptoKey> {
    const keyMaterial = base64ToArrayBuffer(row.key_material);

    return crypto.subtle.importKey(
      'raw',
      keyMaterial,
      { name: ALGORITHM },
      false,
      ['encrypt', 'decrypt']
    );
  }

  /**
   * Create new key and store in database
   */
  private async createAndStoreKey(): Promise<CryptoKey> {
    const key = await this.generateKey();
    const exported = await crypto.subtle.exportKey('raw', key);
    const salt = generateSalt();

    if (!isLocalDevMode && supabaseClient) {
      const { error } = await supabaseClient
        .from('user_encryption_keys')
        .insert({
          user_id: this.userId,
          key_material: arrayBufferToBase64(exported),
          salt,
          iterations: ITERATIONS,
        });

      if (error) {
        console.error('Failed to store encryption key:', error);
        throw new Error('Failed to initialize encryption');
      }
    }

    return key;
  }

  /**
   * Rotate the encryption key (re-encrypt all data)
   */
  async rotateKey(): Promise<void> {
    // This is a complex operation that should be done carefully
    // For now, just log a warning
    console.warn('Key rotation not yet implemented');
  }

  // ============================================
  // Encryption Operations
  // ============================================

  /**
   * Encrypt a string value
   */
  async encrypt(plaintext: string): Promise<string> {
    const key = await this.getKey();
    const iv = generateIV();
    const encoded = new TextEncoder().encode(plaintext);

    const encrypted = await crypto.subtle.encrypt(
      { name: ALGORITHM, iv },
      key,
      encoded
    );

    // Combine IV and encrypted data
    const combined = new Uint8Array(iv.length + encrypted.byteLength);
    combined.set(iv);
    combined.set(new Uint8Array(encrypted), iv.length);

    return arrayBufferToBase64(combined.buffer);
  }

  /**
   * Decrypt an encrypted string
   */
  async decrypt(ciphertext: string): Promise<string> {
    const key = await this.getKey();
    const combined = new Uint8Array(base64ToArrayBuffer(ciphertext));

    // Extract IV and data
    const iv = combined.slice(0, IV_LENGTH);
    const data = combined.slice(IV_LENGTH);

    const decrypted = await crypto.subtle.decrypt(
      { name: ALGORITHM, iv },
      key,
      data
    );

    return new TextDecoder().decode(decrypted);
  }

  /**
   * Encrypt an object
   */
  async encryptObject(obj: Record<string, unknown>): Promise<string> {
    const json = JSON.stringify(obj);
    return this.encrypt(json);
  }

  /**
   * Decrypt to an object
   */
  async decryptObject<T = Record<string, unknown>>(ciphertext: string): Promise<T> {
    const json = await this.decrypt(ciphertext);
    return JSON.parse(json) as T;
  }

  /**
   * Encrypt content and metadata together
   */
  async encryptMemory(
    content: string,
    metadata: Record<string, unknown>
  ): Promise<{ content: string; metadata: string }> {
    const [encryptedContent, encryptedMetadata] = await Promise.all([
      this.encrypt(content),
      this.encryptObject(metadata),
    ]);

    return {
      content: encryptedContent,
      metadata: encryptedMetadata,
    };
  }

  /**
   * Decrypt content and metadata
   */
  async decryptMemory(
    encryptedContent: string,
    encryptedMetadata: string
  ): Promise<{ content: string; metadata: Record<string, unknown> }> {
    const [content, metadata] = await Promise.all([
      this.decrypt(encryptedContent),
      this.decryptObject(encryptedMetadata),
    ]);

    return { content, metadata };
  }

  // ============================================
  // Utility Methods
  // ============================================

  /**
   * Check if encryption is available
   */
  static isSupported(): boolean {
    return (
      typeof crypto !== 'undefined' &&
      typeof crypto.subtle !== 'undefined' &&
      typeof crypto.subtle.encrypt === 'function'
    );
  }

  /**
   * Clear cached key (useful when user logs out)
   */
  clearKey(): void {
    this.cryptoKey = null;
    this.keyPromise = null;
  }
}

// ============================================
// Service Factory
// ============================================

const serviceCache = new Map<string, EncryptionService>();

export function getEncryptionService(userId: string): EncryptionService {
  let service = serviceCache.get(userId);

  if (!service) {
    service = new EncryptionService(userId);
    serviceCache.set(userId, service);
  }

  return service;
}

/**
 * Clear all cached services (call on logout)
 */
export function clearEncryptionServices(): void {
  for (const service of serviceCache.values()) {
    service.clearKey();
  }
  serviceCache.clear();
}
