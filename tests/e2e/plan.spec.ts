import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './base'
import type { Page } from '@playwright/test'

const solve = async (page: Page, count: number) => {
  for (let i = 0; i < count; i++) {
    await page.getByRole('group', { name: '보기' }).getByRole('button').first().click()
    await page.getByRole('button', { name: '정답 확인' }).click()
    await expect(page.getByRole('heading', { name: /^(맞았다|정답은 [A-D])$/ })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: '다음', exact: true })).toBeInViewport({ ratio: 1 })
    await page.getByRole('button', { name: '다음', exact: true }).click()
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
  await page.locator('.finish').evaluate((el) => { el.insertAdjacentHTML('beforeend', `<a data-again href="${window.location.hash}">같은 곳</a>`) })
  await page.getByRole('link', { name: '같은 곳' }).click()
  await expect(page.getByText('1 / 3')).toBeVisible()
  await expect(page.getByRole('region', { name: '지문' })).not.toHaveText(first!)
})

for (const height of [660, 874]) {
  test(`아이폰 높이 ${height}에서 지문이 넉넉히 보이고, 보기를 언제든 여닫는다`, async ({ page }) => {
    await page.setViewportSize({ width: 402, height })
    await page.goto('#/teps/drill/R3')
    const options = page.getByRole('group', { name: '보기' })
    await expect(page.locator('.ask')).toBeInViewport({ ratio: 1 })
    const passage = (await page.getByRole('region', { name: '지문' }).boundingBox())!
    expect((await page.locator('.tray').boundingBox())!.y - passage.y).toBeGreaterThan(height * 0.35)
    if (height < 720) await page.getByRole('button', { name: '보기 열기' }).click()
    await expect(page.getByRole('button', { name: '정답 확인' })).toBeInViewport({ ratio: 1 })
    await page.getByRole('button', { name: '보기 내리기' }).click()
    await expect(options).toBeHidden()
    await page.getByRole('button', { name: '보기 올리기' }).click()
    await options.getByRole('button').first().click()
    await page.getByRole('button', { name: '정답 확인' }).click()
    await expect(page.getByRole('button', { name: '다음', exact: true })).toBeInViewport({ ratio: 1 })
  })
}

test('공부하는 화면마다 나가는 길이 있다', async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 660 })
  const out = page.getByRole('link', { name: '나가기' })
  for (const path of ['teps/drill/G1', 'teps/drill/L1', 'teps/more/G1', 'words/talk/study', 'words/talk/short', 'talk/daily-01', 'writing/daily-01', 'words/talk/cover', 'speaking/drill/read']) {
    await page.goto(`#/${path}`)
    await expect(out, path).toBeInViewport({ ratio: 1 })
  }
  await page.getByRole('button', { name: '시작' }).click()
  await expect(page.getByRole('timer')).toBeVisible()
  await expect(out).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: '준비 끝내기' }).click()
  await page.getByRole('button', { name: '답변 끝내기' }).click()
  await expect(page.getByRole('heading', { name: /채점/ })).toBeVisible()
  await out.click()
  await expect(page).toHaveURL(/#\/speaking$/)
})

test('오늘 틀린 것을 바로 복습해도 오늘 계획은 그대로다', async ({ page }) => {
  await page.goto('#/today')
  const names = page.locator('.then strong, .hero h2')
  await expect(names.first()).toBeVisible()
  const before = await names.allTextContents()
  await page.goto('#/teps/drill/G1')
  for (let i = 0; i < 10; i++) await solve(page, 1)
  await page.goto('#/review')
  const show = page.getByRole('button', { name: '답 보기' })
  await expect(show).toBeVisible()
  await show.click()
  await page.getByRole('button', { name: /맞음/ }).click()
  await page.goto('#/today')
  await expect(names.first()).toBeVisible()
  expect((await names.allTextContents()).sort()).toEqual(before.sort())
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
  expect(await rang()).toBe(0)
  await page.reload()
  await expect(box.getByRole('button', { name: '끄기' })).toHaveAttribute('aria-pressed', 'true')
  await page.goto('#/teps/drill/G1/short')
  await solve(page, 1)
  expect(await rang()).toBe(0)
  await page.goto('#/settings')
  await box.getByRole('button', { name: '정답 소리 켜기' }).click()
  await expect.poll(rang).toBeGreaterThan(0)
  const once = await rang()
  await page.goto('#/teps/drill/G1/short')
  await solve(page, 1)
  expect(await rang()).toBeGreaterThan(once)
})

test('첫 모의시험 전에는 기록 화면이 모의시험을 권하고, 약한 파트에서 바로 연습한다', async ({ page }) => {
  await page.goto('#/records')
  await expect(page.getByRole('heading', { name: '출발점 재기' })).toBeVisible()
  await page.getByRole('group', { name: '시험' }).getByRole('button', { name: '토스' }).click()
  await page.getByRole('link', { name: '문장 읽기 연습' }).click()
  await expect(page).toHaveURL(/#\/speaking\/drill\/read$/)
})
