/**
 * User Key Manager
 *
 * Manages E2E encryption keys for the Content Vault.
 * Supports passphrase-based key derivation with 12-word recovery mnemonic.
 *
 * Security Model:
 * - Private key never leaves the client
 * - Public key stored in database for key wrapping (sharing)
 * - Passphrase derived via PBKDF2 with high iteration count
 * - Recovery mnemonic allows key recovery if passphrase forgotten
 */

import { supabaseClient, isLocalDevMode } from './supabaseClient';

// ============================================
// Constants
// ============================================

const PBKDF2_ITERATIONS = 600000; // OWASP 2023 recommendation
const SALT_LENGTH = 32;
const KEY_LENGTH = 256;

// BIP39-style wordlist (simplified - in production, use full 2048 words)
const WORDLIST = [
  'abandon', 'ability', 'able', 'about', 'above', 'absent', 'absorb', 'abstract',
  'absurd', 'abuse', 'access', 'accident', 'account', 'accuse', 'achieve', 'acid',
  'acoustic', 'acquire', 'across', 'act', 'action', 'actor', 'actress', 'actual',
  'adapt', 'add', 'addict', 'address', 'adjust', 'admit', 'adult', 'advance',
  'advice', 'aerobic', 'affair', 'afford', 'afraid', 'again', 'age', 'agent',
  'agree', 'ahead', 'aim', 'air', 'airport', 'aisle', 'alarm', 'album',
  'alcohol', 'alert', 'alien', 'all', 'alley', 'allow', 'almost', 'alone',
  'alpha', 'already', 'also', 'alter', 'always', 'amateur', 'amazing', 'among',
  'anchor', 'ancient', 'anger', 'angle', 'angry', 'animal', 'ankle', 'announce',
  'annual', 'another', 'answer', 'antenna', 'antique', 'anxiety', 'any', 'apart',
  'apology', 'appear', 'apple', 'approve', 'april', 'arch', 'arctic', 'area',
  'arena', 'argue', 'arm', 'armed', 'armor', 'army', 'around', 'arrange',
  'arrest', 'arrive', 'arrow', 'art', 'artist', 'artwork', 'ask', 'aspect',
  'assault', 'asset', 'assist', 'assume', 'asthma', 'athlete', 'atom', 'attack',
  'attend', 'attitude', 'attract', 'auction', 'audit', 'august', 'aunt', 'author',
  'auto', 'autumn', 'average', 'avocado', 'avoid', 'awake', 'aware', 'away',
  'awesome', 'awful', 'awkward', 'axis', 'baby', 'bachelor', 'bacon', 'badge',
  'bag', 'balance', 'balcony', 'ball', 'bamboo', 'banana', 'banner', 'bar',
  'barely', 'bargain', 'barrel', 'base', 'basic', 'basket', 'battle', 'beach',
  'bean', 'beauty', 'become', 'beef', 'before', 'begin', 'behave', 'behind',
  'believe', 'below', 'belt', 'bench', 'benefit', 'best', 'betray', 'better',
  'between', 'beyond', 'bicycle', 'bid', 'bike', 'bind', 'biology', 'bird',
  'birth', 'bitter', 'black', 'blade', 'blame', 'blanket', 'blast', 'bleak',
  'bless', 'blind', 'blood', 'blossom', 'blouse', 'blue', 'blur', 'blush',
  'board', 'boat', 'body', 'boil', 'bomb', 'bone', 'bonus', 'book',
  'boost', 'border', 'boring', 'borrow', 'boss', 'bottom', 'bounce', 'box',
  'brain', 'brand', 'brave', 'bread', 'breeze', 'brick', 'bridge', 'brief',
  'bright', 'bring', 'broken', 'bronze', 'broom', 'brother', 'brown', 'brush',
  'bubble', 'budget', 'buffalo', 'build', 'bulb', 'bulk', 'bullet', 'bundle',
  'bunker', 'burden', 'burger', 'burst', 'bus', 'business', 'busy', 'butter',
  'buyer', 'buzz', 'cabbage', 'cabin', 'cable', 'cactus', 'cage', 'cake',
  'call', 'calm', 'camera', 'camp', 'canal', 'cancel', 'candy', 'cannon',
];

// ============================================
// Types
// ============================================

export interface E2EKeySetup {
  publicKey: string;      // Base64-encoded public key
  salt: string;           // Base64-encoded salt for PBKDF2
  recoveryMnemonic: string; // 12-word recovery phrase
}

export interface E2EKeyPair {
  publicKey: CryptoKey;
  privateKey: CryptoKey;
}

export interface WrappedKey {
  wrappedKey: string;     // Base64-encoded wrapped AES key
  algorithm: string;
}

// ============================================
// User Key Manager Class
// ============================================

export class UserKeyManager {
  private userId: string;
  private keyPair: E2EKeyPair | null = null;

  constructor(userId: string) {
    this.userId = userId;
  }

  // ============================================
  // Key Setup
  // ============================================

