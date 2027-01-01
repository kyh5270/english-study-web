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

interface Taken { at: number; question: number; mark?: { total: number; max: number }; again?: true; run?: number }
/** 시도를 나눠 적기 전(v1.9.0까지)에 남긴 녹음에서 마지막에 저장한 답을 고른다. 저장한 뒤에 새로 답한 것은 섞지 않는다. */
export function lastTakes<T extends Taken>(all: readonly T[], past: Pick<Past, 'at' | 'before'>): Map<number, T> {
  const takes = all.filter((t) => t.run === undefined)
  const end = Math.min(Infinity, ...takes.filter((t) => !t.again && t.at > past.at).map((t) => t.at))
  const out = new Map<number, T>()
  /** 답을 새로 녹음하면 그 앞의 것은 버린 시도다. 그 답과 이어서 다시 말한 답 가운데 점수를 잰 마지막 것을 쓴다. */
  for (const t of takes.filter((x) => x.at > past.before && x.at < end).sort((a, b) => a.at - b.at)) {
    const old = out.get(t.question)
    if (!old || !t.again || t.mark || !old.mark) out.set(t.question, t)
  }
  return out
}
/** 문항을 모두 기기가 쟀을 때만 평균을 낸다. 일부만 잰 점수를 전체 점수처럼 보이지 않는다. */
export function meanMark(marks: readonly ({ total: number; max: number } | undefined)[]): { total: number; max: number } | null {
  const known = marks.filter((m) => m !== undefined)
  return known.length && known.length === marks.length ? { total: Math.round(known.reduce((s, m) => s + m.total, 0) / known.length), max: known[0]!.max } : null
}
/** 모의시험에서 시간이 모자라 보지도 못한 문항 */
export const unseen = (a: Attempt) => a.mode === 'mock' && a.seconds === 0 && a.score === 0
/** 틀린 지 오래된 것부터 고르되, 같은 지문의 문항은 붙여서 원래 순서로 낸다. */
export function oldestFirst<T extends { at: number; item: { number: number; unit: { id: string } } }>(list: readonly T[], count: number): T[] {
  const picked = [...list].sort((a, b) => a.at - b.at || a.item.number - b.item.number).slice(0, count)
  const turn = new Map<string, number>()
  for (const p of picked) if (!turn.has(p.item.unit.id)) turn.set(p.item.unit.id, turn.size)
  return picked.sort((a, b) => turn.get(a.item.unit.id)! - turn.get(b.item.unit.id)! || a.item.number - b.item.number)
}
