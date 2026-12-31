import { readFileSync } from 'node:fs'
import { expect, test as base, type Page } from '@playwright/test'

/** 테스트는 비밀번호를 모른다. 비밀번호 계산만 바꿔 연다. 잠금 자체는 lock.spec.ts가 확인한다. */
export async function openLock(page: Page) {
  const source = readFileSync('src/data/lock.ts', 'utf8')
  const hash = /HASH = '([0-9a-f]{64})'/.exec(source)![1]!
  await page.goto('#/')
  await expect(page.getByRole('heading', { name: '비밀번호' })).toBeVisible()
  await page.evaluate((hex) => { crypto.subtle.deriveBits = () => Promise.resolve(Uint8Array.from(hex.match(/../g)!, (h) => parseInt(h, 16)).buffer) }, hash)
  await page.getByLabel('비밀번호 입력').fill('test')
  await page.getByRole('button', { name: '열기' }).click()
  await expect(page.getByRole('navigation', { name: /^(학습 영역|메뉴)$/ })).toBeVisible()
}

/** 일부러 끊은 음성 요청과, 다음 화면으로 넘어가며 파이어폭스가 스스로 멈춘 글꼴 받기 */
const STOPPED = /ERR_INTERNET_DISCONNECTED|downloadable font: download failed.*status=2152398850/

/** 화면이 바뀌는 순간에는 새 화면이 그려진 뒤에야 단축키를 받는다. 사람처럼 화면을 본 다음 누른다. */
export const painted = (page: Page) => page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)) }))

/** 음성 파일은 실제 시간으로 재생되므로 따로 켠 테스트에서만 쓴다. */
/** 모든 테스트에서 외부 요청과 화면 오류를 함께 감시한다. */
export const test = base.extend<{ voice: boolean; watch: null }>({
  voice: [false, { option: true }],
  watch: [async ({ page, voice }, use) => {
    if (!voice) await page.route(/\/voice(-gb)?\//, (route) => route.abort('internetdisconnected'))
    const outside: string[] = []
    const errors: string[] = []
    page.on('request', (r) => { if (!/^(blob:|data:|http:\/\/localhost:4173\/)/.test(r.url())) outside.push(r.url()) })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => { if (m.type() === 'error' && !STOPPED.test(m.text())) errors.push(m.text()) })
    await openLock(page)
    await page.goto('about:blank')
    await use(null)
    expect(outside).toEqual([])
    expect(errors).toEqual([])
  }, { auto: true }],
})
export { expect }
