import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './base'
import type { Page } from '@playwright/test'

const solve = async (page: Page, count: number) => {
  for (let i = 0; i < count; i++) {
    await page.getByRole('group', { name: '보기' }).getByRole('button').first().click()
    await page.getByRole('button', { name: '정답 확인' }).click()
    await expect(page.getByRole('heading', { name: /^(맞았다|정답은 [A-D])$/ })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: '다음' })).toBeInViewport({ ratio: 1 })
    await page.getByRole('button', { name: '다음' }).click()
  }
}

test('첫 화면의 계획을 짧게 하고, 끝낸 자리에서 다음 계획으로 넘어간다', async ({ page }) => {
  await page.goto('#/today')
  await expect(page.getByText('0분 했다. 40분 남았다')).toBeVisible()
  await page.getByLabel('하루 학습 시간').selectOption('20분')
  await expect(page.getByText('0분 했다. 20분 남았다')).toBeVisible()
  await page.goto('#/teps/drill/G1/short')
  await solve(page, 3)
  await expect(page.getByRole('heading', { name: '대화 문법을 끝냈다' })).toBeVisible()
  await expect(page.locator('.marks i')).toHaveCount(3)
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()).violations.map((v) => v.id)).toEqual([])
  const go = page.getByRole('link', { name: /^이어서 / })
  const label = (await go.textContent())!.replace('이어서 ', '')
  await go.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(label)
})

test('같은 파트를 이어서 하면 새 문항으로 다시 시작한다', async ({ page }) => {
  await page.goto('#/teps/drill/V1/short')
  await expect(page.getByText('1 / 3')).toBeVisible()
  const first = await page.getByRole('region', { name: '지문' }).textContent()
  await solve(page, 3)
  await expect(page.getByRole('heading', { name: '대화 어휘를 끝냈다' })).toBeVisible()
  await page.locator('.finish').evaluate((el) => { el.insertAdjacentHTML('beforeend', `<a href="${window.location.hash}">같은 곳</a>`) })
  await page.getByRole('link', { name: '같은 곳' }).click()
  await expect(page.getByText('1 / 3')).toBeVisible()
  await expect(page.getByRole('region', { name: '지문' })).not.toHaveText(first!)
})

test('긴 지문을 읽는 동안 질문과 확인 단추가 언제나 보이고, 보기를 내릴 수 있다', async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 660 })
  await page.goto('#/teps/drill/R4')
  const done = page.getByRole('button', { name: '정답 확인' })
  await expect(done).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.ask')).toBeInViewport()
  const options = page.getByRole('group', { name: '보기' })
  await page.getByRole('button', { name: '보기 내리기' }).click()
  await expect(options).toBeHidden()
  await page.getByRole('button', { name: '보기 올리기' }).click()
  await options.getByRole('button').first().click()
  await expect(done).toBeEnabled()
})

test('정답 소리를 끄면 다시 열어도 꺼져 있고, 켜면 울린다', async ({ page }) => {
  await page.addInitScript(() => {
    const real = AudioContext.prototype.createOscillator
    AudioContext.prototype.createOscillator = function () { Object.assign(window, { rang: ((window as unknown as { rang?: number }).rang ?? 0) + 1 }); return real.call(this) }
  })
  const rang = () => page.evaluate(() => (window as unknown as { rang?: number }).rang ?? 0)
  await page.goto('#/settings')
  const box = page.getByRole('group', { name: '맞고 틀릴 때 소리' })
  await expect(box.getByRole('button', { name: '정답 소리 켜기' })).toHaveAttribute('aria-pressed', 'true')
  await box.getByRole('button', { name: '끄기' }).click()
  await expect(box.getByRole('button', { name: '끄기' })).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(box.getByRole('button', { name: '끄기' })).toHaveAttribute('aria-pressed', 'true')
  await page.goto('#/teps/drill/G1/short')
  await solve(page, 1)
  expect(await rang()).toBe(0)
  await page.goto('#/settings')
  await box.getByRole('button', { name: '정답 소리 켜기' }).click()
  await page.goto('#/teps/drill/G1/short')
  await solve(page, 1)
  expect(await rang()).toBeGreaterThan(0)
})

test('첫 모의시험 전에는 기록 화면이 모의시험을 권하고, 약한 파트에서 바로 연습한다', async ({ page }) => {
  await page.goto('#/records')
  await expect(page.getByRole('heading', { name: '출발점 재기' })).toBeVisible()
  await page.getByRole('group', { name: '시험' }).getByRole('button', { name: '토스' }).click()
  await page.getByRole('link', { name: '문장 읽기 연습' }).click()
  await expect(page).toHaveURL(/#\/speaking\/drill\/read$/)
})
