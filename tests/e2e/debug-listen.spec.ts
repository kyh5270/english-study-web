import { test } from '@playwright/test'
import { openLock } from './base'

const mode = process.env['MODE']
test('화면을 여러 번 오가도 멈추지 않는지 본다', async ({ page }) => {
  test.setTimeout(120_000)
  page.setDefaultTimeout(8000)
  await page.route(/\/voice(-gb)?\//, (route) => route.abort('internetdisconnected'))
  if (mode === 'novt') await page.addInitScript(() => { Object.defineProperty(Document.prototype, 'startViewTransition', { value: undefined }) })
  await page.addInitScript(() => {
    const log: string[] = []
    Object.assign(window, { seen: log })
    window.addEventListener('hashchange', () => log.push(`${Math.round(performance.now())} hash ${location.hash}`))
    document.addEventListener('click', (e) => log.push(`${Math.round(performance.now())} click ${(e.target as Element).tagName} ${String(e.defaultPrevented)}`), true)
    const real = Document.prototype.startViewTransition as Document['startViewTransition'] | undefined
    if (real) Document.prototype.startViewTransition = function (...a) {
      const v = real.apply(this, a)
      log.push(`${Math.round(performance.now())} vt`)
      for (const k of ['ready', 'updateCallbackDone', 'finished'] as const) v[k].then(() => log.push(`${Math.round(performance.now())} ${k}`), (e: unknown) => log.push(`${Math.round(performance.now())} ${k} ${String(e)}`))
      return v
    }
  })
  await openLock(page)
  let step = ''
  try {
    for (let i = 0; i < 12; i += 1) {
      step = `${i} words`
      await page.goto('about:blank')
      await page.goto('#/words/talk', { waitUntil: 'domcontentloaded' })
      await page.getByRole('link', { name: '랜덤 듣기' }).filter({ visible: true }).first().click()
      step = `${i} listen`
      await page.getByRole('button', { name: '듣기 설정' }).waitFor()
      step = `${i} next`
      for (let j = 0; j < 4; j += 1) await page.getByRole('button', { name: '다음' }).click()
      await page.getByRole('button', { name: '이전' }).click()
      step = `${i} reload`
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.getByRole('button', { name: '듣기 설정' }).waitFor()
    }
  } catch (e) {
    const state = await Promise.race([page.evaluate(() => JSON.stringify({ hash: location.hash, ready: document.readyState, fonts: document.fonts.status, main: document.querySelector('main')?.innerText.slice(0, 60), moving: document.getAnimations().length, over: document.elementFromPoint(700, 400)?.tagName, log: (window as unknown as { seen: string[] }).seen.slice(-14) })), new Promise((d) => setTimeout(() => d('응답 없음'), 4000))])
    console.log('HANG', step, state, String(e).replaceAll('\n', ' ⏎ ').slice(0, 700))
    throw e
  }
})
