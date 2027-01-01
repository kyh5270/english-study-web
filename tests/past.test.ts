import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { db } from '../src/data/db'
import { addToLast, dropNotes, loadLast, loadNotes, ofRun, saveLast, saveNote, saveRecording, type Said } from '../src/data/store'
import { mergeIn } from '../src/data/sync'
import { dateText } from '../src/domain/day'
import { itemKey, lastTakes, meanMark, oldestFirst, pastOf, scoreOfWriting, takeOfTurn, talkPast, unitKey, unseen, wordPast, writtenOf } from '../src/domain/past'
import type { Attempt } from '../src/domain/progress'

const attempt = (unitId: string, question: number, at: number, score: number): Attempt => ({ unitId, question, at, score, day: '2027-01-01', track: 'speaking', part: 'respond', seconds: 15, tag: '', mode: 'drill' })
const list = [attempt('a', 0, 100, 0), attempt('a', 1, 100, 0), attempt('b', 0, 150, 1), attempt('a', 0, 200, 1), attempt('a', 1, 200, 0.5)]

it('문제마다 마지막에 푼 점수와 푼 횟수를 최근 것부터 준다', () => {
  expect(pastOf(list, unitKey)).toEqual([{ key: 'a', part: 'respond', at: 200, before: 100, times: 2, rate: 0.75 }, { key: 'b', part: 'respond', at: 150, before: 0, times: 1, rate: 1 }])
  expect(pastOf(list, itemKey).map((p) => [p.key, p.rate])).toEqual([['a:0', 1], ['a:1', 0.5], ['b:0', 1]])
})
it('마지막에 푼 때의 녹음만 고르고, 채점하지 않은 새 녹음은 섞지 않는다', () => {
  const mark = (total: number) => ({ total, max: 60 })
  const takes = [{ at: 90, question: 0, mark: mark(10) }, { at: 190, question: 0, mark: mark(40) }, { at: 191, question: 1, mark: mark(30) }, { at: 210, question: 1, mark: mark(50), again: true as const }, { at: 300, question: 0, mark: mark(1) }, { at: 310, question: 0, mark: mark(2), again: true as const }, { at: 195, question: 0, run: 5 }]
  const last = lastTakes(takes, { at: 200, before: 100 })
  expect([...last].map(([q, t]) => [q, t.at])).toEqual([[0, 190], [1, 210]])
  expect(meanMark([mark(40), mark(50)])).toEqual({ total: 45, max: 60 })
  expect(meanMark([mark(40), undefined])).toBeNull()
})
it('점수를 잰 답을 다시 말하기만 하고 재지 않은 답보다 먼저 쓴다', () => {
  const last = lastTakes([{ at: 190, question: 0, mark: { total: 80, max: 100 } }, { at: 195, question: 0, again: true as const }], { at: 200, before: 0 })
  expect(last.get(0)?.at).toBe(190)
})
it('새로 녹음하기 전에 버린 답은 점수가 있어도 쓰지 않는다', () => {
  const last = lastTakes([{ at: 120, question: 0, mark: { total: 22, max: 100 } }, { at: 190, question: 0 }], { at: 200, before: 100 })
  expect(last.get(0)?.at).toBe(190)
})
it('틀린 것은 오래된 것부터, 같은 지문은 원래 순서로 붙여 낸다', () => {
  const p = (id: string, number: number, at: number) => ({ at, item: { number, unit: { id } } })
  expect(oldestFirst([p('b', 4, 9), p('a', 1, 20), p('c', 5, 30), p('a', 2, 10), p('b', 3, 9)], 4).map((x) => x.item.number)).toEqual([3, 4, 1, 2])
  expect(unseen({ ...attempt('a', 0, 1, 0), mode: 'mock', seconds: 0 })).toBe(true)
  expect(unseen({ ...attempt('a', 0, 1, 0), mode: 'mock' })).toBe(false)
})

