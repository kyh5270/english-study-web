import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { beforeEach, expect, it, vi } from 'vitest'
import { Rating } from 'ts-fsrs'
import { exportBackup, importBackup } from '../src/data/backup'
import { db } from '../src/data/db'
import { addCards, gradeCard, saveAttempts, setSetting, toggleMark } from '../src/data/store'
import { connect, sync } from '../src/data/sync'
import { loadWordEdits } from '../src/data/content'
import { newCard } from '../src/domain/srs'
import { wordId } from '../src/domain/words'
import { addMyWord, removeMyWord, toggleStar } from '../src/data/words'

const TOKEN = 'github_pat_test123'
const limits = new Headers({ 'x-ratelimit-remaining': '0' })
const github = { file: null as string | null, sha: 0, private: true, status: 0, limited: false, online: true, puts: 0, onRead: null as (() => void) | null }
const urls: string[] = []
const reply = (body: unknown, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })
vi.stubGlobal('navigator', { locks: { request: (_: string, run: () => Promise<void>) => run() } })
vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
  urls.push(url)
  if (!github.online) throw new TypeError('offline')
  if (github.limited) return new Response('{}', { status: 403, headers: limits })
  if (github.status) return reply({}, github.status)
  if ((init.headers as Record<string, string>)['Authorization'] !== `Bearer ${TOKEN}`) return reply({}, 401)
  const path = url.replace('https://api.github.com', '')
  if (path === '/user') return reply({ login: 'me' })
  if (path === '/repos/me/english-study-records') return reply({ private: github.private })
  if (path.includes('/git/blobs/')) return reply(github.file!)
  if (init.method !== 'PUT') {
    const seen = github.file === null ? reply({}, 404) : reply({ sha: String(github.sha) })
    github.onRead?.()
    github.onRead = null
    return seen
  }
  const body = JSON.parse(init.body as string) as { content: string; sha?: string }
  if (body.sha !== (github.file === null ? undefined : String(github.sha))) return reply({}, 409)
  github.file = Buffer.from(body.content, 'base64').toString()
  github.sha += 1
  github.puts += 1
  return reply({})
})

type Dump = Map<string, unknown[]>
const devices = new Map<string, Dump>()
let here = 'phone'
async function use(name: string) {
  devices.set(here, new Map(await Promise.all(db.tables.map(async (t) => [t.name, await t.toArray()] as const))))
  for (const t of db.tables) {
    await t.clear()
    await t.bulkPut(devices.get(name)?.get(t.name) ?? [])
  }
  here = name
}
beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
  devices.clear()
  here = 'phone'
  Object.assign(github, { file: null, sha: 0, private: true, status: 0, limited: false, online: true, puts: 0, onRead: null })
  urls.length = 0
})
const study = (unitId: string, at: number) => saveAttempts([{ track: 'teps', part: 'G1', unitId, question: 0, score: 1, seconds: 20, tag: '', mode: 'drill' }], new Date(at))
const T = Date.UTC(2027, 0, 5)
const units = async () => (await db.attempts.toArray()).map((a) => a.unitId).sort()

