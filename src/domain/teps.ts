import type { Line } from './voice'
import type { TepsPart, TepsUnit } from './content'
import { TEPS_SECTIONS, type TepsSectionId } from './exam-spec'

export interface TepsItem { unit: TepsUnit; question: number; number: number; key: string }

const LETTERS = 'ABCD'
/** 한 문항을 들려줄 순서. 짧은 대화는 질문 없이, 긴 담화는 두 번 읽는다. 따로 떼어 물을 때(alone)는 둘째 문항에도 담화를 들려준다. */
export function listeningLines(item: TepsItem, withOptions: boolean, alone = false): Line[] {
  const q = item.unit.questions[item.question]!
  const script = alone || item.question === 0 ? (item.unit.script ?? []) : []
  const { part } = item.unit
  return [
    ...script,
    ...(part === 'L1' || part === 'L2' ? [] : [{ who: 'N' as const, text: q.prompt }]),
    ...(part === 'L4' || part === 'L5' ? script : []),
    ...(withOptions ? q.options.map((o, i) => ({ who: 'N' as const, text: `${LETTERS[i]}. ${o}` })) : []),
  ]
}
export function toItems(units: readonly TepsUnit[]): TepsItem[] {
  let number = 0
  return units.flatMap((unit) => unit.questions.map((_, question) => ({ unit, question, number: ++number, key: `${unit.id}:${question}` })))
}
export function sectionItems(units: readonly TepsUnit[], section: TepsSectionId, set: number): TepsItem[] {
  return toItems(TEPS_SECTIONS[section].parts.flatMap((part) => units.filter((u) => u.set === set && u.part === part)))
}
/** 안 푼 문항, 오래전에 푼 문항 순으로 고른다. */
export function drillItems(units: readonly TepsUnit[], part: TepsPart, lastSeen: ReadonlyMap<string, number>, count: number): TepsItem[] {
  const pool = units.filter((u) => u.part === part)
  const order = pool.map((unit, i) => ({ unit, i, seen: lastSeen.get(unit.id) ?? 0 })).sort((a, b) => a.seen - b.seen || a.i - b.i)
  const picked: TepsUnit[] = []
  let questions = 0
  for (const { unit } of order) {
    if (questions >= count) break
    picked.push(unit)
    questions += unit.questions.length
  }
  return toItems(picked)
}
