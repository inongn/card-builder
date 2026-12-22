import { defineConfig } from 'vitest/config';

/** Needs the Firestore emulator (Java 25): run with `npm run rules:check`. */
export default defineConfig({
  test: {
    include: ['tests/rules/**/*.test.ts'],
  },
});
