import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173',
    // Uses the Chrome already installed on this PC, so no browser download is needed.
    channel: 'chrome',
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  },
  webServer: [
    {
      // --bypass-lock: Vite otherwise refuses a second preview server for the same project.
      command: 'npm run build && npm run preview -- --port 4173 --strictPort --bypass-lock',
      url: 'http://localhost:4173',
      reuseExistingServer: false,
      timeout: 180_000,
      // Browser tests use the preview sign-in, whatever is in .env.local.
      env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '', VITE_VAPID_PUBLIC_KEY: '' },
    },
    {
      // A second build pointed at a made-up Supabase project, for e2e/supabase.spec.ts.
      command:
        'npx vite build --outDir dist-supabase && npx vite preview --outDir dist-supabase --port 4175 --strictPort --bypass-lock',
      url: 'http://localhost:4175',
      reuseExistingServer: false,
      timeout: 180_000,
      env: {
        VITE_SUPABASE_URL: 'https://project.test',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
        // Phone notifications need a real push service; tests/push*.ts cover them.
        VITE_VAPID_PUBLIC_KEY: '',
      },
    },
  ],
})
