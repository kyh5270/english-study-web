import { expect, test } from '@playwright/test'
import { openLock } from './base'

const mode = process.env['MODE']
test.use({ serviceWorkers: mode === 'nosw' ? 'block' : 'allow' })
test('원래 듣기 검사를 조건만 바꿔 되풀이한다', async ({ page }) => {
  test.setTimeout(60_000)
  page.setDefaultTimeout(12_000)
  const open = new Map<object, string>()
  const log: string[] = []
  const t0 = Date.now()
  page.on('request', (r) => open.set(r, `${Date.now() - t0} ${r.resourceType()} ${r.url().split('/').pop()}`))
  page.on('requestfinished', (r) => open.delete(r))
  page.on('requestfailed', (r) => { log.push(`fail ${r.url().split('/').pop()}`); open.delete(r) })
  page.on('console', (m) => { if (m.text().startsWith('IDB')) log.push(`${Date.now() - t0} ${m.text()}`) })
  await page.addInitScript(() => {
    const real = indexedDB.open.bind(indexedDB)
    let n = 0
    indexedDB.open = (...a: Parameters<IDBFactory['open']>) => {
      const id = ++n
      const r = real(...a)
      console.log(`IDB ${id} open ${a.join()}`)
      for (const e of ['success', 'error', 'blocked', 'upgradeneeded']) r.addEventListener(e, () => console.log(`IDB ${id} ${e}`))
      return r
    }
  })
  if (mode !== 'noroute') await page.route(/\/voice(-gb)?\//, (route) => route.abort('internetdisconnected'))
  await openLock(page)
  await page.goto('about:blank')
  try {
  if (mode !== 'noroute') await page.route(/\/voice\//, (route) => route.fulfill({ path: 'public/voice/silent.mp3', contentType: 'audio/mpeg' }))
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function () { setTimeout(() => this.dispatchEvent(new Event('playing')), 0); if (!this.loop) setTimeout(() => this.dispatchEvent(new Event('ended')), 60); return Promise.resolve() }
    window.speechSynthesis.speak = (u) => { setTimeout(() => u.dispatchEvent(new Event('start')), 0); setTimeout(() => u.dispatchEvent(new Event('end')), 120) }
  })
  await page.goto('#/words/talk')
  await page.getByRole('link', { name: '랜덤 듣기' }).filter({ visible: true }).first().click()
  await page.getByRole('button', { name: '듣기 설정' }).click()
  const areas = page.getByRole('group', { name: '들을 영역' })
  for (const name of ['회화', '작문', '토스']) await areas.getByRole('button', { name }).click()
  await expect(areas.getByRole('button', { name: '토스' })).toHaveAttribute('aria-pressed', 'false')
  await areas.getByRole('button', { name: '텝스' }).click()
  await expect(areas.getByRole('button', { name: '텝스' })).toHaveAttribute('aria-pressed', 'true')
  const now = page.getByRole('region', { name: '지금 듣는 말' }).getByRole('heading')
  const first = await now.innerText()
  await page.getByRole('button', { name: '듣기 시작' }).click()
  await expect(now).not.toHaveText(first, { timeout: 8000 })
  await page.getByRole('button', { name: '멈추기' }).click()
  await expect(page.getByRole('button', { name: '듣기 시작' })).toBeVisible()
  const stopped = await now.innerText()
  await page.getByRole('button', { name: '이전' }).click()
  await expect(now).toHaveText(first)
  expect(stopped).not.toBe(first)
  const loop = page.getByRole('button', { name: '이것만 반복' })
  await loop.click()
  await page.waitForTimeout(6000)
  await expect(now).toHaveText(first)
  await page.getByRole('button', { name: '다음' }).click()
  await expect(loop).toHaveAttribute('aria-pressed', 'false')
  await expect(now).not.toHaveText(first)
  await page.reload()
  await page.getByRole('button', { name: '듣기 설정' }).click()
  await expect(areas.getByRole('button', { name: '회화' })).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: '차량 모드' }).click()
  await expect(page.locator('.car').getByRole('button', { name: '듣기 시작' })).toBeInViewport()
  await page.setViewportSize({ width: 874, height: 402 })
  await expect(page.locator('.car .say')).toHaveCount(0)
  await page.getByRole('button', { name: '차량 모드 끝내기' }).click()
  await expect(page.locator('.car')).toHaveCount(0)
  } catch (e) {
    const ask = (f: () => unknown) => Promise.race([page.evaluate(f).catch(String), new Promise((d) => setTimeout(() => d('응답 없음'), 4000))])
    const state = await ask(() => ({ ready: document.readyState, vis: document.visibilityState, main: document.querySelector('main')?.innerText.slice(0, 200), overlay: document.querySelectorAll('[aria-busy]').length }))
    const idb = await ask(() => new Promise((d) => { const r = indexedDB.open('probe'); r.onsuccess = () => { r.result.close(); d('됨') }; r.onerror = () => d('실패'); setTimeout(() => d('3초 안에 안 열림'), 3000) }))
    const frame = await ask(() => new Promise((d) => { requestAnimationFrame(() => d('그려짐')); setTimeout(() => d('3초 안에 안 그려짐'), 3000) }))
    const nav = await ask(() => performance.getEntriesByType('navigation').map((x) => JSON.stringify(x)))
    console.log('HANG', JSON.stringify({ at: Date.now() - t0, error: String(e).split('\n')[0], state, idb, frame, open: [...open.values()], log: log.slice(-25), nav }))
    throw e
  }
})