const ai = (summary: string) => ({ summary, corrections: [], upgraded: 'x', next: 'y' }) as unknown as NonNullable<Said['ai']>
const said = (text: string, feedback: Said['ai'] = null): Said => ({ words: [], text, ai: feedback })
const take = (run: number, at: number, again?: true) => saveRecording({ unitId: 'u', question: 0, seconds: 9, blob: new Blob(['x']), peaks: [], run, ...(again ? { again } : {}) }, new Date(at))
const mark = { total: 60, max: 100 }

it('점수, 녹음, AI 피드백을 저장한 시도의 것끼리 남기고 다른 시도의 글을 지우지 않는다', async () => {
  const first = await take(1, 2)
  await db.recordings.update(first!, { mark })
  const second = await take(1, 3, true)
  await saveNote('u:0', { startedAt: 1, first: said('one', ai('첫 답')), second: said(''), secondId: second!, fixes: [] })
  /** 채점을 미룬 사이 같은 문항을 따로 연습한다. */
  await take(5, 6)
  await saveNote('u:0', { startedAt: 5, first: said('two'), second: said(''), secondId: null, fixes: [] })
  await saveLast([{ unitId: 'u', question: 0 }], 1, 10)
  expect((await loadLast(['u:0'])).get('u:0')).toMatchObject({ at: 10, take: first, mark, ai: { at: 10, again: false, text: 'one' } })
  await dropNotes(['u:0'], 1)
  expect((await loadNotes(['u:0'], 5)).get('u:0')?.first.text).toBe('two')
  await saveLast([{ unitId: 'u', question: 0 }], 5, 20)
  expect((await loadLast(['u:0'])).get('u:0')).toMatchObject({ at: 20, mark: null, ai: { at: 10, text: 'one' } })
  expect((await db.recordings.toArray()).filter((r) => ofRun(r, 1))).toHaveLength(2)
})
it('채점을 저장한 뒤에 받은 점수와 AI 피드백도 그 답에 남긴다', async () => {
  await Promise.all([db.recordings.clear(), db.sessions.clear()])
  const id = await take(1, 2)
  await saveLast([{ unitId: 'u', question: 0 }], 1, 10)
  expect((await loadLast(['u:0'])).get('u:0')).toMatchObject({ take: id, mark: null, ai: null })
  await db.recordings.update(id!, { mark })
  await addToLast('u', 0, { startedAt: 1, first: said('late', ai('나중')), second: said(''), secondId: null, fixes: [] }, 10)
  expect((await loadLast(['u:0'])).get('u:0')).toMatchObject({ at: 10, take: id, mark, ai: { at: 10, text: 'late' } })
  await db.recordings.delete(id!)
  await addToLast('u', 0, { startedAt: 1, first: said('late'), second: said(''), secondId: null, fixes: [] }, 10)
  expect((await loadLast(['u:0'])).get('u:0')).toMatchObject({ take: null, mark, ai: { text: 'late' } })
})
it('v1.9.0에서 적어 둔 글을 이어 받고, 저장하면 함께 지운다', async () => {
  await db.sessions.clear()
  const old = { startedAt: 1, first: said('old'), second: said(''), secondId: null, fixes: [] }
  await db.sessions.put({ id: 'speaking-note:u:0', data: old, at: 1 })
  expect((await loadNotes(['u:0'], 1)).get('u:0')?.first.text).toBe('old')
  await saveNote('u:0', { ...old, first: said('new') })
  expect((await loadNotes(['u:0'], 1)).get('u:0')?.first.text).toBe('new')
  await dropNotes(['u:0'], 1)
  expect(await db.sessions.count()).toBe(0)
})
it('회화는 문장마다 마지막 채점과 그 답을 하며 남긴 녹음을 고른다', () => {
  const t = (q: number, at: number, score: number, seconds = 10) => ({ ...attempt('s', q, at, score), seconds })
  const [p] = talkPast([t(1, 100_000, 0), t(3, 120_000, 1), t(1, 900_000, 0.5)])
  expect(p).toMatchObject({ key: 's', at: 900_000, times: 2 })
  expect([...p!.turns].map(([q, x]) => [q, x.score])).toEqual([[1, 0.5], [3, 1]])
  /** 채점하지 않고 나간 녹음(700초)은 그 답의 것이 아니다. */
  const takes = [{ at: 95_000, question: 1 }, { at: 700_000, question: 1 }, { at: 950_000, question: 1 }]
  expect(takeOfTurn(takes, 1, p!.turns.get(1)!)).toBeUndefined()
  expect(takeOfTurn([...takes, { at: 895_000, question: 1 }], 1, p!.turns.get(1)!)?.at).toBe(895_000)
})
it('단어는 마지막 두 번을 이어서 맞혀야 틀린 것에서 빠진다', () => {
  const w = (id: string, at: number, score: number, day: string) => ({ ...attempt(id, 0, at, score), part: 'word', day })
  const rows = [w('a', 1, 0, 'd1'), w('a', 2, 1, 'd1'), w('b', 3, 1, 'd1'), { ...attempt('x', 0, 9, 1), part: 'review' }]
  expect(wordPast(rows).map((p) => [p.key, p.ok, p.asked, p.right])).toEqual([['b', true, 1, 1], ['a', false, 2, 1]])
  const [a] = wordPast([...rows, w('a', 10, 1, 'd2')])
  expect(a).toMatchObject({ key: 'a', ok: true, day: 'd2', days: [{ day: 'd2', asked: 1, right: 1 }, { day: 'd1', asked: 2, right: 1 }] })
})
it('끝낸 글만 새것부터 모으고, 같은 글을 두 번 세지 않는다', () => {
  const d = (taskId: string, at: number, done = true) => ({ taskId, at, done })
  expect(writtenOf([d('w', 30), d('w@30', 30), d('w@10', 10), d('w2', 40), d('w@20', 20, false)], 'w').map((x) => x.at)).toEqual([30, 10])
  expect(scoreOfWriting([attempt('w', 0, 31, 0.5)], 'w', 30)).toBe(0.5)
  expect(scoreOfWriting([attempt('w', 0, 90_000, 0.5)], 'w', 30)).toBeNull()
})
it('3분을 넘긴 답에는 오래전에 버린 녹음을 붙이지 않는다', () => {
  const at = 10_000_000
  const [p] = talkPast([{ ...attempt('s', 1, at, 1), seconds: 180 }])
  expect(takeOfTurn([{ at: 1000, question: 1 }], 1, p!.turns.get(1)!)).toBeUndefined()
  expect(takeOfTurn([{ at: at - 200_000, question: 1 }], 1, p!.turns.get(1)!)?.at).toBe(at - 200_000)
})
it('올해가 아닌 날에는 연도를 붙인다', () => {
  const now = new Date(2027, 5, 1)
  expect(dateText(new Date(2027, 0, 2).getTime(), now)).toBe('1월 2일')
  expect(dateText(new Date(2026, 11, 20).getTime(), now)).toBe('2026년 12월 20일')
})
it('다른 기기에서 같은 글을 새로 쓰기 시작해도 끝낸 글은 합친 뒤에 남는다', async () => {
  const d = (taskId: string, at: number, done: boolean, revised: string) => ({ taskId, at, done, first: revised, revised })
  await db.drafts.bulkPut([d('m', 20, true, 'finished'), d('m@20', 20, true, 'finished')])
  const there = await mergeIn(null)
  await db.drafts.clear()
  await db.drafts.put(d('m', 30, false, 'writing'))
  await mergeIn(there)
  const all = await db.drafts.toArray()
  expect(all.find((x) => x.taskId === 'm')?.revised).toBe('writing')
  expect(writtenOf(all, 'm').map((x) => x.revised)).toEqual(['finished'])
})
