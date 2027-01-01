import { expect, test } from './base'
import type { Page } from '@playwright/test'
import { newCard } from '../../src/domain/srs'

const rows = (page: Page, table: string) => page.evaluate((name) => new Promise<number>((done) => {
  const open = indexedDB.open('english-study')
  open.onsuccess = () => {
    const count = open.result.transaction(name).objectStore(name).count()
    count.onsuccess = () => { done(count.result); open.result.close() }
  }
}), table)
const slowMic = (page: Page) => page.addInitScript(() => {
  const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
  navigator.mediaDevices.getUserMedia = async (c) => {
    await new Promise((r) => { setTimeout(r, 600) })
    const stream = await real(c)
    Object.assign(window, { mic: stream })
    return stream
  }
})

test('저장 단추를 두 번 빠르게 눌러도 기록은 하나다', async ({ page }) => {
  await page.goto('#/talk/daily-01')
  await page.getByRole('button', { name: '내 차례' }).click()
  await page.getByRole('button', { name: '말했다, 예시 보기' }).click()
  await page.getByRole('button', { name: '막혔다' }).dblclick()
  await expect.poll(() => rows(page, 'attempts')).toBe(1)
  await page.goto('#/review')
  await page.getByRole('button', { name: '말해 본 뒤 답 보기' }).click()
  await page.getByRole('button', { name: /맞음/ }).dblclick()
  await expect(page.getByRole('heading', { name: '1장을 복습했다' })).toBeVisible()
  expect(await rows(page, 'attempts')).toBe(2)
  await page.goto('#/talk')
  await expect(page.getByText(/중 0개 해 봄/)).toBeVisible()
})

test('마이크를 묻는 사이에 나가면 마이크가 꺼진다', async ({ page }) => {
  await slowMic(page)
  await page.goto('#/speaking/drill/read')
  await page.getByRole('button', { name: '시작' }).click()
  await page.evaluate(() => { window.location.hash = '#/' })
  await expect.poll(() => page.evaluate(() => (window as unknown as { mic?: MediaStream }).mic?.getTracks().every((t) => t.readyState === 'ended'))).toBe(true)
})

test('모의시험을 중간에 그만둬도 녹음한 답을 채점하고, 모의 점수로 세지 않는다', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-04T09:00:00') })
  await page.goto('#/speaking/mock/1')
  await page.getByRole('button', { name: '시작' }).click()
  await expect(page.getByRole('heading', { name: '준비' })).toBeVisible()
  await page.clock.fastForward(46_000)
  await expect(page.getByText('녹음 중')).toBeVisible()
  await page.waitForTimeout(500)
  await page.clock.fastForward(46_000)
  await expect(page.getByText('2 / 11번')).toBeVisible()
  await page.getByRole('button', { name: '그만두기' }).click()
  await page.getByRole('link', { name: '끝내고 나가기' }).click()
  await page.getByRole('link', { name: '모의 1' }).click()
  await page.getByRole('button', { name: '이어서 채점' }).click()
  await expect(page.getByText(/녹음한 1문항만 채점하고/)).toBeVisible()
  await page.getByRole('group', { name: '내 답변은' }).getByRole('button').nth(2).click()
  await page.getByRole('button', { name: '채점 저장' }).click()
  await expect(page.getByText('저장했다.')).toBeVisible()
  await page.goto('#/records')
  await expect(page.getByRole('heading', { name: '출발점 재기' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '모의시험' })).toHaveCount(0)
})

test('복습에서 떠올린 카드는 어려웠어도 오늘 다시 나오지 않고, 모른 카드는 10분 뒤에 눌러야 이어진다', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-04T09:00:00') })
  const answer = async (grade: RegExp) => { await page.getByRole('button', { name: '말해 본 뒤 답 보기' }).click(); await page.getByRole('button', { name: grade }).click() }
  await page.goto('#/talk/daily-01')
  await page.getByRole('button', { name: '내 차례' }).click()
  await page.getByRole('button', { name: '말했다, 예시 보기' }).click()
  await page.getByRole('button', { name: '막혔다' }).click()
  await expect.poll(() => rows(page, 'cards')).toBe(1)
  await page.goto('#/review')
  await answer(/모름/)
  const done = page.getByRole('heading', { name: '1장을 복습했다' })
  await expect(done).toBeVisible()
  await expect(page.getByText('모른 카드는 10분 뒤에 한 번 더 묻는다.')).toBeVisible()
  await page.clock.fastForward('11:00')
  const more = page.getByRole('button', { name: '1장 이어서 복습' })
  await expect(more).toBeVisible()
  await expect(done).toBeVisible()
  await more.click()
  await answer(/어려움/)
  await expect(page.getByRole('heading', { name: '2장을 복습했다' })).toBeVisible()
  await expect(page.getByText(/다음 카드는/)).toBeVisible()
  await expect(page.getByText(/모른 카드는/)).toHaveCount(0)
  await page.clock.fastForward('12:00:00')
  await page.reload()
  await expect(page.getByRole('heading', { name: '지금 복습할 카드가 없다' })).toBeVisible()
})

