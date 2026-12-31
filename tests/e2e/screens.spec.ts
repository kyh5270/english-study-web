import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './base'

const PAGES = ['', 'speaking', 'teps', 'talk', 'writing', 'review', 'records', 'settings', 'calendar', 'listen', 'speaking/mock/2', 'teps/mock/2', 'teps/drill/R4', 'teps/drill/G3', 'teps/drill/L3', 'teps/more/R3', 'words/talk', 'words/teps', 'words/writing/study', 'talk/daily-01', 'writing/report-01']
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
