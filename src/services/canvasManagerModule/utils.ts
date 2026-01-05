/**
 * Canvas Manager Utilities
 */

// ==================
// ID Generation
// ==================

/** Generate a random slug */
export function generateSlug(length = 8): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

/** Generate a canvas ID */
export function generateCanvasId(): string {
  return `canvas-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 7)}`;
}

// ==================
// Password Utilities
// ==================

/** Simple hash function for passwords (client-side, real hashing done server-side) */
export async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Verify password (client-side check) */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const inputHash = await hashPassword(password);
  return inputHash === hash;
}
