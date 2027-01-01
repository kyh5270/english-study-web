import type { Attempt } from './progress'

/** 한 번이라도 푼 문제. 같은 때 저장한 답을 한 번으로 센다. */
export interface Past { key: string; part: string; at: number; /** 그 앞에 푼 때. 처음이면 0이다. */ before: number; times: number; rate: number }
/** 최근에 푼 것부터 준다. 점수는 마지막에 푼 것만 본다. */
export function pastOf(attempts: readonly Attempt[], keyOf: (a: Attempt) => string): Past[] {
  const own = new Map<string, Attempt[]>()
  for (const a of attempts) { const key = keyOf(a); const list = own.get(key); if (list) list.push(a); else own.set(key, [a]) }
  return [...own].map(([key, list]) => {
    const runs = [...new Set(list.map((a) => a.at))].sort((a, b) => b - a)
    const last = list.filter((a) => a.at === runs[0])
    return { key, part: last[0]!.part, at: runs[0]!, before: runs[1] ?? 0, times: runs.length, rate: last.reduce((s, a) => s + a.score, 0) / last.length }
  }).sort((a, b) => b.at - a.at)
}
export const unitKey = (a: Attempt) => a.unitId
export const itemKey = (a: Attempt) => `${a.unitId}:${a.question}`

interface Taken { at: number; question: number; mark?: { total: number; max: number }; again?: true }
/** 마지막에 푼 답의 녹음을 문항마다 하나씩 고른다. 채점하면서 다시 말한 답이 있으면 그것을 쓴다. */
export function lastTakes<T extends Taken>(takes: readonly T[], past: Pick<Past, 'at' | 'before'>): Map<number, T> {
  const out = new Map<number, T>()
  for (const t of takes) {
    if (t.at <= past.before || (!t.again && t.at > past.at)) continue
    const old = out.get(t.question)
    if (!old || t.at > old.at) out.set(t.question, t)
  }
  return out
}
/** 문항을 모두 기기가 쟀을 때만 평균을 낸다. 일부만 잰 점수를 전체 점수처럼 보이지 않는다. */
export function meanMark(takes: ReadonlyMap<number, Taken>, questions: number): { total: number; max: number } | null {
  const marks = [...takes.values()].flatMap((t) => (t.mark ? [t.mark] : []))
  if (!marks.length || marks.length < questions) return null
  return { total: Math.round(marks.reduce((s, m) => s + m.total, 0) / marks.length), max: marks[0]!.max }
}
