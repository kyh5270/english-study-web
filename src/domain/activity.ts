import { addDays, daysBetween, weekOf } from './day'
import type { Attempt, Track } from './progress'

const TRACKS = ['talk', 'writing', 'speaking', 'teps'] as const satisfies readonly Track[]
export const ACTIVITIES = [...TRACKS, 'word-talk', 'word-writing', 'word-speaking', 'word-teps', 'review'] as const
export type Activity = (typeof ACTIVITIES)[number]
export const ACTIVITY_NAME: Record<Activity, string> = {
  talk: '회화', writing: '작문', speaking: '토스', teps: '텝스',
  'word-talk': '회화 단어', 'word-writing': '작문 단어', 'word-speaking': '토스 단어', 'word-teps': '텝스 단어', review: '복습',
}
export interface Mark { day: string; activity: Activity; at?: number }
/** count는 푼 문항이나 단어 수다. 앱 밖에서 하고 직접 표시한 것은 0이다. */
export interface Done { count: number; minutes: number; marked: boolean }

export const activityOf = (a: Pick<Attempt, 'track' | 'part'>): Activity => (a.part === 'review' ? 'review' : a.part === 'word' ? `word-${a.track}` : a.track)

export function byDay(attempts: readonly Attempt[], marks: readonly Mark[]): Map<string, Map<Activity, Done>> {
  const out = new Map<string, Map<Activity, Done>>()
  const slot = (day: string, activity: Activity): Done => {
    const list = out.get(day) ?? new Map<Activity, Done>()
    out.set(day, list)
    const done = list.get(activity) ?? { count: 0, minutes: 0, marked: false }
    list.set(activity, done)
    return done
  }
  for (const a of attempts) {
    const done = slot(a.day, activityOf(a))
    done.count += 1
    done.minutes += a.seconds / 60
  }
  for (const m of marks) slot(m.day, m.activity).marked = true
  return out
}
/** 월요일부터 시작하는 한 달. 앞뒤 달의 자리는 null이다. */
export function monthCells(month: string): (string | null)[] {
  const first = `${month}-01`
  const days = daysBetween(first, `${shiftMonth(month, 1)}-01`)
  const lead = weekOf(first).indexOf(first)
  const cells = [...Array.from({ length: lead }, () => null), ...Array.from({ length: days }, (_, i) => addDays(first, i))]
  return [...cells, ...Array.from({ length: (7 - (cells.length % 7)) % 7 }, () => null)]
}
export function shiftMonth(month: string, by: number): string {
  const [y = 0, m = 1] = month.split('-').map(Number)
  const at = y * 12 + (m - 1) + by
  return `${Math.floor(at / 12)}-${String((at % 12) + 1).padStart(2, '0')}`
}
/** 오늘까지 이어서 한 날 수. 오늘 아직 안 했으면 어제까지 센다. */
export function streak(done: ReadonlyMap<string, unknown>, today: string): number {
  let day = done.has(today) ? today : addDays(today, -1)
  let n = 0
  for (; done.has(day); day = addDays(day, -1)) n += 1
  return n
}
