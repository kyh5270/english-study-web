import { expect, test } from './base'

/** 화면 전환을 3초로 늘려, 사람이 빨리 연달아 누를 때를 언제나 똑같이 만든다. */
test('화면이 바뀌는 동안 누른 것도 사라지지 않는다', async ({ page }) => {
  await page.goto('#/records')
  await expect(page.getByRole('heading', { name: '기록', level: 1 })).toBeVisible()
  await page.evaluate(() => {
    const slow = document.createElement('style')
    slow.textContent = '*, ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation-duration: 3s !important; }'
    document.head.append(slow)
  })
  const at = async (path: string) => {
    const box = (await page.locator(`header a[href="#/${path}"]:visible`).first().boundingBox())!
    return [box.x + box.width / 2, box.y + box.height / 2] as const
  }
  const [teps, talk] = [await at('teps'), await at('talk')]
  await page.mouse.click(...teps)
  await expect(page.getByRole('heading', { name: /TEPS|텝스/, level: 1 })).toBeVisible()
  await page.waitForTimeout(300)
  await page.mouse.click(...talk)
  await expect(page).toHaveURL(/#\/talk$/, { timeout: 1500 })
  const card = page.locator('main a[href^="#/talk/"]').first()
  await expect(card).toBeVisible()
  await page.waitForTimeout(300)
  const box = (await card.boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page).toHaveURL(/#\/talk\/.+/, { timeout: 1500 })
})
