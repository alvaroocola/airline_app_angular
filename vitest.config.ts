import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src/app') } },
  test: { environment: 'jsdom', include: ['src/**/*.test.ts'] },
});
