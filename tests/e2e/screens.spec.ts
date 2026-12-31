import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './base'

const PAGES = ['', 'speaking', 'teps', 'talk', 'writing', 'review', 'records', 'calendar', 'listen', 'speaking/mock/2', 'teps/mock/2', 'teps/drill/R4', 'teps/drill/G3', 'teps/drill/L3', 'teps/more/R3', 'words/talk', 'words/teps', 'words/writing/study', 'talk/daily-01', 'writing/report-01']
for (const path of PAGES) {
  test(`${path || 'today'} 화면이 접근성과 크기 기준을 지킨다`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(`#/${path}`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  })
}
test('채점과 정답 화면도 접근성 기준을 지킨다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('#/teps/drill/R3')
  await page.getByRole('group', { name: '보기' }).getByRole('button').first().click()
  await page.getByRole('button', { name: '정답 확인' }).click()
  await expect(page.getByRole('button', { name: '다음' })).toBeVisible()
  const check = async () => expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([])
  await check()
  await page.goto('#/speaking/drill/info')
  await page.getByRole('button', { name: '시작' }).click()
  await expect(page.getByRole('timer')).toBeVisible()
  await check()
  for (let i = 0; i < 7; i++) await page.getByRole('button', { name: /끝내기/ }).click({ timeout: 8000 })
  await page.getByRole('button', { name: '내용이 맞고 매끄러움' }).first().click()
  await expect(page.getByRole('heading', { name: '예시 답변' })).toBeVisible()
  await check()
})
