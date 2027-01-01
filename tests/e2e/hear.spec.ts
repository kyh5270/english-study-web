import { existsSync, readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import type { SpeakingUnit } from '../../src/domain/content'
import { sampleText } from '../../src/domain/timeline'
import { voicePath } from '../../src/domain/voice'
import { expect, test } from './base'

/** 음성 저장소를 옆에 내려받아 두었으면 그 파일을, 아니면 공개된 파일을 쓴다. 엔진과 모델은 언제나 진짜다. */
const NEAR = '../english-study-voice/'
const LIVE = 'https://kyh5270.github.io/english-study-voice/'
const got = new Map<string, Promise<Buffer>>()
const file = (path: string) => {
  const from = async () => {
    if (existsSync(NEAR + path)) return readFileSync(NEAR + path)
    const answer = await fetch(LIVE + path)
    if (!answer.ok) throw new Error(`${path} ${answer.status}`)
    return Buffer.from(await answer.arrayBuffer())
  }
  const body = got.get(path) ?? from()
  got.set(path, body)
  return body
}
const serve = (page: Page) => page.route(/\/english-study-voice\//, async (route) => {
  const path = new URL(route.request().url()).pathname.replace('/english-study-voice/', '')
  await route.fulfill({ body: await file(path), contentType: path.endsWith('.wasm') ? 'application/wasm' : path.endsWith('.mp3') ? 'audio/mpeg' : 'application/gzip' })
})
/** 앱이 읽는 순서대로 찾아야 훈련이 처음 내는 문항과 같다. */
const FILES = ['read', 'picture', 'respond', 'info', 'bank', 'opinion']
const unitOf = (part: string) => FILES.flatMap((f) => JSON.parse(readFileSync(`content/speaking/${f}.json`, 'utf8')) as SpeakingUnit[]).find((u) => u.part === part && u.mock === null)!
/** 마이크 대신 예시 녹음을 내 답변으로 넣고 채점 화면을 연다. 가짜 마이크가 없는 사파리 엔진에서도 볼 수 있다. */
async function answered(page: Page, unit: SpeakingUnit, text = sampleText(unit, 0)) {
  /** 시험용 사파리는 비공개 창이라 저장소에 Blob을 담지 못한다. 바이트로 담고 꺼낼 때 Blob으로 바꾼다. */
  await page.addInitScript(() => {
    const own = Object.getOwnPropertyDescriptor(IDBRequest.prototype, 'result')!
    const turn = (row: unknown) => { const r = row as { blob?: unknown } | undefined; if (r?.blob instanceof ArrayBuffer) r.blob = new Blob([r.blob], { type: 'audio/mpeg' }) }
    Object.defineProperty(IDBRequest.prototype, 'result', { ...own, get(this: IDBRequest) {
      const v: unknown = own.get!.call(this)
      if (Array.isArray(v)) v.forEach(turn)
      else if (v instanceof IDBCursorWithValue) turn(v.value)
      else if (v && typeof v === 'object') turn(v)
      return v
    } })
  })
  const sound = readFileSync(`public/${voicePath({ who: 'W', text }, 'us')}`).toString('base64')
  await page.goto('about:blank')
  await page.goto('#/speaking')
  await expect(page.getByRole('heading', { name: '파트 훈련' })).toBeVisible()
  await page.evaluate(async ({ id, base64 }) => {
    const blob = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer
    const name = (await indexedDB.databases()).find((d) => d.name?.includes('study'))!.name!
    const db = await new Promise<IDBDatabase>((done) => { const r = indexedDB.open(name); r.onsuccess = () => done(r.result) })
    const put = db.transaction(['recordings', 'sessions'], 'readwrite')
    const at = Date.now()
    put.objectStore('recordings').put({ unitId: id, question: 0, blob, seconds: 20, peaks: [], at })
    put.objectStore('sessions').put({ id: `speaking-score:${id}`, data: { startedAt: at - 1000, scores: {} }, at })
    await new Promise((done, fail) => { put.oncomplete = done; put.onabort = () => fail(put.error) })
    db.close()
  }, { id: unit.id, base64: sound })
  await page.goto(`#/speaking/drill/${unit.part}`)
  await page.getByRole('button', { name: '이어서 채점' }).click()
}
const clean = async (page: Page) => {
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
}

