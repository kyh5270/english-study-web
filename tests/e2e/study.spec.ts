import { readFileSync } from 'node:fs'
import { expect, openLock, test } from './base'

const DRAFT = 'Dear Ms Carter, I am sorry but I have to move our meeting on Tuesday because of report to director.'
const REPLY = JSON.stringify({ summary: '뜻이 잘 통한다', corrections: [{ original: 'because of report to director', better: 'because I have to report to the director', why: '이유는 절로 쓴다' }], upgraded: 'Dear Ms. Carter, ...', next: '관사 연습' })

test('작문 초안이 새로 고침 뒤에도 남고, 깨진 AI 답을 거른 뒤 고친 표현을 복습함에 담는다', async ({ page }) => {
  await page.goto('#/writing/email-01')
  await expect(page.getByRole('heading', { name: '예시' })).toHaveCount(0)
  await page.getByLabel('초안').fill(DRAFT)
  await page.reload()
  await expect(page.getByLabel('초안')).toHaveValue(DRAFT)
  await page.getByRole('button', { name: '초안 끝내고 예시 보기' }).click()
  await expect(page.getByRole('heading', { name: '예시' })).toBeVisible()
  await page.getByText('ChatGPT나 Claude에게 피드백 받기').click()
  await page.getByLabel('AI 답변 붙여 넣기').fill('{"summary": ')
  await page.getByRole('button', { name: '답변 읽기' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByLabel('AI 답변 붙여 넣기').fill('```json\n' + REPLY + '\n```')
  await page.getByRole('button', { name: '답변 읽기' }).click()
  await expect(page.getByText('뜻이 잘 통한다')).toBeVisible()
  await page.getByLabel('고쳐 쓰기').fill(DRAFT.replace('because of report to director', 'because I have to report to the director'))
  await page.getByRole('button', { name: '수정 끝내기' }).click()
  await expect(page.locator('ins').first()).toBeVisible()
  await page.goto('#/review')
  await expect(page.getByText('고쳐 쓰기: because of report to director')).toBeVisible()
})

test('회화 한 장면을 녹음하며 끝내고 막힌 문장만 복습함에 들어간다', async ({ page }) => {
  await page.goto('#/talk/work-01')
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: '내 차례' }).click()
    await expect(page.getByRole('button', { name: '바로 나왔다' })).toHaveCount(0)
    await page.getByRole('button', { name: '녹음하며 말하기' }).click()
    await expect(page.getByText('녹음 중')).toBeVisible()
    await page.waitForTimeout(300)
    await page.getByRole('button', { name: '말하기 끝' }).click()
    await expect(page.getByRole('button', { name: '내 답변 재생' })).toBeVisible()
    await page.getByRole('button', { name: i === 0 ? '막혔다' : '바로 나왔다' }).click()
  }
  await expect(page.getByText('바로 나오지 않은 1문장을 복습함에 담았다.')).toBeVisible()
})

test('백업을 저장하고 다른 브라우저에서 불러오면 기록이 이어진다', async ({ page, browser }) => {
  await page.goto('#/teps/drill/V1')
  await page.getByRole('group', { name: '보기' }).getByRole('button').first().click()
  await page.getByRole('button', { name: '정답 확인' }).click()
  await page.goto('#/settings')
  await page.getByLabel('TEPS', { exact: true }).fill('2027-06-13')
  const waiting = page.waitForEvent('download')
  await page.getByRole('button', { name: '백업 저장' }).click()
  const file = await (await waiting).path()
  expect(JSON.parse(readFileSync(file, 'utf8')).attempts).toHaveLength(1)
  const other = await (await browser.newContext({ baseURL: 'http://localhost:4173/english-study-web/' })).newPage()
  await openLock(other)
  await other.goto('#/settings')
  await other.getByLabel('백업 불러오기').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await other.getByRole('button', { name: '바꾸기' }).click()
  await expect(other.getByText(/백업 파일이 아니거나/)).toBeVisible()
  await other.getByLabel('백업 불러오기').setInputFiles(file)
  await other.getByRole('button', { name: '바꾸기' }).click()
  await expect(other.getByText('학습 기록 1개')).toBeVisible()
  await expect(other.getByLabel('TEPS', { exact: true })).toHaveValue('2027-06-13')
})

test('한 번 연 뒤에는 인터넷이 없어도 모든 영역이 열린다', async ({ page, context }) => {
  await page.goto('')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.reload()
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
  await context.setOffline(true)
  await page.reload()
  for (const [path, name] of [['speaking/drill/picture', '사진 묘사'], ['teps/drill/R1', '빈칸'], ['talk', '회화'], ['writing', '작문'], ['records', '기록'], ['settings', '설정']] as const) {
    await page.goto(`#/${path}`)
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  }
})

for (const seed of [7, 19, 42]) {
  test(`무작위로 눌러도 빈 화면이나 오류가 없다 (${seed})`, async ({ page }) => {
    let state = seed
    const random = (n: number) => { state = (state * 48271) % 2147483647; return state % n }
    await page.goto('')
    for (let i = 0; i < 70; i++) {
      const targets = page.locator('main button:enabled:visible, main a:visible, main summary:visible, header a:visible')
      const count = await targets.count()
      if (i % 12 === 11) await page.goBack().catch(() => null)
      else if (count) await targets.nth(random(count)).click({ timeout: 1000 }).catch(() => null)
      await expect(page.locator('main')).not.toBeEmpty()
      await expect(page.getByText('화면을 열지 못했다')).toHaveCount(0)
    }
  })
}

test('끝낸 작문을 다시 열어도 글이 남고, 다시 쓰면 옛 글을 따로 보관한다', async ({ page }) => {
  await page.goto('#/writing/daily-01')
  await page.getByLabel('초안').fill('one two three four five six seven eight nine ten eleven')
  await page.getByRole('button', { name: '초안 끝내고 예시 보기' }).click()
  await page.getByRole('button', { name: '수정 끝내기' }).click()
  await expect(page.getByRole('heading', { name: '무엇이 달라졌나' })).toBeVisible()
  await page.goto('#/writing')
  await expect(page.getByRole('heading', { name: '작문', exact: true })).toBeVisible()
  await page.goto('#/writing/daily-01')
  await expect(page.getByRole('heading', { name: /에 고친 글/ })).toBeVisible()
  await page.getByRole('button', { name: '예시 가리고 다시 쓰기' }).click()
  await page.getByLabel('초안').fill('new')
  await expect(page.getByRole('heading', { name: '예시' })).toHaveCount(0)
  const kept = await page.evaluate(() => new Promise<string[]>((resolve) => {
    const open = indexedDB.open('english-study')
    open.onsuccess = () => {
      const all = open.result.transaction('drafts').objectStore('drafts').getAll()
      all.onsuccess = () => resolve((all.result as { first: string }[]).map((d) => d.first).sort())
    }
  }))
  expect(kept).toEqual(['new', 'one two three four five six seven eight nine ten eleven'])
})