async function seed(page: Page, count: number) {
  await page.goto('#/review')
  await expect(page.getByRole('heading', { name: '지금 복습할 카드가 없다' })).toBeVisible()
  const cards = Array.from({ length: count }, (_, i) => newCard({ id: `talk:test:${i}번`, source: 'talk', front: `뜻 ${i}`, back: `Card ${i}`, note: '' }, new Date(Date.now() - 60_000)))
  await page.evaluate((list) => new Promise<void>((done) => {
    const open = indexedDB.open('english-study')
    open.onsuccess = () => {
      const tx = open.result.transaction('cards', 'readwrite')
      for (const card of list) tx.objectStore('cards').put(card)
      tx.oncomplete = () => { open.result.close(); done() }
    }
  }), cards)
}
test('목록을 다시 읽기 전에 잇달아 채점해도 카드마다 한 번만 채점된다', async ({ page }) => {
  await seed(page, 12)
  await page.reload()
  await expect(page.getByRole('button', { name: '말해 본 뒤 답 보기' })).toBeVisible()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 })
  await page.evaluate(() => new Promise<void>((done) => {
    const timer = setInterval(() => {
      const main = document.querySelector('#main, main')!
      if (main.querySelector('.finish')) { clearInterval(timer); done(); return }
      (main.querySelectorAll<HTMLButtonElement>('.grades .btn')[2] ?? main.querySelector<HTMLButtonElement>('.dock .btn.main'))?.click()
    }, 60)
  }))
  await expect(page.getByRole('heading', { name: '12장을 복습했다' })).toBeVisible()
  expect(await rows(page, 'attempts')).toBe(12)
})

test('짧은 복습은 8장에서 멈추고, 이어서 복습을 누르면 나머지가 나온다', async ({ page }) => {
  await seed(page, 10)
  await page.goto('#/review/short')
  for (let i = 0; i < 8; i++) { await page.getByRole('button', { name: '말해 본 뒤 답 보기' }).click(); await page.getByRole('button', { name: /맞음/ }).click() }
  await expect(page.getByRole('heading', { name: '8장을 복습했다' })).toBeVisible()
  await page.getByRole('button', { name: '2장 이어서 복습' }).click()
  await expect(page.getByRole('button', { name: '말해 본 뒤 답 보기' })).toBeVisible()
})

test('정보 활용 복습 카드에는 표가 함께 나온다', async ({ page }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('x', 'NotAllowedError')) })
  await page.goto('#/speaking/drill/info')
  await page.getByRole('button', { name: '시작' }).click()
  const heading = page.locator('.run h2').first()
  const table = (await heading.textContent())!
  await page.getByRole('button', { name: '준비 끝내기' }).click()
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: '답변 끝내기' }).click({ timeout: 20_000 })
  for (const group of await page.getByRole('group', { name: '내 답변은' }).all()) await group.getByRole('button').first().click()
  await page.getByRole('button', { name: '채점 저장' }).click()
  await expect(page.getByText('저장했다.')).toBeVisible()
  await page.goto('#/review')
  await expect(page.locator('.flash')).toContainText(table)
})

test.describe('청해', () => {
  test.use({ voice: true })
  test('듣기 훈련은 보기를 글로 먼저 보여 주지 않고, 틀린 것은 소리로 다시 묻는다', async ({ page }) => {
    await page.goto('#/teps/drill/L1/short')
    await page.getByRole('button', { name: '시작' }).click()
    const options = page.getByRole('group', { name: '보기' })
    await expect(page.getByRole('heading', { name: '듣고 답을 고른다' })).toBeVisible()
    await expect(options.locator('.en').first()).toHaveText('보기 A')
    for (let i = 0; i < 3; i++) {
      await options.getByRole('button').first().click()
      await page.getByRole('button', { name: '정답 확인' }).click()
      await expect(options.locator('.en').first()).not.toHaveText('보기 A')
      await page.getByRole('button', { name: '다음', exact: true }).click()
    }
    const right = await page.locator('.marks .hit').count()
    test.skip(right === 3, '세 문항이 모두 A라 틀린 것이 없다')
    await page.goto('#/review')
    await expect(page.getByRole('button', { name: '문제 듣기' })).toBeVisible()
    await expect(page.locator('.flash')).not.toContainText('A. ')
    await page.getByRole('button', { name: '답 보기' }).click()
    await expect(page.locator('.flash')).toContainText('A. ')
  })
})

