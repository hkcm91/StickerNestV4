import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'src/**/*.spec.ts', 'api/**/*.test.ts'],
    exclude: ['node_modules', 'dist', 'tests/**'],
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    // Use happy-dom for hook tests that need DOM
    environmentMatchGlobs: [
      ['src/hooks/**/*.test.ts', 'happy-dom'],
      ['src/hooks/__tests__/**/*.test.ts', 'happy-dom'],
      ['src/widgets/**/*.test.tsx', 'happy-dom'],
      ['src/**/*.test.tsx', 'happy-dom'],
      ['src/widget-lab/__tests__/*.test.ts', 'happy-dom'],
      ['src/__tests__/integration/**/*.test.ts', 'happy-dom'],
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts', 'api/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/**/*.spec.ts', 'api/**/*.test.ts', 'src/types/**']
    }
  }
});
