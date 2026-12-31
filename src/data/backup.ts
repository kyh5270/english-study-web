import { z } from 'zod'
import { ACTIVITIES } from '../domain/activity'
import { tepsUnit } from '../domain/content'
import { db } from './db'
import { settleWords } from './words'

const date = z.coerce.date()
const fsrsState = z.object({
  due: date, stability: z.number(), difficulty: z.number(), elapsed_days: z.number(), scheduled_days: z.number(),
  learning_steps: z.number(), reps: z.number(), lapses: z.number(), state: z.number().int().min(0).max(3), last_review: date.optional(),
})
export const backupSchema = z.object({
  app: z.literal('english-study-web'),
  version: z.literal(1),
  exportedAt: z.number(),
  attempts: z.array(z.object({
    id: z.number().optional(), at: z.number(), day: z.string(), track: z.enum(['speaking', 'teps', 'talk', 'writing']), part: z.string(),
    unitId: z.string(), question: z.number(), score: z.number().min(0).max(1), seconds: z.number(), tag: z.string(),
    mode: z.enum(['drill', 'mock']), mock: z.number().optional(),
  })),
  cards: z.array(z.object({
    id: z.string(), source: z.enum(['teps', 'talk', 'writing', 'speaking', 'feedback']), front: z.string(), back: z.string(), note: z.string(), due: z.number(), state: fsrsState,
  })),
  voices: z.array(z.object({ day: z.string(), seconds: z.number(), peaks: z.array(z.number()) })),
  drafts: z.array(z.object({ taskId: z.string(), first: z.string(), revised: z.string(), done: z.boolean(), at: z.number() })),
  extra: z.array(tepsUnit).default([]),
  myWords: z.array(z.object({ id: z.string(), track: z.enum(['speaking', 'teps', 'talk', 'writing']), en: z.string(), ko: z.string(), at: z.number() })).default([]),
  stars: z.array(z.object({ id: z.string(), at: z.number() })).default([]),
  marks: z.array(z.object({ day: z.string(), activity: z.enum(ACTIVITIES), at: z.number().optional() })).default([]),
  gone: z.array(z.object({ id: z.string(), at: z.number() })).default([]),
  settings: z.array(z.object({ key: z.enum(['goal', 'theme', 'lastBackup', 'newWords', 'wordTrack', 'slashes', 'accent', 'speed', 'voice', 'listen', 'cues', 'cover', 'coverSeen', 'studyArea', 'guide']), value: z.unknown(), at: z.number().optional() })),
})

export type Backup = z.infer<typeof backupSchema>

export async function exportBackup(now = Date.now()): Promise<string> {
  const [attempts, cards, voices, drafts, settings, extra, myWords, stars, marks, gone] = await db.transaction('r', [db.attempts, db.cards, db.voices, db.drafts, db.settings, db.extra, db.myWords, db.stars, db.marks, db.gone], () => Promise.all([
    db.attempts.toArray(), db.cards.toArray(), db.voices.toArray(), db.drafts.toArray(), db.settings.where('key').notEqual('unlocked').toArray(), db.extra.toArray(), db.myWords.toArray(), db.stars.toArray(), db.marks.toArray(), db.gone.toArray(),
  ]))
  return JSON.stringify({ app: 'english-study-web', version: 1, exportedAt: now, attempts, cards, voices, drafts, settings, extra, myWords, stars, marks, gone })
}

/** 전부 검사한 뒤 한 번에 바꾼다. 중간에 실패하면 원래 기록이 남는다. 풀던 모의시험은 이 기기 것을 둔다. */
export async function importBackup(raw: string): Promise<{ ok: true; attempts: number; cards: number } | { ok: false }> {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return { ok: false }
  }
  const parsed = backupSchema.safeParse(data)
  if (!parsed.success) return { ok: false }
  const b = parsed.data
  try {
    await db.transaction('rw', [db.attempts, db.cards, db.voices, db.drafts, db.settings, db.extra, db.myWords, db.stars, db.marks, db.gone], async () => {
      await Promise.all([db.attempts.clear(), db.cards.clear(), db.voices.clear(), db.drafts.clear(), db.settings.where('key').notEqual('unlocked').delete(), db.extra.clear(), db.myWords.clear(), db.stars.clear(), db.marks.clear(), db.gone.clear()])
      await db.attempts.bulkAdd(b.attempts)
      await db.cards.bulkAdd(b.cards)
      await db.voices.bulkAdd(b.voices)
      await db.drafts.bulkAdd(b.drafts)
      await db.settings.bulkAdd(b.settings)
      await db.extra.bulkAdd(b.extra)
      await db.myWords.bulkAdd(b.myWords)
      await db.stars.bulkAdd(b.stars)
      await db.marks.bulkAdd(b.marks)
      await db.gone.bulkAdd(b.gone)
    })
  } catch {
    return { ok: false }
  }
  await settleWords().catch(() => undefined)
  return { ok: true, attempts: b.attempts.length, cards: b.cards.length }
}