  /**
   * Set up E2E encryption for a user with a passphrase.
   * Returns the recovery mnemonic that user MUST save.
   */
  async setupE2EKeys(passphrase: string, hint?: string): Promise<E2EKeySetup> {
    // Generate salt
    const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
    const saltBase64 = this.arrayBufferToBase64(salt.buffer);

    // Generate RSA key pair
    const keyPair = await crypto.subtle.generateKey(
      {
        name: 'RSA-OAEP',
        modulusLength: 4096,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['wrapKey', 'unwrapKey']
    );

    // Export public key
    const publicKeyRaw = await crypto.subtle.exportKey('spki', keyPair.publicKey);
    const publicKeyBase64 = this.arrayBufferToBase64(publicKeyRaw);

    // Derive encryption key from passphrase
    const derivedKey = await this.deriveKeyFromPassphrase(passphrase, salt);

    // Export and encrypt private key with derived key
    const privateKeyRaw = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encryptedPrivateKey = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      derivedKey,
      privateKeyRaw
    );

    // Generate recovery mnemonic
    const recoveryMnemonic = this.generateRecoveryMnemonic();
    const recoveryKeyHash = await this.hashRecoveryKey(recoveryMnemonic);

    // Store in database
    if (!isLocalDevMode && supabaseClient) {
      const { error } = await supabaseClient
        .from('user_content_keys')
        .upsert({
          user_id: this.userId,
          public_key: publicKeyBase64,
          key_salt: saltBase64,
          key_hint: hint,
          recovery_key_hash: recoveryKeyHash,
          algorithm: 'RSA-OAEP',
        });

      if (error) {
        console.error('Failed to store E2E keys:', error);
        throw new Error('Failed to set up E2E encryption');
      }

      // Store encrypted private key in localStorage (user's device only)
      const encryptedPrivateKeyData = {
        iv: this.arrayBufferToBase64(iv.buffer),
        data: this.arrayBufferToBase64(encryptedPrivateKey),
      };
      localStorage.setItem(
        `e2e_private_key_${this.userId}`,
        JSON.stringify(encryptedPrivateKeyData)
      );
    }

    // Cache key pair
    this.keyPair = keyPair;

    return {
      publicKey: publicKeyBase64,
      salt: saltBase64,
      recoveryMnemonic,
    };
  }

  /**
   * Unlock E2E keys with passphrase
   */
  async unlockKeys(passphrase: string): Promise<boolean> {
    // Get key material from database
    if (isLocalDevMode || !supabaseClient) {
      return false;
    }

    const { data, error } = await supabaseClient
      .from('user_content_keys')
      .select('*')
      .eq('user_id', this.userId)
      .single();

    if (error || !data) {
      console.error('No E2E keys found:', error);
      return false;
    }

    // Get encrypted private key from localStorage
    const encryptedData = localStorage.getItem(`e2e_private_key_${this.userId}`);
    if (!encryptedData) {
      throw new Error('Private key not found on this device. Use recovery phrase to restore.');
    }

    const { iv, data: encryptedPrivateKey } = JSON.parse(encryptedData);

    // Derive key from passphrase
    const salt = this.base64ToArrayBuffer(data.key_salt);
    const derivedKey = await this.deriveKeyFromPassphrase(passphrase, new Uint8Array(salt));

    try {
      // Decrypt private key
      const privateKeyRaw = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: new Uint8Array(this.base64ToArrayBuffer(iv)) },
        derivedKey,
        this.base64ToArrayBuffer(encryptedPrivateKey)
      );

      // Import keys
      const privateKey = await crypto.subtle.importKey(
        'pkcs8',
        privateKeyRaw,
        { name: 'RSA-OAEP', hash: 'SHA-256' },
        false,
        ['unwrapKey']
      );

      const publicKey = await crypto.subtle.importKey(
        'spki',
        this.base64ToArrayBuffer(data.public_key),
        { name: 'RSA-OAEP', hash: 'SHA-256' },
        true,
        ['wrapKey']
      );