test.use({ serviceWorkers: 'block' })
test.setTimeout(120_000)
test('내 답변을 기기 안에서 글로 옮기고 피드백 요청문까지 잇는다', async ({ page }) => {
  await serve(page)
  const unit = unitOf('opinion')
  await answered(page, unit)
  await expect(page.getByText('처음 한 번 36MB')).toBeVisible()
  await page.getByRole('button', { name: '내 답변 글로 보기' }).click()
  const said = page.getByRole('region', { name: '내가 한 말' })
  await expect(said).toBeVisible({ timeout: 90_000 })
  const letters = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, '').split(/\s+/)
  const want = letters(sampleText(unit, 0))
  const got = new Set(letters(await said.locator('.said').innerText()))
  expect(want.filter((w) => got.has(w)).length / want.length).toBeGreaterThan(0.95)
  await clean(page)
  await said.locator('.said span span').nth(5).click()
  await expect(said.locator('.lit')).toBeVisible()
  await said.getByRole('button', { name: '고치고 피드백 받기' }).click()
  await expect(page.getByRole('textbox', { name: /^내가 한 말/ })).toHaveValue(/\w+ \w+/)
  await expect(page.getByText('말한 내용을 적고 고치기')).toBeInViewport()
  await expect(page.getByRole('button', { name: '요청문 복사' })).toBeEnabled()
  const box = page.getByRole('textbox', { name: /^내가 한 말/ })
  await box.fill('I wrote this myself.')
  await said.getByRole('button', { name: '고치고 피드백 받기' }).click()
  await expect(box).toHaveValue('I wrote this myself.')
  await page.getByRole('button', { name: '글로 옮긴 말로 바꾸기' }).click()
  await expect(box).not.toHaveValue('I wrote this myself.')
  await clean(page)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: '이어서 채점' }).click()
  await expect(page.getByRole('button', { name: '내 답변 글로 보기' })).toBeVisible()
  await expect(page.getByText('처음 한 번 36MB')).toHaveCount(0)
  await page.getByRole('button', { name: /내 답변 지우기$/ }).click()
  await clean(page)
  await page.getByRole('button', { name: '지우기', exact: true }).click()
  await expect(page.getByText('녹음을 지웠다.')).toBeVisible()
  await expect(page.getByRole('button', { name: '내 답변 글로 보기' })).toHaveCount(0)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: '이어서 채점' }).click()
  await expect(page.getByText('녹음이 없다.')).toBeVisible()
})
test('지문 읽기는 지문과 견주고, 받지 못하면 다시 받을 수 있다', async ({ page }) => {
  await serve(page)
  const broken = /\/hear\/1\/en/
  await page.route(broken, (route) => route.abort('internetdisconnected'))
  const unit = unitOf('read')
  await answered(page, unit, sampleText(unitOf('opinion'), 0))
  await page.getByRole('button', { name: '내 답변 글로 보기' }).click()
  await expect(page.getByRole('alert')).toContainText('다 받지 못했다')
  await page.unroute(broken)
  await page.getByRole('button', { name: '내 답변 글로 보기' }).click()
  const pair = page.getByRole('region', { name: '지문과 견주기' })
  await expect(pair.getByRole('heading', { name: /다르게 들린 \d+곳/ })).toBeVisible({ timeout: 90_000 })
  await clean(page)
  await pair.getByRole('button').first().click()
  await expect(pair.getByRole('button').first().locator('svg')).toBeVisible()
  await page.getByRole('button', { name: '내 답변 멈추기' }).or(page.getByRole('button', { name: /내 답변 재생/ })).first().click()
  await expect(pair.getByRole('button').first().locator('svg')).toHaveCount(0)
})
