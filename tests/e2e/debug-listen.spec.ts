import { test } from '@playwright/test'
import { openLock } from './base'

const mode = process.env['MODE']
test.use({ serviceWorkers: mode === 'nosw' ? 'block' : 'allow' })
test('새로고침이 끝나는지 본다', async ({ page }) => {
  test.setTimeout(30_000)
  const open = new Map<object, string>()
  page.on('request', (r) => open.set(r, r.url()))
  page.on('requestfinished', (r) => open.delete(r))
  page.on('requestfailed', (r) => { console.log('FAILED', r.url(), r.failure()?.errorText); open.delete(r) })
  if (mode !== 'noroute') await page.route(/\/voice\//, (route) => route.fulfill({ path: 'public/voice/silent.mp3', contentType: 'audio/mpeg' }))
  await openLock(page)
  await page.goto('about:blank')
  try {
    await page.goto('#/words/talk', { timeout: 8000 })
    await page.getByRole('link', { name: '랜덤 듣기' }).filter({ visible: true }).first().click()
    await page.getByRole('button', { name: '듣기 설정' }).waitFor({ timeout: 8000 })
    await page.waitForTimeout(1500)
    await page.reload({ timeout: 8000 })
    await page.getByRole('button', { name: '듣기 설정' }).waitFor({ timeout: 8000 })
  } catch (e) {
    const state = await Promise.race([page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return JSON.stringify({ ready: document.readyState, controlled: !!navigator.serviceWorker.controller, installing: r?.installing?.state, waiting: r?.waiting?.state, active: r?.active?.state }) }), new Promise((d) => setTimeout(() => d('멈춤'), 3000))])
    console.log('HANG', String(e).split('\n')[0], state, 'OPEN', JSON.stringify([...open.values()]))
    throw e
  }
})
