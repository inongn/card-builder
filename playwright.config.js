import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: './tests/visual',
  testMatch: '**/*.spec.js',
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{arg}{ext}',
  outputDir: './tests/visual/.results',
  fullyParallel: true,
  workers: 4,
  retries: 0,
  reporter: [['list']],
  timeout: 90_000,
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.001, threshold: 0.1, animations: 'disabled', caret: 'hide' },
  },
  use: {
    baseURL: `http://localhost:${PORT}/card-builder/`,
    locale: 'en-US',
    timezoneId: 'UTC',
    serviceWorkers: 'block',
    trace: 'off',
  },
  webServer: {
    // VISUAL_SERVER=dev runs the same suite against `vite` (dev server) instead of build + preview.
    command: process.env.VISUAL_SERVER === 'dev'
      ? `npx vite --port ${PORT} --strictPort`
      : `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/card-builder/`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
  projects: [
    {
      name: 'desktop-light-en',
      testMatch: ['**/desktop.spec.js', '**/print.spec.js'],
      use: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light', locale: 'en-US' },
    },
    {
      name: 'desktop-dark-es',
      testMatch: ['**/desktop-dark-es.spec.js'],
      use: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: 'dark', locale: 'es-ES' },
    },
    {
      name: 'routing',
      testMatch: ['**/routing.spec.js'],
      use: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light', locale: 'en-US' },
    },
    {
      name: 'offline',
      testMatch: ['**/offline.spec.js'],
      use: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light', locale: 'en-US' },
    },
    {
      name: 'phone-light-en',
      testMatch: ['**/phone.spec.js'],
      use: { ...devices['Pixel 7'], colorScheme: 'light', locale: 'en-US', timezoneId: 'UTC', serviceWorkers: 'block' },
    },
  ],
});
