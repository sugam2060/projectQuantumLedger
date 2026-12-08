import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Unit tests for main-process logic. They run in plain Node: code under test
// must not import `electron` (services take narrow store interfaces instead).
export default defineConfig({
  resolve: {
    alias: {
      '@shared': path.resolve(import.meta.dirname, 'src/types/shared'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
