import { defineConfig } from '@playwright/test'

// Testes locais de integração real: exigem WebGL e rede para o OpenFreeMap.
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    browserName: 'chromium',
    baseURL: 'http://127.0.0.1:5182',
    viewport: { width: 1280, height: 800 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 5182 --strictPort',
    url: 'http://127.0.0.1:5182',
    timeout: 30_000,
    reuseExistingServer: false,
  },
})
