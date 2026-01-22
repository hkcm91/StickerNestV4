/**
 * Database module index
 * Re-exports from client.ts for convenience
 */
export {
  db,
  getPrismaClient,
  connectDatabase,
  disconnectDatabase,
  checkDatabaseHealth,
  withTransaction,
} from './client.js';
export type { PrismaClient, Transaction } from './client.js';
