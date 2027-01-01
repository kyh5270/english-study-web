import { readFileSync } from 'node:fs'
import { expect, test } from './base'

test('랜덤 듣기는 멈출 때까지 다음 말로 넘어가고, 고른 영역만 들려주며 설정을 기억한다', async ({ page }) => {
  await page.route(/\/voice\//, (route) => route.fulfill({ path: 'public/voice/silent.mp3', contentType: 'audio/mpeg' }))
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function () { setTimeout(() => this.dispatchEvent(new Event('playing')), 0); if (!this.loop) setTimeout(() => this.dispatchEvent(new Event('ended')), 60); return Promise.resolve() }
    window.speechSynthesis.speak = (u) => { setTimeout(() => u.dispatchEvent(new Event('start')), 0); setTimeout(() => u.dispatchEvent(new Event('end')), 120) }
  })
  await page.goto('#/words/talk')
  await page.getByRole('link', { name: '랜덤 듣기' }).filter({ visible: true }).first().click()
  await page.getByRole('button', { name: '듣기 설정' }).click()
  const areas = page.getByRole('group', { name: '들을 영역' })
  for (const name of ['회화', '작문', '토스']) await areas.getByRole('button', { name }).click()
  for (const name of ['회화', '작문', '토스']) await expect(areas.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'false')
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
  await page.getByRole('button', { name: '다음', exact: true }).click()
  await expect(loop).toHaveAttribute('aria-pressed', 'false')
  await expect(now).not.toHaveText(first)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: '듣기 설정' }).click()
  await expect(areas.getByRole('button', { name: '회화' })).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: '차량 모드' }).click()
  await expect(page.locator('.car').getByRole('button', { name: '듣기 시작' })).toBeInViewport()
  await page.setViewportSize({ width: 874, height: 402 })
  await expect(page.locator('.car .say')).toHaveCount(0)
  await page.getByRole('button', { name: '차량 모드 끝내기' }).click()
  await expect(page.locator('.car')).toHaveCount(0)
})

test.describe('녹음 목록을 바꿔 끼울 때', () => {
  test.use({ serviceWorkers: 'block' })
  test('녹음이 없는 말에만 기기 음성이라고 표시한다', async ({ page }) => {
    const index = /\/assets\/us-[^/]*\.js/
    await page.goto('#/words/talk')
    await page.locator('.entries button').first().click()
    await expect(page.getByRole('button', { name: /^발음 듣기/ }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: /^발음 듣기/ }).first()).not.toContainText('기기 음성')
    await page.route(index, (route) => route.fulfill({ contentType: 'text/javascript', body: "export default { names: '', more: '' }" }))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.locator('.entries button').first().click()
    await expect(page.locator('.device-voice:visible').first()).toBeVisible()
  })
  test('따로 둔 음성은 음성 저장소에서 가져온다', async ({ page }) => {
    const { names } = JSON.parse(readFileSync('content/voice/us.json', 'utf8')) as { names: string }
    await page.route(/\/assets\/us-[^/]*\.js/, (route) => route.fulfill({ contentType: 'text/javascript', body: `export default ${JSON.stringify({ names: '', more: names })}` }))
    await page.route(/\/english-study-voice\//, (route) => route.fulfill({ path: 'public/voice/silent.mp3', contentType: 'audio/mpeg' }))
    await page.goto('#/words/talk')
    await page.locator('.entries button').first().click()
    const asked = page.waitForRequest(/\/english-study-voice\/voice\/[0-9a-f]{2}\/[0-9a-f]{14}\.mp3$/)
    await page.getByRole('button', { name: /^발음 듣기/ }).first().click()
    await asked
  })
})
