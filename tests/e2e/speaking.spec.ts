import { expect, test } from './base'

const TIMES = [
  [1, '준비', 45], [1, '응답', 45], [2, '준비', 45], [2, '응답', 45], [3, '준비', 45], [3, '응답', 30], [4, '준비', 45], [4, '응답', 30],
  [5, '준비', 3], [5, '응답', 15], [6, '준비', 3], [6, '응답', 15], [7, '준비', 3], [7, '응답', 30],
  [8, '자료 읽기', 45], [8, '준비', 3], [8, '응답', 15], [9, '준비', 3], [9, '응답', 15], [10, '준비', 3], [10, '응답', 30], [11, '준비', 45], [11, '응답', 60],
] as const

test('모의시험이 11문항 시간표대로 저절로 진행되고 녹음과 채점이 남는다', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-04T09:00:00') })
  await page.goto('#/speaking/mock/1')
  await expect(page.getByRole('button', { name: '시작' })).toBeVisible()
  await page.clock.pauseAt(new Date('2027-01-04T09:01:00'))
  await page.getByRole('button', { name: '시작' }).click()
  for (const [number, kind, seconds] of TIMES) {
    const heading = page.getByRole('heading', { level: 1 })
    await expect(async () => {
      if ((await heading.count()) === 0 || (await heading.textContent()) === '질문 듣기') await page.clock.runFor(200)
      await expect(heading).toHaveText(kind, { timeout: 50 })
      await expect(page.getByText(`${number} / 11번`)).toBeVisible({ timeout: 50 })
    }).toPass({ intervals: [10] })
    await expect(page.getByRole('timer')).toHaveText(String(seconds))
    if (kind === '응답') await expect(page.getByText('녹음 중')).toBeVisible()
    await page.clock.fastForward((seconds - 1) * 1000 - 300)
    await page.clock.runFor(300)
    await expect(page.getByRole('timer')).toHaveText('1')
    await page.clock.runFor(1100)
  }
  await page.clock.resume()
  await expect(page.getByRole('heading', { name: /채점/ })).toBeVisible()
  await expect(page.locator('audio')).toHaveCount(11)
  await expect(page.getByRole('heading', { name: '예시 답변' })).toHaveCount(0)
  for (const group of await page.getByRole('group', { name: '내 답변은' }).all()) await group.getByRole('button').nth(2).click()
  await page.getByRole('button', { name: '채점 저장' }).click()
  await expect(page.getByText('저장했다.')).toBeVisible()
  await page.goto('#/records')
  await expect(page.getByText('토익 스피킹 모의 1')).toBeVisible()
  await expect(page.getByRole('img', { name: /1일 녹음함/ })).toBeVisible()
  expect(await page.locator('.strip .voice').count()).toBe(3)
})

test('마이크가 막혀도 훈련을 끝까지 하고 다시 도전할 수 있다', async ({ page }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('x', 'NotAllowedError')) })
  await page.goto('#/speaking/drill/opinion')
  await page.getByRole('button', { name: '시작' }).click()
  await page.getByRole('button', { name: '준비 끝내기' }).click()
  await expect(page.getByText('녹음 없이 진행')).toBeVisible()
  await page.getByRole('button', { name: '답변 끝내기' }).click()
  await page.getByRole('button', { name: '이유가 약함' }).click()
  await page.getByRole('button', { name: '채점 저장' }).click()
  await page.getByRole('button', { name: '바로 한 번 더' }).click()
  await expect(page.getByRole('button', { name: '시작' })).toBeVisible()
  await page.goto('#/review')
  await expect(page.getByRole('button', { name: '말해 본 뒤 답 보기' })).toBeVisible()
})

test('마이크가 중간에 끊겨도 앞 녹음이 남고, 채점 전에 나가도 이어서 채점한다', async ({ page }) => {
  await page.addInitScript(() => {
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async (c) => {
      const stream = await real(c)
      Object.assign(window, { cut: () => stream.getTracks().forEach((t) => t.stop()) })
      return stream
    }
  })
  await page.goto('#/speaking/drill/respond')
  await page.getByRole('button', { name: '시작' }).click()
  for (const cut of [true, false, false]) {
    await expect(page.getByText('녹음 중')).toBeVisible({ timeout: 20_000 })
    await page.waitForTimeout(700)
    if (cut) await page.evaluate(() => (window as unknown as { cut: () => void }).cut())
    await page.waitForTimeout(200)
    await page.getByRole('button', { name: '답변 끝내기' }).click()
  }
  await expect(page.getByRole('heading', { name: /채점/ })).toBeVisible()
  await expect(page.locator('audio')).toHaveCount(3)
  await page.getByRole('button', { name: '내용이 맞고 매끄러움' }).first().click()
  await expect(page.getByRole('button', { name: '2문항 더 채점하기' })).toBeVisible()
  await page.waitForTimeout(500)
  await page.reload()
  await page.getByRole('button', { name: '이어서 채점' }).click()
  await expect(page.locator('audio')).toHaveCount(3)
  await expect(page.getByRole('button', { name: '2문항 더 채점하기' })).toBeVisible()
  await page.getByRole('group', { name: '내 답변은' }).nth(1).getByRole('button').nth(2).click()
  await page.getByRole('group', { name: '내 답변은' }).nth(2).getByRole('button').nth(2).click()
  await page.getByRole('button', { name: '채점 저장' }).click()
  await page.getByRole('button', { name: '바로 한 번 더' }).click()
  await expect(page.getByRole('button', { name: '시작', exact: true })).toBeVisible()
})

test('사진을 못 받으면 알리고 다시 받으며, 공부법 예제에도 사진이 나온다', async ({ page }) => {
  const photo = /\/assets\/.+\.webp/
  await page.route(photo, (route) => route.abort('internetdisconnected'))
  await page.goto('#/speaking/drill/picture')
  await page.getByRole('button', { name: '시작', exact: true }).click()
  await expect(page.getByText('사진을 받지 못했다.')).toBeVisible()
  await page.unroute(photo)
  await page.getByRole('button', { name: '사진 다시 받기' }).click()
  const shown = page.locator('img.photo')
  const drawn = () => shown.evaluate((el) => (el as HTMLImageElement).naturalWidth)
  await expect.poll(drawn).toBe(1200)
  await page.goto('#/speaking/guide/speak-picture')
  await page.getByRole('button', { name: /예제/ }).first().click()
  await expect.poll(drawn).toBe(1200)
  await expect(shown).toHaveAttribute('alt', /우체국/)
})
