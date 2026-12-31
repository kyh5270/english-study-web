import { expect, painted, test } from './base'

test('키보드만으로 파트 훈련 10문항을 풀고 틀린 문항을 복습한다', async ({ page }) => {
  await page.goto('#/teps/drill/G2')
  await expect(page.getByRole('button', { name: '정답 확인' })).toBeVisible()
  await painted(page)
  let wrong = 0
  for (let i = 0; i < 10; i++) {
    await expect(page.getByText(`${i + 1} / 10`)).toBeVisible()
    await page.keyboard.press('1')
    await page.keyboard.press('Enter')
    const status = page.getByRole('heading', { name: /^(맞았다|정답은 [A-D])$/ })
    await expect(status).toBeVisible()
    if ((await status.textContent())?.startsWith('정답은')) wrong++
    await page.keyboard.press('Enter')
  }
  await expect(page.getByRole('heading', { name: '문장 문법을 끝냈다' })).toBeVisible()
  await expect(page.getByText(`10문항 중 ${10 - wrong}문항 맞았다`)).toBeAttached()
  await expect(page.locator('.marks .hit')).toHaveCount(10 - wrong)
  await expect(page.getByText(`틀린 ${wrong}문항은 복습함에 담았다.`)).toBeVisible()
  await page.goto('#/review')
  for (let i = 0; i < wrong; i++) {
    await expect(page.getByText(`${wrong - i}장 남음`)).toBeVisible()
    await page.keyboard.press('Space')
    await expect(page.getByRole('button', { name: /맞음/ })).toBeVisible()
    await page.keyboard.press('3')
  }
  await expect(page.getByRole('heading', { name: `${wrong}장을 복습했다` })).toBeVisible()
})

test('모의시험을 중단해도 답과 남은 시간이 이어지고, 시간이 끝나면 다음 영역으로 간다', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-04T09:00:00') })
  await page.goto('#/teps/mock/1')
  await page.getByRole('button', { name: '시작' }).click()
  await page.clock.runFor(1000)
  await page.getByRole('group', { name: '보기' }).getByRole('button').nth(1).click()
  await page.clock.fastForward(10 * 60_000)
  await page.getByRole('button', { name: '다음' }).click()
  await page.getByRole('link', { name: '저장하고 나가기' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'TEPS' })).toBeVisible()
  await page.clock.fastForward(60 * 60_000)
  await page.reload()
  await page.getByRole('link', { name: '모의 1 이어 풀기' }).click()
  await expect(page.getByText('남은 시간 30분')).toBeVisible()
  await page.getByRole('button', { name: '이어 풀기' }).click()
  await expect(page.getByText('2 / 40')).toBeVisible()
  await page.clock.fastForward(30 * 60_000)
  await expect(page.getByRole('heading', { name: /어휘·문법/ })).toBeVisible()
  await page.getByRole('button', { name: '이어 풀기' }).click()
  await expect(page.getByRole('timer')).toHaveText('25:00')
  await page.clock.fastForward(25 * 60_000 + 500)
  await expect(page.getByRole('heading', { name: /독해/ })).toBeVisible()
  await page.getByRole('button', { name: '이어 풀기' }).click()
  await page.clock.fastForward(40 * 60_000 + 500)
  await expect(page.getByRole('heading', { name: 'TEPS 모의 1 결과' })).toBeVisible()
  await expect(page.getByText(/^\d+ \/ 60$/)).toBeVisible()
  await page.goto('#/records')
  await expect(page.getByText(/135문항/)).toBeVisible()
})

/** 자동 저장은 5초마다 돌아서, 남은 시간이 5의 배수면 시험이 끝나는 순간과 겹친다. */
test('시간이 끝나는 순간 자동 저장이 겹쳐도 끝난 시험이 되살아나지 않는다', async ({ page }) => {
  await page.goto('#/teps')
  await expect(page.getByRole('heading', { level: 1, name: 'TEPS' })).toBeVisible()
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('english-study')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const work = open.result.transaction('sessions', 'readwrite')
      work.objectStore('sessions').put({ id: 'teps-1', data: { section: 2, at: 0, remaining: 10_000, answers: {}, spent: {} }, at: Date.now() })
      work.oncomplete = () => { open.result.close(); resolve() }
    }
  }))
  await page.reload()
  await page.getByRole('link', { name: '모의 1 이어 풀기' }).click()
  await page.getByRole('button', { name: '이어 풀기' }).click()
  await expect(page.getByRole('heading', { name: 'TEPS 모의 1 결과' })).toBeVisible({ timeout: 15_000 })
  await page.waitForTimeout(500)
  await page.goto('#/teps')
  await expect(page.getByRole('heading', { level: 1, name: 'TEPS' })).toBeVisible()
  await expect(page.getByRole('link', { name: '모의 1 이어 풀기' })).toHaveCount(0)
})

test('AI가 만든 새 문항을 검사해 받고, 새 문항부터 풀고, 백업에도 담는다', async ({ page }) => {
  const unit = (n: number, extra = {}) => ({ passage: `She has ____ in Busan since 201${n}.`, questions: [{ prompt: 'Choose the best answer for the blank.', options: ['live', 'lived', 'living', 'lives'], answer: 1, explain: '현재완료다.', tag: '시제' }], vocab: [], ...extra })
  await page.goto('#/teps/more/G2')
  const box = page.getByLabel('AI 답변 붙여 넣기')
  await box.fill(JSON.stringify([unit(1, { questions: [] })]))
  await page.getByRole('button', { name: '문항 검사하고 담기' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await box.fill('```json\n' + JSON.stringify([unit(1), unit(2)]) + '\n```')
  await page.getByRole('button', { name: '문항 검사하고 담기' }).click()
  await expect(page.getByText('새 문항 2개를 담았다.')).toBeVisible()
  await box.fill(JSON.stringify([unit(1)]))
  await page.getByRole('button', { name: '문항 검사하고 담기' }).click()
  await expect(page.getByText('이미 있는 문항이다.')).toBeVisible()
  await page.reload()
  await page.goto('#/teps/drill/G2')
  await expect(page.getByText('She has ____ in Busan since 2011.')).toBeVisible()
})
