import { joinProgress, type GuideProgress } from '../domain/guide'
import { isGone, toTake } from '../domain/merge'
import { backupSchema, exportBackup, type Backup } from './backup'
import { db, goneId, type Problem } from './db'
import { settleWords } from './words'
import { checkPrivate, readRecords, SyncError, whoOwns, writeRecords } from './github'

type Row<K extends keyof Backup> = Backup[K] extends (infer T)[] ? T : never
/** 화면 밝기나 목소리는 기기마다 다르게 쓰므로 목표, 하루 단어 수, 공부법을 어디까지 봤는지만 옮긴다. */
const SHARED: readonly string[] = ['goal', 'newWords', 'guide']
const TRIES = 4

const attemptKey = (a: Row<'attempts'>) => [a.at, a.track, a.part, a.unitId, a.question, a.mode, a.mock ?? ''].join('|')
const by = <T>(key: (r: T) => string) => (a: T, b: T) => (key(a) < key(b) ? -1 : 1)
const zero = () => 0
/** 기록 번호는 기기마다 따로 매긴다. */
const withoutId = (a: Row<'attempts'>) => {
  const copy = { ...a }
  delete copy.id
  return copy
}

/** 순서와 번호를 맞춰, 기록이 같으면 글자까지 같게 만든다. */
function settle(b: Backup): Backup {
  return {
    ...b, exportedAt: 0,
    attempts: b.attempts.map(withoutId).sort(by(attemptKey)),
    cards: b.cards.toSorted(by((r) => r.id)), voices: b.voices.toSorted(by((r) => r.day)), drafts: b.drafts.toSorted(by((r) => r.taskId)),
    settings: b.settings.filter((s) => SHARED.includes(s.key)).sort(by((r) => r.key)), extra: b.extra.toSorted(by((r) => r.id)),
    myWords: b.myWords.toSorted(by(goneId.myWords)), stars: b.stars.toSorted(by((r) => r.id)), marks: b.marks.toSorted(by(goneId.marks)), gone: b.gone.toSorted(by((r) => r.id)),
  }
}
const snapshot = async () => settle(backupSchema.parse(JSON.parse(await exportBackup(0))))

async function take<T>(table: { bulkPut: (rows: T[]) => PromiseLike<unknown> }, mine: T[], theirs: T[], key: (r: T) => string, stamp: (r: T) => number, tie?: (r: T) => number): Promise<void> {
  const rows = toTake(mine, theirs, key, stamp, tie)
  if (rows.length > 0) await table.bulkPut(rows)
}
/** 받은 기록을 이 기기의 기록에 더하고, 합친 전체를 글자로 돌려준다. 받는 사이 공부한 것도 빠지지 않게 한 번에 한다. */
export async function mergeIn(text: string | null): Promise<string> {
  let theirs: Backup | null = null
  if (text !== null) {
    try {
      theirs = settle(backupSchema.parse(JSON.parse(text)))
    } catch {
      throw new SyncError('newer')
    }
  }
  await db.transaction('rw', [db.attempts, db.cards, db.voices, db.drafts, db.settings, db.extra, db.myWords, db.stars, db.marks, db.gone], async () => {
    if (theirs) {
      const mine = await snapshot()
      await take(db.gone, mine.gone, theirs.gone, (r) => r.id, (r) => r.at)
      await take(db.stars, mine.stars, theirs.stars, (r) => goneId.stars(r), (r) => r.at)
      await take(db.myWords, mine.myWords, theirs.myWords, (r) => goneId.myWords(r), (r) => r.at)
      await take(db.marks, mine.marks, theirs.marks, (r) => goneId.marks(r), (r) => r.at ?? 0)
      await take(db.cards, mine.cards, theirs.cards, (r) => r.id, (r) => r.state.last_review?.getTime() ?? 0, (r) => -r.due)
      await take(db.voices, mine.voices, theirs.voices, (r) => r.day, (r) => r.seconds)
      await take(db.drafts, mine.drafts, theirs.drafts, (r) => r.taskId, (r) => r.at)
      await take(db.settings, mine.settings, theirs.settings, (r) => r.key, (r) => r.at ?? 0)
      const [ours, other] = [mine, theirs].map((b) => b.settings.find((s) => s.key === 'guide'))
      if (ours && other) await db.settings.put({ key: 'guide', value: joinProgress(ours.value as GuideProgress, other.value as GuideProgress), at: Math.max(ours.at ?? 0, other.at ?? 0) })
      await take(db.extra, mine.extra, theirs.extra, (r) => r.id, zero)
      const own = new Set(mine.attempts.map(attemptKey))
      await db.attempts.bulkAdd(theirs.attempts.filter((a) => !own.has(attemptKey(a))))
      const gone = await db.gone.toArray()
      await db.stars.filter(isGone(gone, (r) => goneId.stars(r), (r) => r.at)).delete()
      await db.myWords.filter(isGone(gone, (r) => goneId.myWords(r), (r) => r.at)).delete()
      await db.marks.filter(isGone(gone, (r) => goneId.marks(r), (r) => r.at ?? 0)).delete()
    }
  })
  /** 다른 기기에 남아 있던 옛 이름의 단어가 되살아나지 않게, 올리기 전에 정리한다. 단어장을 못 불러왔으면 다음에 한다. */
  await settleWords().catch(() => undefined)
  return JSON.stringify(await snapshot())
}

let lastSha: string | null = null
/** 이 기기에서 바뀐 것이 없고(changed) 저장소도 그대로면 받거나 합치지 않는다. */
async function exchange(account: { token: string; owner: string }, changed: boolean): Promise<void> {
  const known = changed ? null : lastSha
  lastSha = null
  await checkPrivate(account)
  for (let i = 0; i < TRIES; i += 1) {
    const remote = await readRecords(account, known)
    if (remote === 'same') { lastSha = known; return }
    const all = await mergeIn(remote?.text ?? null)
    if (remote && all === remote.text) { lastSha = remote.sha; return }
    if (await writeRecords(account, all, remote?.sha ?? null)) return
  }
  throw new SyncError('server')
}
const problemOf = (e: unknown): Problem => {
  if (e instanceof SyncError) return e.problem
  throw e
}
/** 여러 창이 한꺼번에 올리지 않게 하나씩 한다. 연결하지 않았으면 아무 데도 보내지 않는다. 올리지 못했으면 false를 돌려준다. */
export const sync = (now = Date.now(), changed = true): Promise<boolean> => navigator.locks.request('english-study-sync', async () => {
  const link = await db.link.get('main')
  if (!link) return true
  try {
    await exchange(link, changed)
    await db.link.update('main', { syncedAt: now, problem: null })
    return true
  } catch (e) {
    await db.link.update('main', { problem: problemOf(e) })
    return false
  }
})
export async function connect(raw: string, now = Date.now()): Promise<Problem | null> {
  const token = raw.trim()
  if (!/^github_pat_\w+$/.test(token)) return 'key'
  try {
    const owner = await whoOwns(token)
    await exchange({ token, owner }, true)
    await db.link.put({ id: 'main', token, owner, syncedAt: now, problem: null })
    return null
  } catch (e) {
    return problemOf(e)
  }
}
export const disconnect = () => db.link.delete('main')
