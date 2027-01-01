import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, painted, test } from './base'

const clean = async (page: Page) => {
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
}
async function seed(page: Page, rows: { attempts: object[]; sessions?: object[]; drafts?: object[] }) {
  await page.evaluate(async ({ attempts, sessions = [], drafts = [] }) => {
    const name = (await indexedDB.databases()).find((d) => d.name?.includes('study'))!.name!
    const db = await new Promise<IDBDatabase>((done) => { const r = indexedDB.open(name); r.onsuccess = () => done(r.result) })
    const put = db.transaction(['attempts', 'sessions', 'drafts'], 'readwrite')
    attempts.forEach((a) => put.objectStore('attempts').add(a))
    drafts.forEach((d) => put.objectStore('drafts').put(d))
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

const DAY = Date.parse('2026-12-20T09:00:00')
const row = (track: string, part: string, unitId: string, question: number, score: number, at: number, day = '2026-12-20') => ({ track, part, unitId, question, score, at, seconds: 8, tag: '', mode: 'drill', day })
test('회화에서 했던 상황을 골라 막힌 문장만 다시 말한다', async ({ page }) => {
  await page.goto('#/talk')
  await expect(page.getByRole('link', { name: '했던 상황 다시 하기' })).toBeVisible()
  await seed(page, { attempts: [row('talk', 'daily', 'daily-01', 1, 1, DAY), row('talk', 'daily', 'daily-01', 3, 0, DAY + 9000), row('talk', 'daily', 'daily-01', 5, 0.5, DAY + 18_000), row('talk', 'daily', 'daily-01', 7, 1, DAY + 27_000), row('talk', 'work', 'work-01', 1, 1, DAY + 90_000)] })
  await page.getByRole('link', { name: '했던 상황 다시 하기' }).click()
  await expect(page.locator('.past li')).toHaveCount(2)
  await page.getByRole('button', { name: '일상' }).click()
  await expect(page.locator('.past li')).toContainText(['2 / 4'])
  await clean(page)
  await page.locator('.past a').first().click()
  await expect(page.getByText('막혔다', { exact: true })).toBeVisible()
  await expect(page.locator('.past-answers > li')).toHaveCount(4)
  await clean(page)
  await page.getByRole('link', { name: '바로 안 나온 2문장만 다시 말하기' }).click()
  await expect(page.getByRole('button', { name: '내 차례' }), '앞 대화에 가려지지 않는다').toBeInViewport()
  for (let i = 0; i < 2; i++) {
    await expect(page.getByRole('button', { name: '내 차례' })).toBeInViewport()
    await page.getByRole('button', { name: '내 차례' }).click()
    await page.getByRole('button', { name: '말했다, 예시 보기' }).click()
    await page.getByRole('button', { name: '바로 나왔다' }).click()
  }
  await expect(page.getByRole('heading', { name: '고른 문장을 마쳤다' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: '지난번에 한 말' }), '다 나온 뒤에는 대화를 처음부터 시작하지 않는다').toBeVisible()
  await page.goto('#/talk/again')
  await expect(page.locator('.past li').first()).toContainText('4 / 4')
  await page.locator('.past a').first().click()
  await expect(page.getByRole('link', { name: /바로 안 나온/ })).toHaveCount(0)
})
test('작문에서 지난 글을 읽고 예시를 가린 채 다시 쓴다', async ({ page }) => {
  await page.goto('#/writing')
  await expect(page.getByRole('link', { name: '했던 글 다시 쓰기' })).toBeVisible()
  await seed(page, {
    attempts: [row('writing', 'report', 'report-01', 0, 0.5, DAY + 20)],
    drafts: [{ taskId: 'report-01', first: 'I want change this.', revised: 'I would like to change this.', done: true, at: DAY }, { taskId: 'report-01@1000', first: 'Old one here.', revised: 'The very old one here.', done: true, at: 1000 }],
  })
  await page.getByRole('link', { name: '했던 글 다시 쓰기' }).click()
  await expect(page.locator('.past li')).toContainText(['2번 썼다'])
  await clean(page)
  await page.locator('.past a').first().click()
  await expect(page.locator('ins').filter({ hasText: 'like' }).first()).toBeVisible()
  await clean(page)
  await page.getByRole('group', { name: '쓴 날' }).getByRole('button').nth(1).click()
  await expect(page.getByText('very')).toBeVisible()
  await page.getByRole('link', { name: '예시 가리고 다시 쓰기' }).click()
  await expect(page.getByRole('textbox', { name: '초안' })).toHaveValue('')
  await expect(page.getByRole('heading', { name: '예시' })).toHaveCount(0)
  await page.getByRole('textbox', { name: '초안' }).fill('one two three four five six seven eight nine ten eleven')
  await page.getByRole('button', { name: '초안 끝내고 예시 보기' }).click()
  await page.getByRole('button', { name: '수정 끝내기' }).click()
  expect(await page.evaluate(() => new Promise<number>((resolve) => { const open = indexedDB.open('english-study'); open.onsuccess = () => { const all = open.result.transaction('drafts').objectStore('drafts').getAllKeys(); all.onsuccess = () => { open.result.close(); resolve(all.result.filter((k) => String(k).startsWith('report-01@')).length) } } })), '끝낸 글은 바로 따로 남는다').toBe(3)
  await page.getByRole('link', { name: '했던 글' }).click()
  await expect(page.locator('.past li')).toContainText(['3번 썼다'])
})
test('단어에서 틀린 것만, 날짜별로, 하나만 다시 맞힌다', async ({ page }) => {
  await page.goto('#/words/talk')
  await page.locator('.entries').waitFor()
  const ids = (await page.locator('.entries strong').allTextContents()).slice(0, 3).map((en) => `word:${en.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()}`)
  await seed(page, { attempts: [row('talk', 'word', ids[0]!, 0, 0, DAY), row('talk', 'word', ids[0]!, 0, 1, DAY + 9000), row('talk', 'word', ids[1]!, 0, 1, DAY + 18_000), row('talk', 'word', ids[2]!, 0, 1, DAY - 86_400_000, '2026-12-19')] })
  await expect(page.getByText('3개를 했고, 틀린 단어가 1개 있다')).toBeVisible()
  await page.getByRole('link', { name: '했던 단어 다시 하기' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['2026년 12월 20일', '2026년 12월 19일'])
  await clean(page)
  const pass = async () => {
    const say = page.getByRole('button', { name: '말해 본 뒤 답 보기' })
    const options = page.getByRole('group', { name: '보기' })
    await expect(say.or(options)).toBeVisible()
    /** 정답을 모르므로 골라 보고, 틀리면 다시 나온 같은 단어를 이어서 맞힌다. */
    for (let i = 0; i < 30 && await page.getByText(/개 남음/).count(); i++) {
      if (await say.isVisible()) { await say.click(); await page.getByRole('button', { name: '맞음' }).click() }
      else { await options.getByRole('button').nth(i % 4).click(); await page.getByRole('button', { name: '다음', exact: true }).click() }
    }
    await expect(page.getByRole('heading', { name: '단어를 마쳤다' })).toBeVisible()
    await page.getByRole('link', { name: '했던 단어로' }).click()
    await expect(page.getByRole('heading', { level: 1, name: '했던 단어' })).toBeVisible()
  }
  await page.getByRole('link', { name: '틀린 단어만 다시 하기' }).click()
  await expect(page.getByText('1개 남음')).toBeVisible()
  await pass()
  await page.getByRole('link', { name: /12월 19일에 한 단어 1개 다시 하기/ }).click()
  await pass()
  await page.locator('.past a').first().click()
  await expect(page.getByRole('heading', { name: '지난 기록' })).toBeVisible()
  await clean(page)
  await page.getByRole('link', { name: '이 단어 다시 맞히기' }).click()
  await pass()
  await page.getByRole('button', { name: '텝스' }).click()
  await expect(page.getByText('아직 물어본 단어가 없다.')).toBeVisible()
})
