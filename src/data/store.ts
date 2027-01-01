import Dexie from 'dexie'
import { Rating, type Grade } from 'ts-fsrs'
import type { Activity } from '../domain/activity'
import { dayKey } from '../domain/day'
import type { Feedback } from '../domain/feedback'
import type { HeardWord } from '../domain/heard'
import type { TepsUnit } from '../domain/content'
import type { Attempt, Track } from '../domain/progress'
import { isWordCard, type Word } from '../domain/words'
import { newCard, review, type ReviewCard } from '../domain/srs'
import { db, goneId, type Setting } from './db'

export async function saveAttempts(list: Omit<Attempt, 'at' | 'day' | 'id'>[], now = new Date()): Promise<void> {
  await db.attempts.bulkAdd(list.map((a) => ({ ...a, at: now.getTime(), day: dayKey(now) })))
}
/** 한 영역의 기록. 색인으로 바로 꺼내 기록이 쌓여도 느려지지 않는다. */
export const attemptsOf = (track: Track) => db.attempts.where('[track+part]').between([track, Dexie.minKey], [track, Dexie.maxKey]).toArray()
/** 이미 있는 카드는 복습 이력을 지키기 위해 덮어쓰지 않는다. 다시 틀린 것(again)은 이력은 두고 날짜만 당긴다. */
export async function addCards(list: Pick<ReviewCard, 'id' | 'source' | 'front' | 'back' | 'note'>[], again = false, now = new Date()): Promise<number> {
  return db.transaction('rw', db.cards, async () => {
    const found = await db.cards.bulkGet(list.map((c) => c.id))
    const fresh = [...new Map(list.filter((_, i) => !found[i]).map((c) => [c.id, newCard(c, now)])).values()]
    await db.cards.bulkAdd(fresh)
    if (again) await db.cards.bulkPut(found.filter((c) => c !== undefined && c.due > now.getTime()).map((c) => ({ ...c!, due: now.getTime() })))
    return fresh.length
  })
}
/** 고쳐 준 말을 복습함에 담는다. 같은 말을 다르게 고쳐 주었으면 새로 고친 말로 바꾸고 복습 일정은 그대로 둔다. */
export async function saveFixes(scope: string, fixes: Feedback['corrections']): Promise<number> {
  const cards = [...new Map(fixes.map((c) => [`feedback:${scope}:${c.original}`, { front: `고쳐 쓰기: ${c.original}`, back: c.better, note: c.why }])).entries()]
  return db.transaction('rw', db.cards, async () => {
    await addCards(cards.map(([id, c]) => ({ id, source: 'feedback', ...c })))
    for (const [id, { back, note }] of cards) await db.cards.update(id, { back, note })
    return cards.length
  })
}
/** 채점하다 앱이 닫혀도 받아쓴 글, 고친 글, AI 답이 남게 한 문항씩 적어 둔다. 이 기기에만 있고 채점을 저장하면 지운다. */
export interface Said { words: HeardWord[]; text: string; ai: Feedback | null; /** 먼저 적은 글이 들린 말과 달라 어느 쪽을 쓸지 묻는 중이다. */ ask?: boolean }
export interface AnswerNote { startedAt: number; first: Said; second: Said; secondId: number | null; fixes: Feedback['corrections'] }
const noteId = (key: string) => `speaking-note:${key}`
export const saveNote = (key: string, note: AnswerNote) => db.sessions.put({ id: noteId(key), data: note, at: Date.now() })
/** 받은 AI 답은 채점을 저장한 뒤에도 문항마다 마지막 것을 남겨, 다시 풀기 전에 읽어 볼 수 있게 한다. */
export interface Reply { at: number; ai: Feedback }
const replyId = (key: string) => `speaking-ai:${key}`
export const saveReply = (key: string, ai: Feedback, at = Date.now()) => db.sessions.put({ id: replyId(key), data: { at, ai } satisfies Reply, at })
export async function loadReplies(keys: readonly string[]): Promise<Map<string, Reply>> {
  const found = await db.sessions.bulkGet(keys.map(replyId))
  return new Map(found.flatMap((s, i) => (s ? [[keys[i]!, s.data as Reply] as const] : [])))
}
export const dropNotes = (keys: readonly string[]): Promise<void> => db.sessions.bulkDelete(keys.map(noteId))
export async function loadNotes(keys: readonly string[], startedAt: number): Promise<Map<string, AnswerNote>> {
  const found = await db.sessions.bulkGet(keys.map(noteId))
  return new Map(found.flatMap((s, i) => { const note = s?.data as AnswerNote | undefined; return note?.startedAt === startedAt ? [[keys[i]!, note] as const] : [] }))
}
export async function addUnits(units: readonly TepsUnit[]): Promise<number> {
  return db.transaction('rw', db.extra, async () => {
    const found = await db.extra.bulkGet(units.map((u) => u.id))
    const fresh = [...new Map(units.filter((_, i) => !found[i]).map((u) => [u.id, u])).values()]
    await db.extra.bulkAdd(fresh)
    return fresh.length
  })
}
export async function gradeCard(card: ReviewCard, grade: Grade, seconds: number, now = new Date()): Promise<void> {
  await db.transaction('rw', db.cards, db.attempts, async () => {
    await db.cards.put(review(card, grade, now))
    await saveAttempts([{ track: card.source === 'feedback' ? 'writing' : card.source, part: 'review', unitId: card.id, question: 0, score: grade === Rating.Again ? 0 : 1, seconds, tag: '복습', mode: 'drill' }], now)
  })
}
/** 앱 밖에서 공부한 날을 달력에 직접 표시하거나 지운다. */
export async function toggleMark(day: string, activity: Activity, now = Date.now()): Promise<void> {
  await db.transaction('rw', db.marks, db.gone, async () => {
    if (await db.marks.get([day, activity])) {
      await db.marks.delete([day, activity])
      await db.gone.put({ id: goneId.marks({ day, activity }), at: now })
    } else await db.marks.add({ day, activity, at: now })
  })
}
/** 처음 채점한 순간에 카드가 생긴다. 그래서 중간에 나가도 배우지 않은 단어가 복습에 섞이지 않는다. */
export async function gradeWord(track: Track, word: Word, grade: Grade, seconds: number, now = new Date()): Promise<void> {
  await db.transaction('rw', db.cards, db.attempts, async () => {
    const before = await db.cards.get(word.id)
    await db.cards.put(review(before ?? newCard({ id: word.id, source: track, front: word.ko, back: word.en, note: '' }, now), grade, now))
    await saveAttempts([{ track, part: 'word', unitId: word.id, question: 0, score: grade === Rating.Again ? 0 : 1, seconds, tag: before ? '단어 복습' : '새 단어', mode: 'drill' }], now)
  })
}
/** 단어는 단어 화면에서만 복습하므로 복습함에서는 뺀다. */
export const dueCards = (now = Date.now()) => db.cards.where('due').belowOrEqual(now).filter((c) => !isWordCard(c))
export async function saveRecording(input: { unitId: string; question: number; seconds: number; blob: Blob; peaks: number[]; again?: true }, now = new Date()): Promise<number | undefined> {
  const { peaks } = input
  const day = dayKey(now)
  return db.transaction('rw', db.recordings, db.voices, async () => {
    const id = await db.recordings.add({ ...input, at: now.getTime() })
    const before = await db.voices.get(day)
    await db.voices.put({ day, peaks: peaks.length ? peaks : (before?.peaks ?? []), seconds: (before?.seconds ?? 0) + input.seconds })
    return id
  })
}
const PLAN_DAY = 'plan-day'
export type DueWords = Partial<Record<Track, number>>
export interface PlanDay { day: string; cards: number; words: DueWords }
const dayStart = (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
/** 어제까지 밀린 복습 카드. 오늘 새로 담거나 오늘 만기가 된 카드는 내일 계획에 들어간다. */
export const waitingCards = (now: Date) => db.cards.where('due').below(dayStart(now)).filter((c) => !isWordCard(c)).count()
/** 어제까지 밀린 단어 복습을 영역별로 센다. */
export async function waitingWords(now: Date): Promise<DueWords> {
  const out: DueWords = {}
  await db.cards.where('due').below(dayStart(now)).filter(isWordCard).each((c) => { if (c.source !== 'feedback') out[c.source] = (out[c.source] ?? 0) + 1 })
  return out
}
export const planDayOf = async (day: string): Promise<PlanDay | null> => { const saved = (await db.sessions.get(PLAN_DAY))?.data as PlanDay | undefined; return saved?.day === day ? saved : null }
/** 공부하는 동안 오늘 계획이 바뀌지 않게, 그날 처음 연 순간의 복습 장수를 적어 둔다. */
export const startDay = (now: Date) => db.transaction('rw', db.sessions, db.cards, async () => {
  const day = dayKey(now)
  if (((await db.sessions.get(PLAN_DAY))?.data as PlanDay | undefined)?.day !== day) await db.sessions.put({ id: PLAN_DAY, data: { day, cards: await waitingCards(now), words: await waitingWords(now) } satisfies PlanDay, at: now.getTime() })
})
export const setSetting = (key: Setting['key'], value: unknown) => db.settings.put({ key, value, at: Date.now() })
/** 연달아 눌러도 앞의 것을 덮어쓰지 않게, 저장된 값을 읽고 바꾸는 일을 한 번에 한다. */
export const changeSetting = <T>(key: Setting['key'], change: (saved: Partial<T> | undefined) => T) => db.transaction('rw', db.settings, async () => {
  await setSetting(key, change((await db.settings.get(key))?.value as Partial<T> | undefined))
})
export const removeRecording = async (id: number | undefined): Promise<void> => { if (id !== undefined) await db.recordings.delete(id) }
const takeOf = (unitId: string, question: number, since: number) => db.recordings.where('unitId').equals(unitId).filter((r) => r.question === question && r.at >= since && !r.again)
/** 다음에 같은 문항을 풀 때 견주도록 기기가 매긴 점수를 녹음 옆에 적어 둔다. */
export const markTake = (unitId: string, question: number, since: number, mark: { total: number; max: number }): Promise<number> => takeOf(unitId, question, since).modify({ mark })
export const markRecording = async (id: number | undefined, mark: { total: number; max: number }): Promise<void> => { if (id !== undefined) await db.recordings.update(id, { mark }) }
/** 이번 훈련에서 한 문항에 답한 녹음을 지운다. 예전 훈련의 녹음은 남는다. */
export const removeTake = (unitId: string, question: number, since: number): Promise<number> => takeOf(unitId, question, since).delete()
export async function removeOldRecordings(days: number, now = Date.now()): Promise<number> {
  return db.recordings.where('at').below(now - days * 86_400_000).delete()
}
