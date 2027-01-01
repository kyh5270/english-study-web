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
  const mark = page.getByRole('region', { name: '내 점수' })
  await expect(mark.getByText('/ 60')).toBeVisible()
  await expect(mark.getByText('공식 점수가 아니다')).toBeVisible()
  await mark.getByRole('button', { name: 'AI 피드백 받고 100점 채우기' }).click()
  await expect(page.getByRole('textbox', { name: /^내가 한 말/ })).toHaveValue(/\w+ \w+/)
  await expect(page.getByText('말한 내용을 적고 피드백 받기')).toBeInViewport()
  await expect(page.getByRole('button', { name: '요청문 복사' })).toBeEnabled()
  const box = page.getByRole('textbox', { name: /^내가 한 말/ })
  await box.fill('I wrote this myself.')
  await said.getByRole('button', { name: '잘못 적힌 곳 고치기' }).click()
  await expect(box).toHaveValue('I wrote this myself.')
  await page.getByRole('button', { name: '글로 옮긴 말로 바꾸기' }).click()
  await expect(box).not.toHaveValue('I wrote this myself.')
  await clean(page)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: '이어서 채점' }).click()
  await expect(said).toBeVisible()
  await expect(mark.getByText('/ 60')).toBeVisible()
  await expect(box).toHaveValue(/\w+ \w+/)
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
test('AI 답을 넣으면 100점으로 채우고, 다시 말하면 견준다', async ({ page, browserName }) => {
  await serve(page)
  const unit = unitOf('respond')
  const words = sampleText(unit, 0)
  /** 크로뮴은 가짜 마이크의 소리를 진짜 녹음기로 녹음한다. 시험용 사파리와 파이어폭스는 그러지 못해 녹음기만 예시 녹음을 돌려주게 한다. */
  const voice = readFileSync(`public/${voicePath({ who: 'W', text: words }, 'us')}`).toString('base64')
  if (browserName !== 'chromium') await page.addInitScript((base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer
    class Recorder {
      state = 'inactive'
      mimeType = 'audio/mpeg'
      ondataavailable: ((e: { data: Blob }) => void) | null = null
      onstop: (() => void) | null = null
      start() { this.state = 'recording' }
      stop() { this.state = 'inactive'; queueMicrotask(() => { this.ondataavailable?.({ data: new Blob([bytes]) }); this.onstop?.() }) }
    }
    Object.defineProperty(window, 'MediaRecorder', { value: Recorder, configurable: true })
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => ({ active: true, getTracks: () => [] }) }, configurable: true })
    /** 비공개 창의 사파리는 Blob을 저장하지 못하므로 바이트로 바꿔 담는다. */
    const plain = (v: unknown) => ((v as { blob?: unknown } | null)?.blob instanceof Blob ? { ...(v as object), blob: bytes } : v)
    for (const name of ['add', 'put'] as const) {
      const own = IDBObjectStore.prototype[name]
      IDBObjectStore.prototype[name] = function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) { return key === undefined ? own.call(this, plain(value)) : own.call(this, plain(value), key) }
    }
  }, voice)
  else await page.addInitScript((base64) => {
    const media = { getUserMedia: async () => {
      const context = new AudioContext()
      const out = context.createMediaStreamDestination()
      const source = context.createBufferSource()
      source.buffer = await context.decodeAudioData(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer)
      source.connect(out)
      source.start(context.currentTime + 0.4)
      return out.stream
    } }
    Object.defineProperty(navigator, 'mediaDevices', { value: media, configurable: true })
  }, voice)
  await answered(page, unit)
  const first = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: '질문 응답' }) }).first()
  await first.getByRole('button', { name: '내 답변 글로 보기' }).click()
  await first.getByRole('button', { name: 'AI 피드백 받고 100점 채우기' }).click({ timeout: 90_000 })
  const lastTwo = words.replace(/[.]$/, '').split(' ').slice(-2).join(' ')
  const ai = { summary: '좋다', corrections: [{ original: 'wrong words', better: lastTwo, why: '까닭' }, { original: 'a zebra', better: 'two zebras', why: '복수' }], upgraded: words, next: '연습', scores: { content: { points: 15, why: '물은 것에 답했다.' }, language: { points: 11, why: '시제가 틀렸다.' } } }
  await first.getByRole('textbox', { name: 'AI 답변 붙여 넣기' }).fill(JSON.stringify(ai))
  await first.getByRole('button', { name: '답변 읽기' }).click()
  const result = first.getByRole('region', { name: 'AI 피드백' })
  await expect(result.getByText('/ 100')).toBeInViewport()
  await expect(result.getByText('AI가 읽은 26점')).toBeVisible()
  await clean(page)
  await result.getByRole('button', { name: '고친 말로 다시 말하기' }).click()
  await expect(first.getByRole('heading', { name: '다시 말하기' })).toBeInViewport()
  await clean(page)
  await first.getByRole('button', { name: '15초 말하기 시작' }).click()
  await expect(first.getByText('녹음 중')).toBeVisible()
  /** 끝내기 단추가 화면 안에 있고 다른 것에 덮이지 않아야 한다. */
  const end = first.getByRole('button', { name: '답변 끝내기' })
  await expect(end).toBeInViewport({ ratio: 1 })
  await end.click({ trial: true })
  await clean(page)
  await expect(first.getByRole('button', { name: '내 답변 글로 보기' })).toBeVisible({ timeout: 30_000 })
  await expect(first.getByText('처음 한 번 36MB')).toHaveCount(0)
  await first.getByRole('button', { name: '내 답변 글로 보기' }).click({ timeout: 30_000 })
  const second = first.getByRole('region', { name: '다시 말한 점수' })
  await expect(second.getByText('/ 60')).toBeVisible({ timeout: 90_000 })
  await expect(second.getByText('방금 전에는')).toBeVisible()
  const check = first.getByRole('region', { name: '고친 말을 썼는지' })
  await expect(check.getByText('이번 답에서 들렸다.')).toHaveCount(1)
  await expect(check.getByText('들리지 않았다.')).toHaveCount(1)
  await clean(page)
  await second.getByRole('button', { name: 'AI 피드백 받고 100점 채우기' }).click()
  await expect(first.getByText('다시 말한 내용을 고치고 피드백 받기')).toBeInViewport()
  await expect(first.getByRole('button', { name: '요청문 복사' })).toBeEnabled()
  const again = first.getByRole('textbox', { name: /^내가 한 말/ }).last()
  await again.fill('This is my corrected text.')
  await expect(first.getByRole('textbox', { name: /^내가 한 말/ }).first()).not.toHaveValue('This is my corrected text.')
  await expect(result.getByText('/ 100')).toBeVisible()
  /** 앱이 닫혔다 열려도 두 답의 글과 AI 답이 그대로다. 다시 말한 답은 지난번 답이 아니다. */
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: '이어서 채점' }).click()
  await expect(result.getByText('/ 100')).toBeVisible()
  await expect(again).toHaveValue('This is my corrected text.')
  await expect(second).toBeVisible()
  await expect(first.getByText('지난번')).toHaveCount(0)
  await result.getByRole('button', { name: 'AI 답 다시 붙이기' }).click()
  await first.getByRole('button', { name: '앞의 답 그대로 두기' }).click()
  await expect(result.getByText('/ 100')).toBeVisible()
  await result.getByRole('button', { name: 'AI 답 다시 붙이기' }).click()
  await first.getByRole('textbox', { name: 'AI 답변 붙여 넣기' }).first().fill('[학습자 답안] {"summary":"..."}')
  await first.getByRole('button', { name: '답변 읽기' }).first().click()
  await expect(first.getByRole('alert')).toContainText('복사한 요청문')
  await clean(page)
  await first.getByRole('button', { name: '다시 말한 답 지우기' }).click()
  await first.getByRole('button', { name: '지우기', exact: true }).click()
  await expect(second).toHaveCount(0)
  await expect(first.getByRole('region', { name: '기기가 잰 점수' })).toBeVisible()
  await expect(result.getByText('/ 100')).toHaveCount(0)
  await first.getByRole('button', { name: '앞의 답 그대로 두기' }).click()
  await expect(result.getByText('/ 100')).toBeVisible()
  /** 저장한 뒤에도 했던 문제에서 그때의 점수, 녹음, AI 피드백을 본다. */
  for (const b of await page.getByRole('button', { name: '내용이 맞고 매끄러움' }).all()) await b.click()
  await page.getByRole('button', { name: '채점 저장' }).click()
  await expect(page.getByText('저장했다.')).toBeVisible()
  /** 저장한 뒤에 받은 답도 남는다. */
  await result.getByRole('button', { name: 'AI 답 다시 붙이기' }).click()
  await first.getByRole('textbox', { name: 'AI 답변 붙여 넣기' }).first().fill(JSON.stringify({ ...ai, summary: '저장한 뒤에 받은 답' }))
  await first.getByRole('button', { name: '답변 읽기' }).first().click()
  await expect(result.getByText('/ 100')).toBeVisible()
  await page.goto('#/speaking/again')
  await page.getByRole('link', { name: unit.title }).click()
  const past = page.locator('.past-answers > li').first()
  await expect(past.getByText('/ 60')).toBeVisible()
  await expect(past.getByText('이 기기에는 녹음이 없다.')).toHaveCount(0)
  await past.getByText('1번째 답 AI 피드백 보기').click()
  await expect(past.getByText('two zebras')).toBeVisible()
  await expect(past.getByText('저장한 뒤에 받은 답')).toBeVisible()
  await expect(page.getByText('채점을 마치지 않은')).toHaveCount(0)
  await clean(page)
})
