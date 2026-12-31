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
for (const broken of [false, true])
  test(broken ? '고른 음성이 조용하면 기본 음성으로 다시 읽는다' : '취소 직후의 말을 버리는 사파리에서도 소리가 난다', async ({ page }) => {
    await page.addInitScript(fakeSynth, { broken })
    await page.goto('#/words/talk')
    const button = page.getByRole('complementary', { name: '고른 단어' }).getByRole('button', { name: '발음 듣기' })
    const said = () => page.evaluate(() => (window as unknown as { said: string[] }).said.length)
    await button.click()
    await expect.poll(said, { timeout: 8000 }).toBe(1)
    await expect(button).toBeVisible()
    await button.click()
    await expect.poll(said, { timeout: 8000 }).toBe(2)
  })

test.describe('녹음된 음성', () => {
  test.use({ voice: true })
  test('단어와 예문을 미리 만든 음성으로 읽고, 중간에 멈출 수 있다', async ({ page }) => {
    const files: string[] = []
    page.on('response', (r) => { if (r.url().includes('/voice/')) files.push(`${r.status()}`) })
    await page.addInitScript(fakeSynth, { broken: false })
    await page.goto('#/words/talk')
    const card = page.getByRole('complementary', { name: '고른 단어' })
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
    expect(files.every((f) => f === '200' || f === '206')).toBe(true)
    expect(await page.evaluate(() => (window as unknown as { said: string[] }).said)).toEqual([])
  })
  test('영국 발음을 고르면 영국 음성 파일을 찾고, 다시 열어도 유지한다', async ({ page }) => {
    const files: string[] = []
    page.on('request', (r) => { if (r.url().includes('/voice')) files.push(r.url()) })
    await page.route('**/voice-gb/**', (route) => route.fulfill({ path: 'public/voice/silent.mp3', contentType: 'audio/mpeg' }))
    await page.goto('#/words/talk')
    const card = page.getByRole('complementary', { name: '고른 단어' })
    const now = card.getByRole('button', { name: '소리 설정' })
    await expect(now).toContainText('미국')
    await now.click()
    const accent = card.getByRole('group', { name: '영어 발음' })
    await expect(accent.getByRole('button', { name: '미국' })).toHaveAttribute('aria-pressed', 'true')
    await accent.getByRole('button', { name: '영국' }).click()
    await expect(now).toContainText('영국')
    await page.reload()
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
    const card = page.getByRole('complementary', { name: '고른 단어' })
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
    const spokeAtOnce = await page.getByRole('complementary', { name: '고른 단어' }).getByRole('button', { name: '발음 듣기' }).evaluate((b: HTMLButtonElement) => { b.click(); return speechSynthesis.speaking })
    expect(spokeAtOnce).toBe(true)
  })
})
