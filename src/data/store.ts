import Dexie from 'dexie'
import { Rating, type Grade } from 'ts-fsrs'
import type { Activity } from '../domain/activity'
import { dayKey } from '../domain/day'
import type { Feedback } from '../domain/feedback'
import type { HeardWord } from '../domain/heard'
import type { TepsUnit } from '../domain/content'
import type { Attempt, Track } from '../domain/progress'
import { isWordCard, type Word } from '../domain/words'
import { newCard, recall, review, type ReviewCard } from '../domain/srs'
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
const noteId = (key: string, run: number) => `speaking-note:${key}:${run}`
export const saveNote = (key: string, note: AnswerNote) => db.sessions.put({ id: noteId(key, note.startedAt), data: note, at: Date.now() })
/** v1.9.0은 시도를 나누지 않고 적었다. 그때 적은 것도 같은 시도이면 이어 준다. */
async function noteRows(keys: readonly string[], run: number) {
  const own = await db.sessions.bulkGet(keys.map((k) => noteId(k, run)))
  const old = await db.sessions.bulkGet(keys.map((k) => `speaking-note:${k}`))
  return keys.flatMap((key, i) => { const row = own[i] ?? old[i]; const note = row?.data as AnswerNote | undefined; return row && note?.startedAt === run ? [{ key, note, ids: [row.id, ...((old[i]?.data as AnswerNote | undefined)?.startedAt === run ? [old[i]!.id] : [])] }] : [] })
}
export const dropNotes = async (keys: readonly string[], run: number): Promise<void> => db.sessions.bulkDelete((await noteRows(keys, run)).flatMap((r) => r.ids))
export const loadNotes = async (keys: readonly string[], run: number): Promise<Map<string, AnswerNote>> => new Map((await noteRows(keys, run)).map((r) => [r.key, r.note]))

export const ofRun = (r: { at: number; run?: number | undefined }, run: number) => (r.run === undefined ? r.at >= run : r.run === run)
/** 채점을 저장한 마지막 답. 점수, 녹음, AI 피드백이 서로 다른 때의 것으로 섞이지 않게 함께 적는다. 이 기기에만 있다. */
export interface LastAnswer { at: number; take: number | null; mark: { total: number; max: number } | null; ai: { at: number; again: boolean; text: string; feedback: Feedback } | null }
const LAST = 'speaking-last:'
/** 저장한 뒤 그 화면에서 이어서 재거나 받은 것을 같은 답에 더한다. 녹음을 지워도 이미 저장한 점수는 둔다. */
export const addToLast = (unitId: string, question: number, note: AnswerNote, at: number) => db.transaction('rw', db.sessions, db.recordings, () => saveLast([{ unitId, question }], note.startedAt, at, note))
/** 다시 말한 답의 점수가 있으면 그것을, 없으면 첫 답을 남긴다. 이번에 AI 피드백을 받지 않았으면 예전 것을 그 날짜와 함께 둔다. */
export async function saveLast(list: readonly { unitId: string; question: number }[], run: number, at: number, late?: AnswerNote): Promise<void> {
  const keys = list.map((l) => `${l.unitId}:${l.question}`)
  const notes = late ? new Map(keys.map((k) => [k, late])) : await loadNotes(keys, run)
  const before = await loadLast(keys)
  const takes = (await db.recordings.where('unitId').anyOf([...new Set(list.map((l) => l.unitId))]).toArray()).filter((r) => ofRun(r, run))
  await db.sessions.bulkPut(list.map(({ unitId, question }, i) => {
    const note = notes.get(keys[i]!)
    const first = takes.filter((r) => r.unitId === unitId && r.question === question && !r.again).at(-1)
    const second = note?.secondId == null ? undefined : takes.find((r) => r.id === note.secondId)
    const pick = second && (second.mark || !first?.mark) ? second : first
    const again = Boolean(note?.second.ai && (pick === second || !note.first.ai))
    const said = again ? note?.second : note?.first
    const ai = said?.ai ? { at, again, text: said.text, feedback: said.ai } : (before.get(keys[i]!)?.ai ?? null)
    return { id: LAST + keys[i]!, data: { at, take: pick?.id ?? null, mark: (pick || !late ? pick?.mark : before.get(keys[i]!)?.mark) ?? null, ai } satisfies LastAnswer, at }
  }))
}
export async function loadLast(keys: readonly string[]): Promise<Map<string, LastAnswer>> {
  const found = await db.sessions.bulkGet(keys.map((k) => LAST + k))
  return new Map(found.flatMap((s, i) => (s ? [[keys[i]!, s.data as LastAnswer] as const] : [])))
}
export const allLast = async (): Promise<Map<string, LastAnswer>> => new Map((await db.sessions.where('id').startsWith(LAST).toArray()).map((s) => [s.id.slice(LAST.length), s.data as LastAnswer]))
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
    await db.cards.put(recall(card, grade, now))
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
export async function saveRecording(input: { unitId: string; question: number; seconds: number; blob: Blob; peaks: number[]; again?: true; run?: number }, now = new Date()): Promise<number | undefined> {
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
const takeOf = (unitId: string, question: number, since: number) => db.recordings.where('unitId').equals(unitId).filter((r) => r.question === question && ofRun(r, since) && !r.again)
/** 다음에 같은 문항을 풀 때 견주도록 기기가 매긴 점수를 녹음 옆에 적어 둔다. */
export const markTake = (unitId: string, question: number, since: number, mark: { total: number; max: number }): Promise<number> => takeOf(unitId, question, since).modify({ mark })
export const markRecording = async (id: number | undefined, mark: { total: number; max: number }): Promise<void> => { if (id !== undefined) await db.recordings.update(id, { mark }) }
/** 이번 훈련에서 한 문항에 답한 녹음을 지운다. 예전 훈련의 녹음은 남는다. */
export const removeTake = (unitId: string, question: number, since: number): Promise<number> => takeOf(unitId, question, since).delete()
export async function removeOldRecordings(days: number, now = Date.now()): Promise<number> {
  return db.recordings.where('at').below(now - days * 86_400_000).delete()
}
