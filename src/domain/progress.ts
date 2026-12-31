import type { SpeakingPart, TepsPart } from './content'
import { SPEAKING, TEPS_PART, TEPS_PARTS_LIST, paceSeconds } from './exam-spec'

export type Track = 'speaking' | 'teps' | 'talk' | 'writing'
export interface Attempt {
  id?: number
  at: number
  day: string
  track: Track
  /** 파트 이름 또는 상황 분류 */
  part: string
  unitId: string
  question: number
  /** 0~1. TEPS는 정답 여부, 나머지는 자기 채점 */
  score: number
  seconds: number
  tag: string
  mode: 'drill' | 'mock'
  mock?: number
}

export interface PartStat { track: 'speaking' | 'teps'; part: string; label: string; count: number; score: number; slow: number }

/** 최근 40개만 보고, 표본이 적으면 50% 쪽으로 당겨 한두 번의 실수에 흔들리지 않게 한다. */
export function partStats(attempts: readonly Attempt[]): PartStat[] {
  const parts: { track: 'speaking' | 'teps'; part: string; label: string }[] = [
    ...(Object.keys(SPEAKING) as SpeakingPart[]).map((part) => ({ track: 'speaking' as const, part, label: SPEAKING[part].label })),
    ...TEPS_PARTS_LIST.map((part) => ({ track: 'teps' as const, part, label: TEPS_PART[part].label })),
  ]
  return parts.map((p) => {
    const recent = attempts.filter((a) => a.track === p.track && a.part === p.part).sort((a, b) => b.at - a.at).slice(0, 40)
    const pace = p.track === 'teps' ? paceSeconds(p.part as TepsPart) : null
    return {
      ...p,
      count: recent.length,
      score: (recent.reduce((sum, a) => sum + a.score, 0) + 2) / (recent.length + 4),
      slow: pace && recent.length ? recent.filter((a) => a.seconds > pace).length / recent.length : 0,
    }
  })
}

/** 풀어 본 파트를 약한 순서로 앞에, 안 풀어 본 파트를 뒤에 둔다. 맞혀도 느리면 실전에서 점수를 잃으므로 감점한다. */
export const priority = (s: PartStat) => s.score - s.slow * 0.2
export const weakFirst = (stats: readonly PartStat[]): PartStat[] => [...stats].sort((a, b) => Number(a.count === 0) - Number(b.count === 0) || priority(a) - priority(b))

export const rawRate = (attempts: readonly Attempt[]): number | null =>
  attempts.length ? attempts.reduce((s, a) => s + a.score, 0) / attempts.length : null

export function minutesByDay(attempts: readonly Attempt[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const a of attempts) out.set(a.day, (out.get(a.day) ?? 0) + a.seconds / 60)
  return out
}
