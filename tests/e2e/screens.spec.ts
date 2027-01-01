import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './base'

const PAGES = ['', 'speaking', 'teps', 'talk', 'writing', 'review', 'records', 'settings', 'calendar', 'listen', 'speaking/mock/2', 'teps/mock/2', 'teps/drill/R4', 'teps/drill/G3', 'teps/drill/L3', 'teps/more/R3', 'words/talk', 'words/teps', 'words/writing/study', 'talk/daily-01', 'writing/report-01', 'teps/guide', 'speaking/guide', 'teps/weak', 'teps/again', 'speaking/again', 'talk/again', 'writing/again', 'words/talk/again', 'words/all/again', 'teps/guide/teps-r3', 'teps/guide/teps-r3/try', 'teps/guide/teps-r3/trap', 'teps/guide/grammar-tense/words', 'teps/guide/teps-r1/words', 'teps/guide/vocab-idiom/words', 'speaking/guide/speak-picture/words', 'speaking/guide/speak-read/words', 'speaking/guide/speak-opinion/try', 'teps/guide/teps-g3/check']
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
