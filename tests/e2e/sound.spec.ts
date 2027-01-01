import { voicePath } from '../../src/domain/voice'
import type { Page } from '@playwright/test'
import { expect, test } from './base'

/** 사파리처럼 취소 직후의 말을 버리고, 내려받지 않은 음성은 아무 신호 없이 조용한 음성 장치 */
function fakeSynth(options: { broken: boolean }) {
  const said: string[] = []
  let cancelled = -Infinity
  let current: SpeechSynthesisUtterance | null = null
  const voice = { name: 'Samantha', lang: 'en-US', default: true, localService: true, voiceURI: 'samantha' }
  Object.assign(window, { said, SpeechSynthesisUtterance: class { onstart = null; onend = null; onerror = null; voice = null; lang = ''; rate = 1; volume = 1; pitch = 1; constructor(public text: string) {} } })
  Object.defineProperty(window, 'speechSynthesis', { value: {
    get speaking() { return current !== null }, pending: false,
    getVoices: () => [voice], addEventListener: () => undefined, removeEventListener: () => undefined, resume: () => undefined,
    cancel() { if (current) cancelled = performance.now(); current = null },
    speak(u: SpeechSynthesisUtterance) {
      if (performance.now() - cancelled < 100) return
      current = u
      if (options.broken && u.voice) return
      setTimeout(() => u.onstart?.(new Event('start') as SpeechSynthesisEvent), 20)
      setTimeout(() => { if (current !== u) return; current = null; if (u.volume > 0) said.push(u.text); u.onend?.(new Event('end') as SpeechSynthesisEvent) }, 400)
    },
  } })
}
/** 넓은 화면은 옆 칸에, 폰은 누른 줄 아래에 단어가 열린다. */
async function openCard(page: Page) {
  const side = page.getByRole('complementary', { name: '고른 단어' })
  await page.locator('.entries').waitFor()
  if (await side.isVisible()) return side
  const first = page.locator('.entries button').first()
  if ((await first.getAttribute('aria-expanded')) === 'false') await first.click()
  return page.locator('.inline')
}
for (const broken of [false, true])
  test(broken ? '고른 음성이 조용하면 기본 음성으로 다시 읽는다' : '취소 직후의 말을 버리는 사파리에서도 소리가 난다', async ({ page }) => {
    await page.addInitScript(fakeSynth, { broken })
    await page.goto('#/words/talk')
    const button = (await openCard(page)).getByRole('button', { name: '발음 듣기' })
    const said = () => page.evaluate(() => (window as unknown as { said: string[] }).said.length)
    await button.click()
    await expect.poll(said, { timeout: 8000 }).toBe(1)
    await expect(button).toBeVisible()
    await button.click()
    await expect.poll(said, { timeout: 8000 }).toBe(2)
  })

