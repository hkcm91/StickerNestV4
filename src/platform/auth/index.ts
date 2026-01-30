/**
 * StickerNest v5 - Platform Auth Module
 *
 * Exports authentication services and utilities.
 *
 * @module platform/auth
 * @version 5.0.0
 */

export { AuthService, getAuthService, resetAuthService } from './AuthService';

// Re-export types for convenience
export type {
  IAuthService,
  AuthState,
  AuthSession,
  AuthProvider,
  PlatformUser,
  UserRole,
} from '../types';
