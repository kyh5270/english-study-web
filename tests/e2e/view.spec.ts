import { expect, test } from './base'
import type { Page } from '@playwright/test'

const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const active = (page: Page) => page.evaluate(() => document.activeElement?.tagName ?? '')

for (const width of [720, 834, 1024, 1180, 1366, 402, 320]) {
  test(`시험 시계 숫자는 폭 ${width}에서도 한 줄이고 판을 넘지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 })
    await page.goto('#/speaking/drill/picture')
    await page.getByRole('button', { name: '시작' }).click()
    await expect(page.getByRole('timer')).toHaveText(/^\d\d$/)
    const [lines, over] = await page.getByRole('timer').evaluate((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      const box = el.closest('.stage')!.getBoundingClientRect()
      return [new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size, range.getBoundingClientRect().right - box.right]
    })
    expect(lines).toBe(1)
    expect(over).toBeLessThanOrEqual(0)
  })
}

test('글자를 두 배로 키워도 아이폰에서 옆으로 밀리지 않는다', async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 874 })
  for (const path of ['', 'words', 'records', 'calendar', 'settings', 'review']) {
    await page.goto(`#/${path}`)
    await expect(page.getByRole('heading').first()).toBeVisible()
    await page.addStyleTag({ content: ':root { font-size: 200% !important; }' })
    expect(await wide(page), path).toBeLessThanOrEqual(0)
  }
})

test('작은 화면 차량 모드에서 단추가 잘리지 않는다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('#/listen')
  await page.getByRole('button', { name: /차량/ }).click()
  await expect(page.locator('.car')).toBeVisible()
  for (const b of await page.locator('.car button').all()) {
    const box = (await b.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(320)
  }
})

test('내용이 바뀌면 초점이 새 내용으로 간다', async ({ page }) => {
  await page.goto('#/teps/drill/G1/short')
  await expect.poll(() => active(page)).toBe('H2')
  await page.getByRole('group', { name: '보기' }).getByRole('button').first().click()
  await page.getByRole('button', { name: '정답 확인' }).click()
  await expect.poll(() => page.evaluate(() => document.activeElement?.closest('.verdict') !== null)).toBe(true)
  await page.goto('#/talk/daily-01')
  await page.getByRole('button', { name: '내 차례' }).click()
  await expect.poll(() => active(page)).not.toBe('BODY')
})

test('작은 아이폰 복습에서 단추가 처음부터 보인다', async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 660 })
  await page.goto('#/talk/daily-01')
  await page.getByRole('button', { name: '내 차례' }).click()
  await page.getByRole('button', { name: '말했다, 예시 보기' }).click()
  await page.getByRole('button', { name: '막혔다' }).click()
  await page.goto('#/review')
  await expect(page.getByRole('button', { name: '말해 본 뒤 답 보기' })).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: '말해 본 뒤 답 보기' }).click()
  await expect(page.getByRole('button', { name: /맞음/ })).toBeInViewport({ ratio: 1 })
})

for (const scheme of ['dark', 'light'] as const) {
  test(`고른 칸은 기기 설정이 ${scheme}일 때도 바탕과 구분된다`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('#/settings')
    const button = page.getByRole('button', { name: '미국' })
    const [picked, base] = await button.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el.parentElement!).backgroundColor])
    const light = (c: string) => c.match(/\d+/g)!.slice(0, 3).reduce((n, v) => n + Number(v), 0)
    expect(light(picked!) - light(base!)).toBeGreaterThan(scheme === 'dark' ? 300 : 20)
  })
}
