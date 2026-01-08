/**
 * StickerNest Contexts Barrel File
 * Re-export all context providers and hooks
 */

export {
  AuthProvider,
  useAuth,
  getCurrentUser,
  type UserProfile,
} from './AuthContext';
