import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  build: { target: 'es2022' },
  test: { include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'] },
});
