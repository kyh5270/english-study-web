import type { Grade } from 'ts-fsrs'
import { dayKey } from '../domain/day'
import type { TepsUnit } from '../domain/content'
import type { Attempt } from '../domain/progress'
import { newCard, review, type ReviewCard } from '../domain/srs'
import { db, type Setting } from './db'

export async function saveAttempts(list: Omit<Attempt, 'at' | 'day' | 'id'>[], now = new Date()): Promise<void> {
  await db.attempts.bulkAdd(list.map((a) => ({ ...a, at: now.getTime(), day: dayKey(now) })))
}
/** 이미 있는 카드는 복습 이력을 지키기 위해 덮어쓰지 않는다. */
export async function addCards(list: Pick<ReviewCard, 'id' | 'source' | 'front' | 'back' | 'note'>[], now = new Date()): Promise<number> {
  return db.transaction('rw', db.cards, async () => {
    const found = await db.cards.bulkGet(list.map((c) => c.id))
    const fresh = [...new Map(list.filter((_, i) => !found[i]).map((c) => [c.id, newCard(c, now)])).values()]
    await db.cards.bulkAdd(fresh)
    return fresh.length
  })
}
export async function addUnits(units: readonly TepsUnit[]): Promise<number> {
  return db.transaction('rw', db.extra, async () => {
    const found = await db.extra.bulkGet(units.map((u) => u.id))
    const fresh = [...new Map(units.filter((_, i) => !found[i]).map((u) => [u.id, u])).values()]
    await db.extra.bulkAdd(fresh)
    return fresh.length
  })
}
export async function gradeCard(card: ReviewCard, grade: Grade, now = new Date()): Promise<void> {
  await db.cards.put(review(card, grade, now))
}
export async function saveRecording(input: { unitId: string; question: number; seconds: number; blob: Blob; peaks: number[] }, now = new Date()): Promise<void> {
  const { peaks, ...recording } = input
  const day = dayKey(now)
  await db.transaction('rw', db.recordings, db.voices, async () => {
    await db.recordings.add({ ...recording, at: now.getTime() })
    const before = await db.voices.get(day)
    await db.voices.put({ day, peaks: peaks.length ? peaks : (before?.peaks ?? []), seconds: (before?.seconds ?? 0) + input.seconds })
  })
}
export const setSetting = (key: Setting['key'], value: unknown) => db.settings.put({ key, value })
export async function removeOldRecordings(days: number, now = Date.now()): Promise<number> {
  return db.recordings.where('at').below(now - days * 86_400_000).delete()
}
