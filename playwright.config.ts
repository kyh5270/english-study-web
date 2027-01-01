import { defineConfig } from '@playwright/test'

/** 배포 전 검사에서는 사파리(WebKit)와 파이어폭스 엔진으로도 본다. 두 엔진은 GitHub에서 설치한다. 사파리는 가짜 마이크가 없어 말하기 답변을 크로뮴과 파이어폭스에서만 본다. */
const ALL = process.env.ALL_BROWSERS === '1'
const MORE = /past|screens|layout|listen|sync|tap|plan|hear|sound/
const mic = { launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } }
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 45_000,
  forbidOnly: true,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4173/english-study-web/', locale: 'ko-KR', trace: 'off', video: process.env.EVIDENCE ? 'on' : 'off' },
  webServer: { command: 'npm run preview', url: 'http://localhost:4173/english-study-web/', reuseExistingServer: true },
  projects: [
    { name: 'pc', use: { viewport: { width: 1440, height: 900 }, ...mic } },
    { name: 'iphone', testMatch: /past|screens|graded|tap|sound/, use: { viewport: { width: 402, height: 660 }, isMobile: true, hasTouch: true, ...mic } },
    { name: 'ipad', testMatch: /past|screens|graded/, use: { viewport: { width: 834, height: 1110 }, isMobile: true, hasTouch: true, colorScheme: 'dark', ...mic } },
    ...(ALL ? [
      { name: 'iphone-safari', testMatch: MORE, use: { browserName: 'webkit' as const, viewport: { width: 402, height: 660 }, isMobile: true, hasTouch: true } },
      { name: 'mac-safari', testMatch: MORE, use: { browserName: 'webkit' as const, viewport: { width: 1440, height: 900 } } },
      { name: 'pc-firefox', testMatch: MORE, use: { browserName: 'firefox' as const, viewport: { width: 1440, height: 900 }, launchOptions: { firefoxUserPrefs: { 'media.navigator.permission.disabled': true, 'media.navigator.streams.fake': true } } } },
    ] : []),
  ],
})
