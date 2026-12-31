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
