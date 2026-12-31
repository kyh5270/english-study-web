import { expect, test as base } from '@playwright/test'

/** 모든 테스트에서 외부 요청과 화면 오류를 함께 감시한다. */
export const test = base.extend<{ watch: null }>({
  watch: [async ({ page }, use) => {
    const outside: string[] = []
    const errors: string[] = []
    page.on('request', (r) => { if (!/^(blob:|data:|http:\/\/localhost:4173\/)/.test(r.url())) outside.push(r.url()) })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('ERR_INTERNET_DISCONNECTED')) errors.push(m.text()) })
    await use(null)
    expect(outside).toEqual([])
    expect(errors).toEqual([])
  }, { auto: true }],
})
export { expect }