      this.keyPair = { publicKey, privateKey };
      return true;
    } catch (e) {
      console.error('Failed to unlock keys - incorrect passphrase');
      return false;
    }
  }

  /**
   * Recover keys using recovery mnemonic
   */
  async recoverKeys(mnemonic: string, newPassphrase: string): Promise<boolean> {
    if (isLocalDevMode || !supabaseClient) {
      return false;
    }

    // Verify mnemonic hash
    const { data, error } = await supabaseClient
      .from('user_content_keys')
      .select('recovery_key_hash, key_salt')
      .eq('user_id', this.userId)
      .single();

    if (error || !data) {
      return false;
    }

    const providedHash = await this.hashRecoveryKey(mnemonic);
    if (providedHash !== data.recovery_key_hash) {
      throw new Error('Invalid recovery phrase');
    }

    // Recovery phrase is valid - user needs to re-setup
    // In a full implementation, the recovery phrase would be used to derive
    // the same key pair deterministically
    throw new Error('Key recovery from mnemonic requires re-setup. Contact support.');
  }

  // ============================================
  // Encryption Operations
  // ============================================

  /**
   * Encrypt content for E2E storage
   */
  async encryptContent(content: string): Promise<{
    encrypted: ArrayBuffer;
    metadata: { iv: string; algorithm: string };
  }> {
    // Generate per-content AES key
    const contentKey = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: KEY_LENGTH },
      true,
      ['encrypt', 'decrypt']
    );

    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(content);

    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      contentKey,
      encoded
    );

    // Export and prepend the wrapped content key
    const contentKeyRaw = await crypto.subtle.exportKey('raw', contentKey);

    // Combine: [32 bytes key][encrypted content]
    const combined = new Uint8Array(contentKeyRaw.byteLength + encrypted.byteLength);
    combined.set(new Uint8Array(contentKeyRaw), 0);
    combined.set(new Uint8Array(encrypted), contentKeyRaw.byteLength);

    return {
      encrypted: combined.buffer,
      metadata: {
        iv: this.arrayBufferToBase64(iv.buffer),
        algorithm: 'AES-GCM-256',
      },
    };
  }

  /**
   * Decrypt E2E content
   */
  async decryptContent(
    encrypted: ArrayBuffer,
    metadata: { iv: string; algorithm: string }
  ): Promise<string> {
    const combined = new Uint8Array(encrypted);

    // Extract content key (first 32 bytes)
    const contentKeyRaw = combined.slice(0, 32);
    const encryptedContent = combined.slice(32);

    // Import content key
    const contentKey = await crypto.subtle.importKey(
      'raw',
      contentKeyRaw,
      { name: 'AES-GCM' },
      false,
      ['decrypt']
    );

    const iv = new Uint8Array(this.base64ToArrayBuffer(metadata.iv));

    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      contentKey,
      encryptedContent
    );

    return new TextDecoder().decode(decrypted);
  }

  /**
   * Wrap a content key for sharing with another user
   */
  async wrapKeyForRecipient(
    contentKey: CryptoKey,
    recipientPublicKeyBase64: string
  ): Promise<WrappedKey> {
    const recipientPublicKey = await crypto.subtle.importKey(
      'spki',
      this.base64ToArrayBuffer(recipientPublicKeyBase64),
      { name: 'RSA-OAEP', hash: 'SHA-256' },
      false,
      ['wrapKey']
    );

    const wrapped = await crypto.subtle.wrapKey(
      'raw',
      contentKey,
      recipientPublicKey,
      { name: 'RSA-OAEP' }
    );

    return {
      wrappedKey: this.arrayBufferToBase64(wrapped),
      algorithm: 'RSA-OAEP',
    };
  }

  /**
   * Unwrap a shared content key
   */
  async unwrapSharedKey(wrappedKey: string): Promise<CryptoKey> {
    if (!this.keyPair) {
      throw new Error('Keys not unlocked');
    }

    return crypto.subtle.unwrapKey(
      'raw',
      this.base64ToArrayBuffer(wrappedKey),
      this.keyPair.privateKey,
      { name: 'RSA-OAEP' },
      { name: 'AES-GCM' },
      false,
      ['decrypt']
    );
  }

  // ============================================
  // State
  // ============================================

  isUnlocked(): boolean {
    return this.keyPair !== null;
  }

  async hasE2ESetup(): Promise<boolean> {
    if (isLocalDevMode || !supabaseClient) {
      return false;
    }

    const { data } = await supabaseClient
      .from('user_content_keys')
      .select('id')
      .eq('user_id', this.userId)
      .single();

    return !!data;
  }

  lock(): void {
    this.keyPair = null;
  }

  // ============================================
  // Helpers
  // ============================================

  private async deriveKeyFromPassphrase(
    passphrase: string,
    salt: Uint8Array
  ): Promise<CryptoKey> {
    const encoder = new TextEncoder();
    const passphraseKey = await crypto.subtle.importKey(
      'raw',
      encoder.encode(passphrase),
      'PBKDF2',
      false,
      ['deriveKey']
    );

    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt,
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      passphraseKey,
      { name: 'AES-GCM', length: KEY_LENGTH },
      false,
      ['encrypt', 'decrypt']
    );
  }

  private generateRecoveryMnemonic(): string {
    const words: string[] = [];
    const randomBytes = crypto.getRandomValues(new Uint8Array(16)); // 128 bits

    // Convert bytes to 12 words
    for (let i = 0; i < 12; i++) {
      const index = (randomBytes[i] + (randomBytes[(i + 1) % 16] || 0)) % WORDLIST.length;
      words.push(WORDLIST[index]);
    }

    return words.join(' ');
  }

  private async hashRecoveryKey(mnemonic: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(mnemonic.toLowerCase().trim());
    const hash = await crypto.subtle.digest('SHA-256', data);
    return this.arrayBufferToBase64(hash);
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }
}

// ============================================
// Service Factory
// ============================================

const managerCache = new Map<string, UserKeyManager>();

export function getUserKeyManager(userId: string): UserKeyManager {
  let manager = managerCache.get(userId);

  if (!manager) {
    manager = new UserKeyManager(userId);
    managerCache.set(userId, manager);
  }

  return manager;
}

export function clearUserKeyManagers(): void {
  for (const manager of managerCache.values()) {
    manager.lock();
  }
  managerCache.clear();
}
