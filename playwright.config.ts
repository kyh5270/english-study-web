import { defineConfig } from '@playwright/test'

const mic = { launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } }
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 45_000,
  forbidOnly: true,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4173/english-study-web/', locale: 'ko-KR', trace: 'off', video: process.env.EVIDENCE ? 'on' : 'off', ...mic },
  webServer: { command: 'npm run preview', url: 'http://localhost:4173/english-study-web/', reuseExistingServer: true },
  projects: [
    { name: 'pc', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'iphone', testMatch: /screens/, use: { viewport: { width: 402, height: 740 }, isMobile: true, hasTouch: true } },
    { name: 'ipad', testMatch: /screens/, use: { viewport: { width: 834, height: 1110 }, isMobile: true, hasTouch: true, colorScheme: 'dark' } },
  ],
})