test('오래된 녹음은 한 번 더 묻고 지운다', async ({ page }) => {
  await page.goto('#/records')
  await expect(page.getByRole('heading', { name: '기록' })).toBeVisible()
  await page.evaluate(() => new Promise<void>((done) => {
    const open = indexedDB.open('english-study')
    open.onsuccess = () => {
      const tx = open.result.transaction('recordings', 'readwrite')
      for (const days of [40, 1]) tx.objectStore('recordings').add({ unitId: 'x', question: 0, seconds: 3, peaks: [1], blob: new Blob(['x']), at: Date.now() - days * 86_400_000 })
      tx.oncomplete = () => { open.result.close(); done() }
    }
  }))
  await page.reload()
  await page.getByRole('button', { name: '30일 지난 녹음 1개 지우기' }).click()
  await page.getByRole('button', { name: '취소' }).click()
  expect(await rows(page, 'recordings')).toBe(2)
  await page.getByRole('button', { name: '30일 지난 녹음 1개 지우기' }).click()
  await page.getByRole('button', { name: '지우기', exact: true }).click()
  await expect(page.getByText('녹음 1개를 지웠다.')).toBeVisible()
  expect(await rows(page, 'recordings')).toBe(1)
  const one = page.getByRole('button', { name: /녹음 지우기$/ })
  await one.click()
  await page.getByRole('button', { name: '취소' }).click()
  expect(await rows(page, 'recordings')).toBe(1)
  await one.click()
  await page.getByRole('button', { name: '지우기', exact: true }).click()
  await expect(page.getByText('녹음을 지웠다.')).toBeVisible()
  expect(await rows(page, 'recordings')).toBe(0)
})

test('오래된 브라우저에 없는 묶기 기능 없이도 달력이 열린다', async ({ page }) => {
  await page.addInitScript(() => { Reflect.deleteProperty(Map, 'groupBy'); Reflect.deleteProperty(Object, 'groupBy') })
  await page.goto('#/calendar')
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('화면을 열지 못했다')
})

test('계획에서 다시 만난 작문 과제는 지난 글과 예시를 가리고 시작한다', async ({ page }) => {
  await page.goto('#/writing/email-01')
  const text = 'I am writing to let you know about the new schedule for us.'
  await page.getByLabel('초안').fill(text)
  await page.getByRole('button', { name: '초안 끝내고 예시 보기' }).click()
  await page.getByRole('button', { name: '수정 끝내기' }).click()
  await expect(page.getByRole('heading', { name: '무엇이 달라졌나' })).toBeVisible()
  await page.evaluate(() => new Promise<void>((done) => {
    const open = indexedDB.open('english-study')
    open.onsuccess = () => {
      const tx = open.result.transaction('drafts', 'readwrite')
      const store = tx.objectStore('drafts')
      for (let i = 2; i <= 22; i++) store.put({ taskId: `email-${String(i).padStart(2, '0')}`, first: 'a', revised: 'a', done: true, at: Date.now() + 1000 + i })
      tx.oncomplete = () => { open.result.close(); done() }
    }
  }))
  await page.goto('#/writing/next/email')
  await expect(page.getByLabel('초안')).toHaveValue('')
  await expect(page.getByRole('heading', { name: '예시' })).toHaveCount(0)
})

test('다른 창에서 고친 작문을 초안으로 덮어쓰지 않는다', async ({ page, context }) => {
  await page.goto('#/writing')
  const href = await page.locator('a.tile[href^="#/writing/"]').first().getAttribute('href')
  await page.goto(href!)
  await page.getByLabel('초안').fill('one two three four five six seven eight nine ten eleven')
  const other = await context.newPage()
  await other.goto(href!)
  await expect(other.getByLabel('초안')).toHaveValue(/eleven/)
  await other.getByRole('button', { name: '초안 끝내고 예시 보기' }).click()
  await other.getByLabel('고쳐 쓰기').fill('REVISED WORK here')
  await expect(page.getByLabel('고쳐 쓰기')).toHaveValue('REVISED WORK here')
})

test('계획에서 연 작문에 다른 과제의 글이 들어오지 않는다', async ({ page, context }) => {
  await page.goto('#/writing/next/email')
  const title = await page.getByRole('heading', { level: 1 }).innerText()
  const other = await context.newPage()
  await other.goto('#/writing/email-05')
  await expect(other.getByRole('heading', { level: 1 })).not.toHaveText(title)
  await other.getByLabel('초안').fill('this belongs to another task')
  await expect.poll(() => rows(other, 'drafts')).toBe(1)
  await page.getByLabel('초안').pressSequentially('mine')
  await expect(page.getByLabel('초안')).toHaveValue('mine')
  await expect.poll(() => rows(page, 'drafts')).toBe(2)
})

test('가리고 맞히기를 켜 둔 채 날이 바뀌면 새로 센다', async ({ page }) => {
  await page.clock.install({ time: new Date(2027, 0, 4, 22) })
  await page.goto('#/words/teps/cover')
  await page.getByRole('button', { name: '직접 쓰기' }).click()
  const fail = async () => { await page.getByRole('button', { name: '모르겠다' }).click(); await page.getByRole('button', { name: '다음', exact: true }).click() }
  await fail()
  await expect(page.locator('.cover .miss')).toHaveCount(1)
  await expect.poll(() => rows(page, 'attempts'), '첫 답이 저장된 뒤에 새로 연다').toBe(1)
  await page.reload()
  for (let i = 0; i < 10; i++) await fail()
  await expect.poll(() => rows(page, 'attempts')).toBe(11)
  await page.clock.setFixedTime(new Date(2027, 0, 5, 9))
  await page.getByRole('button', { name: '틀린 10개만 다시' }).click()
  await fail()
  await expect.poll(() => rows(page, 'attempts'), '다음 날은 다시 남긴다').toBe(12)
})
