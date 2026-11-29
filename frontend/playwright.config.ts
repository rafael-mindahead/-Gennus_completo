import { defineConfig, devices } from '@playwright/test'

const liveBaseURL = process.env.GENNUS_E2E_BASE_URL

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  use: {
    baseURL: liveBaseURL ?? 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Com URL real usamos o Nginx/Laravel já inicializado, sem subir preview estático.
  webServer: liveBaseURL ? undefined : {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
  },
})
