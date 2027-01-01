import pkg from '../../package.json' with { type: 'json' }
import { expect, test } from './base'

test('공부한 것은 달력에 저절로 남고, 따로 한 것은 직접 표시하고 지울 수 있다', async ({ page }) => {
  await page.goto('#/teps/drill/G1')
  await page.getByRole('group', { name: '보기' }).getByRole('button').first().click()
  await page.getByRole('button', { name: '정답 확인' }).click()
  await expect(page.getByRole('button', { name: '다음', exact: true })).toBeVisible()
  await page.goto('#/calendar')
  const day = page.getByRole('region', { name: '고른 날' })
  await expect(day.getByText('자동 기록')).toHaveCount(1)
  await day.getByRole('button', { name: '회화 단어 했음으로 표시' }).click()
  const today = page.locator('.cal [aria-current="date"]')
  await expect(today).toHaveAccessibleName(/텝스, 회화 단어 했음/)
  await page.reload()
  await expect(today).toHaveAccessibleName(/텝스, 회화 단어 했음/)
  await day.getByRole('button', { name: '회화 단어 표시 지우기' }).click()
  await expect(today).not.toHaveAccessibleName(/회화 단어/)
  await page.getByRole('button', { name: '이전 달' }).click()
  await expect(today).toHaveCount(0)
})

test('시험일이 달력에 보이고, 내 시험으로 정하면 첫 화면의 남은 날에 반영된다', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T10:00:00'))
  await page.goto('#/calendar')
  const next = page.getByRole('region', { name: '다가오는 시험' })
  await next.getByRole('button', { name: /1월 30일.*추가접수|1월 30일.*접수 중/ }).last().click()
  await expect(page.locator('.cal [aria-pressed="true"]')).toHaveAccessibleName(/토스 시험, 텝스 시험/)
  const teps = page.locator('.exam-day[data-track="teps"]')
  await teps.getByRole('button', { name: '내 시험으로 정하기' }).click()
  await expect(teps.getByRole('button', { name: '내 시험으로 정함' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.cal [aria-pressed="true"]')).toHaveAccessibleName(/텝스 내 시험/)
  await page.goto('#/today')
  await expect(page.getByRole('link', { name: '텝스 시험까지 25일' })).toHaveText('텝스 D-25')
})

test('앱 이름 옆에 지금 버전이 보인다', async ({ page }) => {
  await page.goto('#/today')
  await expect(page.locator('.brand small')).toHaveText(`v${pkg.version}`)
})