test.describe('녹음된 음성', () => {
  test.use({ voice: true })
  test('단어와 예문을 미리 만든 음성으로 읽고, 중간에 멈출 수 있다', async ({ page, browserName }) => {
    const files: string[] = []
    page.on('response', (r) => { if (r.url().includes('/voice/')) files.push(`${r.status()}`) })
    await page.addInitScript(fakeSynth, { broken: false })
    await page.goto('#/words/talk')
    const card = await openCard(page)
    await card.getByRole('button', { name: '발음 듣기' }).click()
    await expect(card.getByRole('button', { name: '멈추기' })).toBeVisible()
    await expect(card.getByRole('button', { name: '발음 듣기' })).toBeVisible({ timeout: 8000 })
    await card.getByRole('button', { name: '소리 설정' }).click()
    await card.getByRole('group', { name: '듣기 속도' }).getByRole('button', { name: '0.7' }).click()
    await expect(card.getByRole('button', { name: '소리 설정' })).toContainText('0.7배')
    await page.evaluate(() => { const set = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'playbackRate')!; Object.defineProperty(HTMLMediaElement.prototype, 'playbackRate', { ...set, set(v: number) { Object.assign(window, { rate: v }); set.set!.call(this, v) } }) })
    await card.getByRole('button', { name: '예문 듣기' }).click()
    expect(await page.evaluate(() => (window as unknown as { rate: number }).rate)).toBe(0.7)
    await card.getByRole('button', { name: '멈추기' }).click()
    await expect(card.getByRole('button', { name: '예문 듣기' })).toBeVisible()
    expect(files.length).toBeGreaterThanOrEqual(2)
    /** 사파리 엔진은 소리 파일의 응답 번호를 0으로 알린다. 녹음이 나왔는지는 아래에서 기기 음성이 0번인 것으로 본다. */
    const fine = browserName === 'webkit' ? ['200', '206', '0'] : ['200', '206']
    expect(files.filter((f) => !fine.includes(f))).toEqual([])
    expect(await page.evaluate(() => (window as unknown as { said: string[] }).said)).toEqual([])
  })
  test('영국 발음을 고르면 영국 음성 파일을 찾고, 다시 열어도 유지한다', async ({ page }) => {
    const files: string[] = []
    page.on('request', (r) => { if (r.url().includes('/voice')) files.push(r.url()) })
    await page.route('**/voice-gb/**', (route) => route.fulfill({ path: 'public/voice/silent.mp3', contentType: 'audio/mpeg' }))
    await page.goto('#/words/talk')
    const card = await openCard(page)
    const now = card.getByRole('button', { name: '소리 설정' })
    await expect(now).toContainText('미국')
    await now.click()
    const accent = card.getByRole('group', { name: '영어 발음' })
    await expect(accent.getByRole('button', { name: '미국' })).toHaveAttribute('aria-pressed', 'true')
    await accent.getByRole('button', { name: '영국' }).click()
    await expect(now).toContainText('영국')
    await page.reload()
    await openCard(page)
    await expect(now).toContainText('영국')
    await card.getByRole('button', { name: '발음 듣기' }).click()
    await expect.poll(() => files.length).toBeGreaterThan(0)
    expect(files.every((f) => f.includes('/voice-gb/'))).toBe(true)
  })
  test('여성과 남성, 미국과 영국을 바꾸면 네 가지 다른 녹음이 실제로 나온다', async ({ page }) => {
    await page.addInitScript(fakeSynth, { broken: false })
    const files: string[] = []
    page.on('response', (r) => { if (/\/voice(-gb)?\/[0-9a-f]{2}\//.test(r.url()) && r.ok()) files.push(new URL(r.url()).pathname) })
    await page.goto('#/words/talk')
    const card = await openCard(page)
    await card.getByRole('button', { name: '소리 설정' }).click()
    const heard = new Set<string>()
    for (const accent of ['미국', '영국']) for (const voice of ['여성', '남성']) {
      await card.getByRole('group', { name: '영어 발음' }).getByRole('button', { name: accent }).click()
      await card.getByRole('group', { name: '목소리' }).getByRole('button', { name: voice }).click()
      await expect(card.getByRole('button', { name: '소리 설정' })).toContainText(`${accent} ${voice}`)
      await expect(card.getByText('기기 음성')).toHaveCount(0)
      files.length = 0
      await card.getByRole('button', { name: '예문 듣기' }).click()
      await expect.poll(() => files.length).toBeGreaterThan(0)
      heard.add(files[0]!)
      await card.getByRole('button', { name: '멈추기' }).click()
    }
    expect(heard.size).toBe(4)
    expect(await page.evaluate(() => (window as unknown as { said: string[] }).said)).toEqual([])
  })
  test('음성 파일이 없는 말은 누른 그 순간에 기기 음성으로 읽는다', async ({ page }) => {
    await page.addInitScript(fakeSynth, { broken: false })
    await page.goto('#/words/talk')
    await page.getByText('내 단어 넣기').click()
    await page.getByLabel('영어', { exact: true }).fill('zorblat quimby')
    await page.getByLabel('뜻', { exact: true }).fill('시험용 말')
    await page.getByRole('button', { name: '넣기', exact: true }).click()
    await page.getByLabel('단어 찾기').fill('시험용 말')
    await expect(page.locator('.entries li')).toHaveCount(1)
    const spokeAtOnce = await (await openCard(page)).getByRole('button', { name: '발음 듣기' }).evaluate((b: HTMLButtonElement) => { b.click(); return speechSynthesis.speaking })
    expect(spokeAtOnce).toBe(true)
  })
})

test.describe('고른 목소리와 계속 반복', () => {
  test.use({ serviceWorkers: 'block' })
  test('회화 상대의 말도 고른 목소리로 읽고, 반복은 멈출 때까지 같은 말만 되풀이한다', async ({ page }) => {
    const files: string[] = []
    await page.route(/\/voice(-gb)?\//, (route) => { files.push(new URL(route.request().url()).pathname); return route.fulfill({ path: 'public/voice/silent.mp3', contentType: 'audio/mpeg' }) })
    const heard = (who: 'W' | 'M') => { const end = voicePath({ who, text: "Here's your caramel latte. Have a good one!" }, 'us'); return files.filter((f) => f.endsWith(end)).length }
    await page.goto('#/talk/daily-01')
    await page.getByRole('button', { name: '듣기', exact: true }).click()
    await expect.poll(() => heard('W')).toBeGreaterThan(0)
    expect(heard('M')).toBe(0)
    await expect(page.getByRole('button', { name: '듣기', exact: true })).toBeVisible()
    await page.evaluate(() => { const set = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src')!; const log: string[] = []; Object.assign(window, { log }); Object.defineProperty(HTMLMediaElement.prototype, 'src', { ...set, set(v: string) { log.push(v); set.set!.call(this, v) } }) })
    const plays = (who: 'W' | 'M') => page.evaluate((end) => (window as unknown as { log: string[] }).log.filter((f) => f.endsWith(end)).length, voicePath({ who, text: "Here's your caramel latte. Have a good one!" }, 'us'))
    const loop = page.getByRole('button', { name: '계속 반복' })
    await loop.click()
    await expect(loop).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => plays('W'), { timeout: 15_000 }).toBeGreaterThan(2)
    await page.getByRole('button', { name: '소리 설정' }).click()
    await page.getByRole('group', { name: '목소리' }).getByRole('button', { name: '남성' }).click()
    await expect.poll(() => plays('M'), { timeout: 15_000 }).toBeGreaterThan(1)
    await loop.click()
    await expect(loop).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByRole('button', { name: '듣기', exact: true })).toBeVisible()
    const stopped = await plays('M')
    await page.waitForTimeout(2500)
    expect(await plays('M')).toBe(stopped)
  })
  test('배역이 정해진 청해에서는 목소리를 고를 수 없다고 알린다', async ({ page }) => {
    await page.goto('#/teps/drill/L3')
    await page.getByRole('button', { name: '시작' }).click()
    await page.getByRole('button', { name: '소리 설정' }).click()
    const voices = page.getByRole('group', { name: '목소리' })
    await expect(voices.getByRole('button', { name: '여성' })).toBeDisabled()
    await expect(voices.getByRole('button', { name: '남성' })).toBeDisabled()
    await expect(page.getByText('목소리가 정해져 있어 바꿀 수 없다')).toBeVisible()
    await expect(page.getByRole('group', { name: '영어 발음' }).getByRole('button', { name: '영국' })).toBeEnabled()
  })
  test('쉬는 사이에 다른 소리를 틀어도 녹음이 끊겨 기기 음성으로 바뀌지 않는다', async ({ page }) => {
    await page.route(/\/voice(-gb)?\//, (route) => route.fulfill({ path: 'public/voice/silent.mp3', contentType: 'audio/mpeg' }))
    await page.addInitScript(fakeSynth, { broken: false })
    /** 조용한 소리를 트는 순간이 쉬는 사이의 시작이다. */
    await page.addInitScript(() => {
      const set = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src')!
      const log: string[] = []
      Object.assign(window, { log })
      Object.defineProperty(HTMLMediaElement.prototype, 'src', { ...set, set(v: string) { log.push(v); set.set!.call(this, v) } })
    })
    const said = () => page.evaluate(() => (window as unknown as { said: string[] }).said)
    const resting = async () => {
      const from = await page.evaluate(() => (window as unknown as { log: string[] }).log.length)
      await page.waitForFunction((n) => { const own = (window as unknown as { log: string[] }).log; return own.length > n && own.at(-1)!.endsWith('silent.mp3') }, from)
    }
    await page.goto('#/words/talk')
    const card = await openCard(page)
    await card.getByRole('button', { name: '발음 계속 반복' }).click()
    await resting()
    await card.getByRole('button', { name: '예문 듣기' }).click()
    await expect(card.getByRole('button', { name: '예문 듣기' })).toBeVisible({ timeout: 8000 })
    await page.waitForTimeout(600)
    expect(await said()).toEqual([])
    await page.goto('#/listen')
    await page.getByRole('button', { name: '듣기 시작' }).click()
    for (let i = 0; i < 3; i++) { await resting(); await page.getByRole('button', { name: '다음', exact: true }).click() }
    await page.waitForTimeout(600)
    expect((await said()).filter((t) => /[a-z]/i.test(t))).toEqual([])
  })
})
