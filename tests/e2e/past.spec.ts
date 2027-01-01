import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, painted, test } from './base'

const clean = async (page: Page) => {
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
}
async function seed(page: Page, rows: { attempts: object[]; sessions?: object[] }) {
  await page.evaluate(async ({ attempts, sessions = [] }) => {
    const name = (await indexedDB.databases()).find((d) => d.name?.includes('study'))!.name!
    const db = await new Promise<IDBDatabase>((done) => { const r = indexedDB.open(name); r.onsuccess = () => done(r.result) })
    const put = db.transaction(['attempts', 'sessions'], 'readwrite')
    attempts.forEach((a) => put.objectStore('attempts').add(a))
    sessions.forEach((s) => put.objectStore('sessions').put(s))
    await new Promise((done, fail) => { put.oncomplete = done; put.onabort = () => fail(put.error) })
    db.close()
  }, rows)
  await page.reload({ waitUntil: 'domcontentloaded' })
}
const said = (unitId: string, part: string, question: number, at: number, score: number) => ({ track: 'speaking', part, unitId, question, score, at, seconds: 15, tag: '', mode: 'drill', day: '2027-01-01' })

test('텝스에서 했던 문제를 골라 다시 풀고, 틀린 문제만 이어서 푼다', async ({ page }) => {
  await page.goto('#/teps/again')
  await expect(page.getByText('아직 푼 문제가 없다')).toBeVisible()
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
  await page.goto('#/teps')
  await page.getByRole('link', { name: '했던 문제 다시 풀기' }).click()
  await expect(page.getByText(`10문제, ${10 - wrong}개 맞음`)).toBeVisible()
  await clean(page)
  await page.getByRole('button', { name: '틀린 것' }).click()
  await expect(page.locator('.past li')).toHaveCount(wrong)
  await page.getByRole('button', { name: '청해' }).click()
  await expect(page.getByText('이 영역은 아직 풀지 않았다.')).toBeVisible()
  await page.getByRole('button', { name: '문법' }).click()
  await page.locator('.past a').first().click()
  await expect(page.getByText('1 / 1')).toBeVisible()
  await page.getByRole('link', { name: '나가기' }).click()
  await page.getByRole('link', { name: '틀린 문제만 다시 풀기' }).click()
  await expect(page.getByText(`1 / ${wrong}`)).toBeVisible()
  /** 한 문제를 맞히면 틀린 문제에서 빠진다. */
  let right = 0
  for (let i = 0; i < wrong; i++) {
    await expect(page.getByText(`${i + 1} / ${wrong}`)).toBeVisible()
    await page.getByRole('group', { name: '보기' }).getByRole('button').nth(1).click()
    await page.getByRole('button', { name: '정답 확인' }).click()
    const status = page.getByRole('heading', { name: /^(맞았다|정답은 [A-D])$/ })
    await expect(status).toBeVisible()
    if ((await status.textContent()) === '맞았다') right++
    await page.getByRole('button', { name: '다음', exact: true }).click()
  }
  await expect(page.getByRole('button', { name: `남은 틀린 문제 ${wrong - right}개 풀기` })).toBeVisible()
  await page.getByRole('button', { name: /남은 틀린 문제/ }).click()
  await expect(page.getByText(`1 / ${wrong - right}`)).toBeVisible()
})
test('토스에서 했던 문제의 지난 답을 보고 다시 푼다', async ({ page }) => {
  await page.goto('#/speaking')
  await expect(page.getByRole('heading', { name: '파트 훈련' })).toBeVisible()
  const ai = { summary: '까닭이 분명하다.', corrections: [{ original: 'I go', better: 'I went', why: '지난 일이다.' }], upgraded: 'I went there.', next: '연습', scores: { content: { points: 15, why: '답했다.' }, language: { points: 11, why: '시제' } } }
  await seed(page, {
    attempts: [0, 1, 2].map((q) => said('respond-01', 'respond', q, 1000, 1)).concat(said('opinion-01', 'opinion', 0, 2000, 0.4), said('opinion-01', 'opinion', 0, 1500, 0.2)),
    sessions: [{ id: 'speaking-last:opinion-01:0', data: { at: 2000, take: null, mark: { total: 52, max: 100 }, ai: { at: 2000, again: false, text: 'I go there.', feedback: ai } }, at: 2000 }],
  })
  await page.getByRole('link', { name: '했던 문제 다시 풀기' }).click()
  await expect(page.locator('.past li')).toHaveCount(2)
  await expect(page.locator('.past li').first()).toContainText('2번 풀었다')
  await page.getByRole('button', { name: '점수 낮은 것' }).click()
  await expect(page.locator('.past li').first()).toContainText('52 / 100')
  await page.getByRole('button', { name: '사진' }).click()
  await expect(page.getByText('이 파트는 아직 풀지 않았다.')).toBeVisible()
  await page.getByRole('button', { name: '의견' }).click()
  await clean(page)
  await page.locator('.past a').first().click()
  await expect(page.getByText('이 기기에는 녹음이 없다.')).toBeVisible()
  await page.getByText('AI 피드백 보기').click()
  await expect(page.getByText('I went there.')).toBeVisible()
  await clean(page)
  await page.getByRole('link', { name: '나가기' }).click()
  /** 고르던 자리로 돌아온다. */
  await expect(page.getByRole('button', { name: '의견' })).toHaveAttribute('aria-pressed', 'true')
  await page.locator('.past a').first().click()
  await expect(page.getByText('지난번에 한 답')).toBeVisible()
  const title = await page.getByRole('heading', { level: 1 }).textContent()
  await page.getByRole('link', { name: '다시 풀기' }).click()
  await expect(page.getByRole('button', { name: '시작' })).toBeVisible()
  await page.getByRole('link', { name: '나가기' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title!)
})
