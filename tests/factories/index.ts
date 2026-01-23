/**
 * StickerNest v2 - Test Data Factory
 * Typed test data generators with Faker integration
 *
 * Usage:
 *   import { Factory, seed, presets } from '../factories';
 *
 *   // Generate single entity
 *   const user = Factory.user();
 *
 *   // Generate with overrides
 *   const admin = Factory.user({ role: 'admin' });
 *
 *   // Generate multiple
 *   const users = Factory.users(5);
 *
 *   // Use presets
 *   const scenario = presets.emptyCanvas();
 *
 *   // Seed state
 *   await seed.canvas({ widgets: 10 });
 */

export { Factory } from './Factory';
export { presets } from './presets';
export { seed } from './seed';
export { faker } from './faker';
export type * from './types';
