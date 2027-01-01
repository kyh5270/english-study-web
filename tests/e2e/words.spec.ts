import { expect, test } from './base'

test('새 단어를 배우고 맞히면 단어장에 복습 날짜가 남고, 복습함에는 섞이지 않는다', async ({ page }) => {
  await page.goto('#/words/teps')
  await page.getByRole('button', { name: '하루 6개' }).click()
  await expect(page.getByText('새 단어 6개, 복습 0개')).toBeVisible()
  await page.getByRole('link', { name: '시작하기' }).click()
  const heading = page.getByRole('heading', { level: 1 })
  const meaning = new Map<string, string>()
  for (let i = 0; i < 40; i++) {
    await expect(heading).toHaveText(/새 단어|뜻 고르기|마쳤다/)
    const kind = await heading.textContent()
    if (kind?.includes('마쳤다')) break
    const term = (await page.locator('.term').textContent())!
    if (kind === '새 단어') {
      meaning.set(term, (await page.locator('.mean').textContent())!)
      await page.getByRole('button', { name: /외웠다/ }).click()
    } else {
      await page.getByRole('group', { name: '보기' }).getByRole('button', { name: meaning.get(term)! }).first().click()
      await expect(page.getByText('맞았다')).toBeVisible()
      await page.getByRole('button', { name: '다음', exact: true }).click()
    }
  }
  await expect(page.getByText('새 단어 6개를 배웠고, 6번 묻는 동안 6번 맞혔다.')).toBeVisible()
  await page.getByRole('link', { name: '단어장으로' }).click()
  await expect(page.getByRole('link', { name: '6개 더 하기' })).toBeVisible()
  await page.getByRole('button', { name: '모르는 것' }).click()
  await expect(page.locator('.entries li')).toHaveCount(6)
  await page.goto('#/review')
  await expect(page.getByText('지금 복습할 카드가 없다')).toBeVisible()
})

test('내 단어를 넣고 찾고 별표를 하면 다음 학습에 먼저 나온다', async ({ page }) => {
  await page.goto('#/words/talk')
  await page.getByText('내 단어 넣기').click()
  await page.getByLabel('영어', { exact: true }).fill('hang tight')
  await page.getByLabel('뜻', { exact: true }).fill('잠깐 기다리다')
  await page.getByRole('button', { name: '넣기', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('hang tight')
  await page.getByLabel('단어 찾기').fill('잠깐 기다리다')
  await expect(page.locator('.entries li')).toHaveCount(1)
  await page.getByRole('button', { name: '별표' }).last().click()
  await page.getByRole('link', { name: '시작하기' }).click()
  await expect(page.locator('.term')).toHaveText('hang tight')
})

test('개별 단어는 주제로 고를 수 있고 품사, 해석, 함께 쓰는 말이 보인다', async ({ page }) => {
  await page.goto('#/words/writing')
  await page.getByRole('group', { name: '주제' }).getByRole('button', { name: '메일' }).click()
  await page.getByLabel('단어 찾기').fill('unforeseen')
  await expect(page.locator('.entries li')).toHaveCount(1)
  const detail = page.getByRole('complementary', { name: '고른 단어' })
  await expect(detail).toContainText('형용사')
  await expect(detail).toContainText('예기치 못한 사정으로 워크숍이 취소되었습니다.')
  await expect(detail).toContainText('unforeseen circumstances')
})

test('끊어 읽기 표시를 끄면 다시 열어도 꺼져 있다', async ({ page }) => {
  await page.goto('#/words/talk')
  await page.getByLabel('단어 찾기').fill('bandwidth')
  await page.locator('.entries li button').first().click()
  const card = page.getByRole('complementary', { name: '고른 단어' })
  await expect(card.locator('.slash').first()).toBeVisible()
  await card.getByRole('button', { name: '끊어 읽기' }).click()
  await expect(card.locator('.slash')).toHaveCount(0)
  await page.reload()
  await page.getByLabel('단어 찾기').fill('bandwidth')
  await page.locator('.entries li button').first().click()
  await expect(card.getByRole('button', { name: '끊어 읽기' })).toHaveAttribute('aria-pressed', 'false')
  await expect(card.locator('.slash')).toHaveCount(0)
})

test('예문을 읽는 동안 읽는 낱말에 형광 표시가 따라가고 끝나면 사라진다', async ({ page }) => {
  await page.route('**/voice/**', (route) => route.fulfill({ path: 'public/voice/silent.mp3', contentType: 'audio/mpeg' }))
  await page.addInitScript(() => {
    Object.defineProperty(HTMLMediaElement.prototype, 'duration', { get: () => 1.24 })
    let from = 0
    Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', { get: () => (performance.now() - from) / 1000 })
    HTMLMediaElement.prototype.play = function () { from = performance.now(); setTimeout(() => this.dispatchEvent(new Event('playing')), 0); setTimeout(() => this.dispatchEvent(new Event('ended')), 1300); return Promise.resolve() }
    Object.assign(window, { seen: [] })
    new MutationObserver(() => { const now = document.querySelector('.lit')?.textContent; const seen = (window as unknown as { seen: string[] }).seen; if (now && seen.at(-1) !== now) seen.push(now) }).observe(document, { subtree: true, childList: true, characterData: true })
  })
  await page.goto('#/words/talk')
  const card = page.getByRole('complementary', { name: '고른 단어' })
  await card.getByRole('button', { name: '예문 듣기' }).click()
  await expect(card.locator('.lit')).toBeVisible()
  await expect(card.locator('.lit')).toHaveCount(0)
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen)
  expect(seen.length).toBeGreaterThan(3)
  expect(new Set(seen).size).toBeGreaterThan(3)
})