it('두 기기에서 따로 공부한 기록이 하나도 빠지지 않고 합쳐지며, 바뀐 것이 없으면 다시 올리지 않는다', async () => {
  await study('폰', T)
  expect(await connect(TOKEN, T)).toBeNull()
  await use('pc')
  await study('피시', T)
  expect(await connect(TOKEN, T)).toBeNull()
  expect(await units()).toEqual(['폰', '피시'])
  await use('phone')
  await sync()
  expect(await units()).toEqual(['폰', '피시'])
  const puts = github.puts
  await sync()
  await use('pc')
  await sync()
  expect(github.puts).toBe(puts)
  expect(await db.attempts.count()).toBe(2)
})
it('한쪽에서 지운 별표, 내 단어, 달력 표시는 되살아나지 않고, 나중에 다시 넣으면 남는다', async () => {
  await toggleStar('word:a', T)
  await addMyWord('talk', 'nap', '낮잠', T)
  await toggleMark('2027-01-05', 'talk', T)
  await connect(TOKEN, T)
  await use('pc')
  await connect(TOKEN, T)
  await toggleStar('word:a', T + 1)
  await removeMyWord('talk', 'word:nap', T + 1)
  await toggleMark('2027-01-05', 'talk', T + 1)
  await sync()
  await use('phone')
  await sync()
  expect([await db.stars.count(), await db.myWords.count(), await db.marks.count()]).toEqual([0, 0, 0])
  await toggleStar('word:a', T + 2)
  await sync()
  await use('pc')
  await sync()
  expect(await db.stars.count()).toBe(1)
})
it('두 기기에서 서로 다른 공부법 단원을 봐도 둘 다 남는다', async () => {
  await setSetting('guide', { 'teps-l1': { cards: 9, best: 0.9 }, 'teps-r1': { cards: 2, best: 0.5 } })
  await connect(TOKEN, T)
  await use('pc')
  await setSetting('guide', { 'teps-g1': { cards: 3, best: 0.8 }, 'teps-r1': { cards: 1, best: 0.7 } })
  await connect(TOKEN, T)
  const all = { 'teps-g1': { cards: 3, best: 0.8 }, 'teps-l1': { cards: 9, best: 0.9 }, 'teps-r1': { cards: 2, best: 0.7 } }
  expect((await db.settings.get('guide'))?.value).toEqual(all)
  await use('phone')
  await sync()
  expect((await db.settings.get('guide'))?.value).toEqual(all)
  const puts = github.puts
  await sync()
  expect(github.puts).toBe(puts)
})
it('같은 카드는 나중에 복습한 쪽을, 목표는 나중에 바꾼 쪽을 따르고 화면 설정은 기기마다 둔다', async () => {
  await addCards([{ id: 'c', source: 'teps', front: 'f', back: 'b', note: '' }], false, new Date(T))
  await connect(TOKEN, T)
  await use('pc')
  await connect(TOKEN, T)
  await gradeCard((await db.cards.get('c'))!, Rating.Good, 3, new Date(T + 86_400_000))
  await setSetting('theme', 'dark')
  await setSetting('goal', { minutes: 60, speakingDate: null, tepsDate: null })
  const latest = await db.cards.get('c')
  await sync()
  await use('phone')
  await gradeCard((await db.cards.get('c'))!, Rating.Again, 3, new Date(T + 1000))
  await sync()
  expect(await db.cards.get('c')).toEqual(latest)
  expect((await db.settings.get('goal'))?.value).toMatchObject({ minutes: 60 })
  expect(await db.settings.get('theme')).toBeUndefined()
})
it('다시 틀려 날짜를 당긴 카드는 다른 기기에서도 당겨진다', async () => {
  const card = { id: 'c', source: 'teps' as const, front: 'f', back: 'b', note: '' }
  await addCards([card], false, new Date(T))
  await gradeCard((await db.cards.get('c'))!, Rating.Good, 3, new Date(T))
  await connect(TOKEN, T)
  await use('pc')
  await connect(TOKEN, T)
  await addCards([card], true, new Date(T + 1000))
  await sync()
  await use('phone')
  await sync()
  expect((await db.cards.get('c'))!.due).toBe(T + 1000)
})
it('이 기기도 저장소도 그대로면 기록을 다시 받지 않고, 다른 기기가 올리면 받는다', async () => {
  await study('a', T)
  await connect(TOKEN, T)
  await sync(T)
  urls.length = 0
  await sync(T, false)
  expect(urls.some((u) => u.includes('/git/blobs/'))).toBe(false)
  github.file = github.file!.replace('"unitId":"a"', '"unitId":"b"')
  github.sha += 1
  await sync(T, false)
  expect(await units()).toEqual(['a', 'b'])
})
it('GitHub가 잠시 쉬라고 하면 키 문제로 알리지 않는다', async () => {
  await connect(TOKEN, T)
  github.limited = true
  await sync(T)
  expect((await db.link.get('main'))?.problem).toBe('server')
})
it('시각을 모르는 옛 설정이 서로 달라도 두 기기가 같은 값을 고르고, 번갈아 덮어쓰지 않는다', async () => {
  await db.settings.put({ key: 'newWords', value: 6 })
  await connect(TOKEN, T)
  await use('pc')
  await db.settings.put({ key: 'newWords', value: 20 })
  await connect(TOKEN, T)
  const kept = (await db.settings.get('newWords'))?.value
  await use('phone')
  await sync()
  const puts = github.puts
  expect((await db.settings.get('newWords'))?.value).toBe(kept)
  await use('pc')
  await sync()
  expect(github.puts).toBe(puts)
})
it('받는 사이 다른 기기가 먼저 올려도 덮어쓰지 않는다', async () => {
  await connect(TOKEN, T)
  const empty = JSON.parse(github.file!) as { attempts: unknown[] }
  await study('나', T)
  github.onRead = () => {
    github.file = JSON.stringify({ ...empty, attempts: [{ at: T, day: '2027-01-05', track: 'teps', part: 'G1', unitId: '남', question: 0, score: 1, seconds: 1, tag: '', mode: 'drill' }] })
    github.sha += 1
  }
  await sync()
  expect(await units()).toEqual(['나', '남'])
  expect(github.file).toContain('나')
  expect(github.file).toContain('남')
})
it('두 기기에서 아무렇게나 하고 여러 번 맞춰도 내용이 같아진다', async () => {
  let seed = 7
  const pick = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n }
  await connect(TOKEN, T)
  await use('pc')
  await connect(TOKEN, T)
  const done = new Set<string>()
  for (let i = 0; i < 80; i += 1) {
    const at = T + i * 1000
    const id = `word:${pick(4)}`
    await [() => { done.add(String(i)); return study(String(i), at) }, () => toggleStar(id, at), () => toggleMark(`2027-01-0${1 + pick(4)}`, 'talk', at), () => addMyWord('talk', `w${pick(3)}`, '뜻', at).then(() => undefined), () => removeMyWord('talk', `word:w${pick(3)}`, at)][pick(5)]!()
    if (pick(3) === 0) await sync()
    if (pick(3) === 0) await use(here === 'pc' ? 'phone' : 'pc')
  }
  const shown: string[] = []
  for (const name of ['phone', 'pc', 'phone', 'pc']) {
    if (here !== name) await use(name)
    await sync()
    shown.push(github.file!)
  }
  expect(shown[2]).toBe(shown[1])
  expect(shown[3]).toBe(shown[1])
  expect(await units()).toEqual([...done].sort())
})
it('공개 저장소, 잘못된 키, 끊긴 인터넷, 읽을 수 없는 기록에서는 아무것도 올리지 않고 이유를 남긴다', async () => {
  await study('a', T)
  github.private = false
  expect(await connect(TOKEN, T)).toBe('public')
  github.private = true
  expect(await connect('ghp_classic', T)).toBe('key')
  expect(await connect('github_pat_wrong', T)).toBe('key')
  expect(github.puts).toBe(0)
  await connect(TOKEN, T)
  const [before, puts] = [await exportBackup(0), github.puts]
  const problem = async () => { await sync(); return (await db.link.get('main'))?.problem }
  await study('b', T + 1)
  github.online = false
  expect(await problem()).toBe('offline')
  github.online = true
  github.private = false
  expect(await problem()).toBe('public')
  github.private = true
  const good = github.file
  github.file = '{"app":"english-study-web","version":2}'
  expect(await problem()).toBe('newer')
  expect(github.puts).toBe(puts)
  expect(await units()).toEqual(['a', 'b'])
  github.file = good
  expect(await problem()).toBeNull()
  expect(before).not.toBe(await exportBackup(0))
})
it('연결 키는 백업에도 저장소에도 들어가지 않고, 연결하지 않으면 요청하지 않는다', async () => {
  await sync()
  expect(urls).toEqual([])
  await connect(TOKEN, T)
  await setSetting('unlocked', 'x')
  expect(`${await exportBackup(0)}${github.file}`).not.toMatch(/github_pat|unlocked/)
  expect(urls.every((u) => u.startsWith('https://api.github.com/user') || u.startsWith('https://api.github.com/repos/me/english-study-records'))).toBe(true)
})
it('화면은 이 사이트와 GitHub 주소로만 요청할 수 있다', () => {
  expect(/connect-src ([^;]*);/.exec(readFileSync('vite.config.ts', 'utf8'))?.[1]).toBe("'self' https://api.github.com")
})
it('인터넷이 끊겨 못 올린 기록은 다시 이어졌을 때 올린다', async () => {
  await connect(TOKEN)
  await sync(1, true)
  await saveAttempts([{ track: 'teps', part: 'G1', unitId: 'subway', question: 0, score: 1, seconds: 1, tag: '', mode: 'drill' }])
  github.online = false
  expect(await sync(2, true)).toBe(false)
  github.online = true
  expect(await sync(3, false)).toBe(true)
  expect(github.file).toContain('subway')
})
it('단어장에서 이름이 바뀌거나 빠진 단어는 동기화해도 되살아나지 않고, 끈 별표도 다시 켜지지 않는다', async () => {
  const { drop, fix } = (await loadWordEdits()).teps
  const [old, next] = Object.entries(fix).find(([, f]) => f.en)!
  const gone = Object.keys(drop).find((en) => drop[en] === 'rare')!
  const card = (en: string) => newCard({ id: wordId(en), source: 'teps', front: '뜻', back: en, note: '' }, new Date(0))
  await db.cards.bulkPut([card(old), card(gone)])
  await db.stars.put({ id: wordId(old), at: 1 })
  const before = await exportBackup(0)
  await connect(TOKEN)
  expect((await db.cards.toArray()).map((c) => c.id)).toEqual([wordId(next.en!)])
  expect((await db.stars.toArray()).map((s) => s.id)).toEqual([wordId(next.en!)])
  await toggleStar(wordId(next.en!), 5)
  github.file = before
  github.sha += 1
  await sync(6, true)
  expect((await db.cards.toArray()).map((c) => c.id)).toEqual([wordId(next.en!)])
  expect(await db.stars.count()).toBe(0)
  expect(await importBackup(before)).toMatchObject({ ok: true })
  expect((await db.cards.toArray()).map((c) => c.id), '예전 백업을 넣어도 정리한다').toEqual([wordId(next.en!)])
})
