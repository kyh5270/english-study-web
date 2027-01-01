import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './base'

test('채점과 정답 화면도 접근성 기준을 지킨다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('#/teps/drill/R3')
  await page.getByRole('button', { name: '정답 확인' }).or(page.getByRole('button', { name: '보기 열기' })).first().waitFor()
  const lift = page.getByRole('button', { name: '보기 열기' })
  if (await lift.isVisible()) await lift.click()
  await page.getByRole('group', { name: '보기' }).getByRole('button').first().click()
  await page.getByRole('button', { name: '정답 확인' }).click()
  await expect(page.getByRole('button', { name: '다음', exact: true })).toBeVisible()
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
