import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { openLock } from './base'

test('비밀번호 없이는 어느 주소로도 들어갈 수 없고, 연 뒤에는 다시 묻지 않는다', async ({ page }) => {
  for (const path of ['#/', '#/teps/drill/R4', '#/words/teps']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: '비밀번호' })).toBeVisible()
    await expect(page.getByRole('navigation')).toHaveCount(0)
  }
  await page.getByLabel('비밀번호 입력').fill('english')
  await page.getByRole('button', { name: '열기' }).click()
  await expect(page.getByRole('alert')).toContainText('비밀번호가 다르다')
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()).violations.map((v) => v.id)).toEqual([])
  await openLock(page)
  await page.reload()
  await expect(page.getByRole('navigation', { name: /^(학습 영역|메뉴)$/ })).toBeVisible()
})
