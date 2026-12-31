import { daysBetween } from './day'
import type { Attempt, Track } from './progress'
import { partStats, priority } from './progress'

export type Minutes = 20 | 40 | 60
export interface Goal { minutes: Minutes; speakingDate: string | null; tepsDate: string | null }
export interface PlanItem { track: Track | 'review'; part: string; label: string; minutes: number; reason: string }

const BASE: Record<Track, number> = { speaking: 4, teps: 4, talk: 1.5, writing: 1.5 }
const DAYS_LEFT_BOOST = 42

function trackWeights(goal: Goal, today: string): Record<Track, number> {
  const w = { ...BASE }
  const boost = (track: 'speaking' | 'teps', date: string | null) => {
    if (!date) return
    const left = daysBetween(today, date)
    if (left >= 0 && left <= DAYS_LEFT_BOOST) w[track] += 5 * (1 - left / (DAYS_LEFT_BOOST + 1))
  }
  boost('speaking', goal.speakingDate)
  boost('teps', goal.tepsDate)
  return w
}

const WORD_ORDER: readonly Track[] = ['talk', 'teps', 'speaking', 'writing']
/** 최근 2주에 쓴 시간이 목표 비중보다 가장 적은 영역부터 고른다. 단어는 복습이 가장 많이 밀린 영역을, 밀린 것이 없으면 날마다 다음 영역을 고른다. */
export function planDay(goal: Goal, attempts: readonly Attempt[], dueCards: number, today: string, words = 0, dueWords: Partial<Record<Track, number>> = {}): PlanItem[] {
  const weights = trackWeights(goal, today)
  const total = Object.values(weights).reduce((a, b) => a + b, 0)
  const recent = attempts.filter((a) => a.day !== today && daysBetween(a.day, today) <= 14)
  const spent = { speaking: 0, teps: 0, talk: 0, writing: 0 }
  for (const a of recent) spent[a.track] += Math.max(a.seconds, 15)
  const items: PlanItem[] = []
  let left: number = goal.minutes
  if (dueCards > 0) {
    const minutes = Math.min(Math.ceil(dueCards / 4), Math.round(goal.minutes * 0.3))
    items.push({ track: 'review', part: '', label: `복습 카드 ${dueCards}장`, minutes, reason: '잊기 전에 다시 꺼낼 차례다' })
    left -= minutes
  }
  const offset = daysBetween('2027-01-01', today)
  const rotated = WORD_ORDER.map((_, i) => WORD_ORDER[(((offset + i) % 4) + 4) % 4]!)
  const wordTrack = rotated.reduce((best, t) => ((dueWords[t] ?? 0) > (dueWords[best] ?? 0) ? t : best))
  const again = dueWords[wordTrack] ?? 0
  const wordMinutes = Math.min(Math.ceil(words * 0.6 + again * 0.2), Math.round(goal.minutes * 0.35))
  left -= wordMinutes
  const stats = partStats(attempts.filter((a) => a.day !== today))
  const slots = goal.minutes === 20 ? 1 : goal.minutes === 40 ? 2 : 3
  const sum = Object.values(spent).reduce((a, b) => a + b, 0)
  const chosen = (Object.keys(weights) as Track[])
    .map((track) => ({ track, need: weights[track] / total - (sum ? spent[track] / sum : 0) }))
    .sort((a, b) => b.need - a.need)
    .slice(0, slots)
  const pick = <T,>(list: readonly T[]): T => list[((offset % list.length) + list.length) % list.length] as T
  chosen.forEach(({ track }, i) => {
    const minutes = Math.floor(left / slots) + (i < left % slots ? 1 : 0)
    if (track === 'talk' || track === 'writing') {
      const options = track === 'talk'
        ? [['daily', '일상 회화'], ['travel', '여행 회화'], ['work', '회사 회화']] as const
        : [['email', '메일 쓰기'], ['daily', '일상 글쓰기'], ['report', '보고 쓰기'], ['opinion', '의견 쓰기']] as const
      const [part, label] = pick<readonly [string, string]>(options)
      items.push({ track, part, label, minutes, reason: '최근 2주 동안 비중이 적었다' })
      return
    }
    const mine = stats.filter((s) => s.track === track)
    const untried = mine.filter((s) => s.count < 3)
    const target = untried[0] ?? [...mine].sort((a, b) => priority(a) - priority(b))[0]
    if (!target) return
    const reason = untried.length
      ? '아직 기록이 적어 실력을 확인한다'
      : target.slow > 0.5
        ? `최근 문항의 ${Math.round(target.slow * 100)}%가 권하는 속도보다 느렸다`
        : '최근 성과와 속도를 합쳐 가장 약한 파트다'
    items.push({ track, part: target.part, label: target.label, minutes, reason })
  })
  if (words + again > 0) items.push({ track: wordTrack, part: 'word', label: again === 0 ? `새 단어 ${words}개` : words === 0 ? '단어 복습' : `새 단어 ${words}개와 복습`, minutes: wordMinutes, reason: again > 0 ? '이 영역의 단어 복습이 가장 많이 밀렸다' : '배운 단어의 복습도 함께 나온다' })
  return items
}

export interface PlanStep extends PlanItem { spent: number; done: boolean }
/** 기록에는 푸는 시간만 남고 해설을 읽은 시간은 빠지므로, 계획의 70%를 채우면 끝낸 것으로 본다. */
const ENOUGH = 0.7
export function planProgress(plan: readonly PlanItem[], attempts: readonly Attempt[], today: string, left: { cards: number; words: number; dueWords?: Partial<Record<Track, number>> }): PlanStep[] {
  const mine = attempts.filter((a) => a.day === today)
  return plan.map((i) => {
    const own = mine.filter((a) => (i.track === 'review' ? a.part === 'review' : i.part === 'word' ? a.part === 'word' : a.track === i.track && a.part === i.part))
    const spent = own.reduce((sum, a) => sum + a.seconds, 0) / 60
    const empty = i.track === 'review' ? left.cards === 0 : i.part === 'word' && left.words <= 0 && !left.dueWords?.[i.track]
    return { ...i, spent, done: empty || spent >= i.minutes * ENOUGH }
  })
}
export const minutesLeft = (steps: readonly PlanStep[]) => steps.reduce((sum, i) => sum + (i.done ? 0 : Math.max(1, Math.ceil(i.minutes - i.spent))), 0)
