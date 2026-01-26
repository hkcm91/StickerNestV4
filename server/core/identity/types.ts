/**
 * Identity Types
 *
 * These define WHO a user is and what role they have.
 * Extracted from auth.middleware.ts for core contract definition.
 */

/**
 * User roles in the system
 */
export type UserRole = 'user' | 'creator' | 'admin';

/**
 * Authenticated user context attached to requests
 * This is what the auth middleware produces.
 */
export interface AuthUser {
  /** Primary user identifier */
  userId: string;

  /** Username for display */
  username: string;

  /** Alias for userId - used by some controllers */
  id: string;
}

/**
 * Extended auth context with role information
 * Used when role-based access control is needed.
 */
export interface AuthContext extends AuthUser {
  /** User's role */
  role: UserRole;

  /** If user is a creator, their creator account ID */
  creatorAccountId?: string;

  /** Session ID for the current session */
  sessionId?: string;
}

/**
 * JWT access token payload structure
 */
export interface AccessTokenPayload {
  userId: string;
  username: string;
  type: 'access';
  iat: number;
  exp: number;
}

/**
 * JWT refresh token payload structure
 */
export interface RefreshTokenPayload {
  userId: string;
  sessionId: string;
  type: 'refresh';
  iat: number;
  exp: number;
}

/**
 * Result of verifying a session/token
 */
export interface VerifySessionResult {
  /** Is the session valid? */
  valid: boolean;

  /** User context if valid */
  user?: AuthUser;

  /** Error reason if invalid */
  error?: 'expired' | 'invalid' | 'revoked' | 'not_found';
}

/**
 * Ownership check result
 */
export interface OwnershipCheckResult {
  /** Does the user own this resource? */
  isOwner: boolean;

  /** The actual owner's user ID */
  ownerId?: string;

  /** Resource not found */
  notFound?: boolean;
}
