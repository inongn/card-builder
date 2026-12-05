import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      'virtual:aspida/db': fileURLToPath(new URL('./tests/stubs/aspida-db.ts', import.meta.url)),
      'virtual:aspida/locales': fileURLToPath(new URL('./tests/stubs/aspida-locales.ts', import.meta.url)),
    },
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
});
