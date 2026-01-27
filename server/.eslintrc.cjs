/**
 * Server-side ESLint configuration
 *
 * CORE BOUNDARY RULES:
 * The server/core directory is protected. It cannot import from:
 * - server/services
 * - server/routes
 * - server/controllers
 * - server/middleware
 *
 * This ensures core remains stable and import-only.
 *
 * TO ENABLE STRICT ENFORCEMENT:
 * 1. Run: npm install -D eslint-plugin-import eslint-import-resolver-typescript
 * 2. Uncomment the 'import' plugin below
 * 3. Uncomment the 'import/no-restricted-paths' rule
 * 4. Uncomment the settings block
 */

module.exports = {
  root: true,
  env: { node: true, es2020: true },
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
  ],
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 2020,
    sourceType: 'module',
  },
  plugins: [
    '@typescript-eslint',
    // Uncomment after installing eslint-plugin-import:
    // 'import',
  ],
  ignorePatterns: ['dist', 'node_modules'],
  rules: {
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],

    // ==========================================================================
    // CORE BOUNDARY PROTECTION
    // ==========================================================================
    // These rules ensure server/core remains isolated and import-only.
    // Core can ONLY import from: prisma client, external libs, other core modules.
    // Core can NEVER import from: services, routes, controllers, middleware.
    //
    // Uncomment after installing eslint-plugin-import:
    // ==========================================================================
    //
    // 'import/no-restricted-paths': ['error', {
    //   zones: [
    //     {
    //       target: './core/**/*',
    //       from: './services/**/*',
    //       message: 'Core cannot import from services. Core is import-only.',
    //     },
    //     {
    //       target: './core/**/*',
    //       from: './routes/**/*',
    //       message: 'Core cannot import from routes. Core is import-only.',
    //     },
    //     {
    //       target: './core/**/*',
    //       from: './controllers/**/*',
    //       message: 'Core cannot import from controllers. Core is import-only.',
    //     },
    //     {
    //       target: './core/**/*',
    //       from: './middleware/**/*',
    //       message: 'Core cannot import from middleware. Core is import-only.',
    //     },
    //   ],
    // }],
  },
  // Uncomment after installing eslint-import-resolver-typescript:
  // settings: {
  //   'import/resolver': {
  //     typescript: {
  //       project: './tsconfig.json',
  //     },
  //   },
  // },
};
