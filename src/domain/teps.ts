import type { Line } from './voice'
import type { TepsPart, TepsUnit } from './content'
import { TEPS_SECTIONS, TEPS_STAGES, type TepsSectionId } from './exam-spec'

export interface TepsItem { unit: TepsUnit; question: number; number: number; key: string }

const LETTERS = 'ABCD'
/** 한 문항을 들려줄 순서. 짧은 대화는 질문 없이 읽고, 담화는 질문과 함께 두 번 읽는다. 보기는 늘 한 번이다. 따로 떼어 물을 때(alone)는 둘째 문항에도 담화를 들려준다. */
export function listeningLines(item: TepsItem, withOptions: boolean, alone = false): Line[] {
  const { part, script = [], questions } = item.unit
  const say = (text: string) => ({ who: 'N' as const, text })
  const own = say(questions[item.question]!.prompt)
  const lead = alone || item.question === 0
  const asked = alone ? [own] : questions.map((q) => say(q.prompt))
  const body = part === 'L1' || part === 'L2' ? script : part === 'L3' ? [...(lead ? script : []), own] : lead ? [...script, ...asked, ...script, own] : [own]
  return [...body, ...(withOptions ? questions[item.question]!.options.map((o, i) => say(`${LETTERS[i]}. ${o}`)) : [])]
}
export function toItems(units: readonly TepsUnit[]): TepsItem[] {
  let number = 0
  return units.flatMap((unit) => unit.questions.map((_, question) => ({ unit, question, number: ++number, key: `${unit.id}:${question}` })))
}
export function sectionItems(units: readonly TepsUnit[], section: TepsSectionId, set: number): TepsItem[] {
  return toItems(TEPS_SECTIONS[section].parts.flatMap((part) => units.filter((u) => u.set === set && u.part === part)))
}
/** 모의시험 문항은 미리 풀지 않게 뺀다. 안 푼 문항, 오래전에 푼 문항 순으로 고른다. 약점(tag)을 고르면 그것을 묻는 문항만 남긴다. */
export function drillItems(units: readonly TepsUnit[], parts: readonly TepsPart[], lastSeen: ReadonlyMap<string, number>, count: number, tag?: string): TepsItem[] {
  const pool = units.filter((u) => u.set === 0 && parts.includes(u.part) && (tag === undefined || u.questions.some((q) => q.tag === tag)))
  const order = pool.map((unit, i) => ({ unit, i, seen: lastSeen.get(unit.id) ?? 0 })).sort((a, b) => a.seen - b.seen || a.i - b.i)
  const picked: TepsItem[] = []
  for (const { unit } of order) {
    if (picked.length >= count) break
    picked.push(...toItems([unit]).filter((i) => tag === undefined || unit.questions[i.question]!.tag === tag))
  }
  return picked.map((i, n) => ({ ...i, number: n + 1 }))
}

export interface MockState { v: 2; stage: number; at: number; remaining: number; answers: Record<string, number>; spent: Record<string, number>; flags: Record<string, true> }
export const freshMock = (): MockState => ({ v: 2, stage: 0, at: 0, remaining: TEPS_STAGES[0].minutes * 60_000, answers: {}, spent: {}, flags: {} })
/** 어휘·문법과 독해가 나뉘어 있던 때에 풀다 만 시험을 65분 하나로 이어 준다. */
export function readMock(saved: unknown): MockState | null {
  if (typeof saved !== 'object' || saved === null) return null
  if ('v' in saved) return saved as MockState
  const old = saved as { section: number; at: number; remaining: number; answers: Record<string, number>; spent: Record<string, number> }
  const { section, at, remaining, answers, spent } = old
  if (section === 0) return { ...freshMock(), at, remaining, answers, spent }
  return { ...freshMock(), stage: 1, at: section === 1 ? at : at + TEPS_SECTIONS.language.questions, remaining: section === 1 ? remaining + 40 * 60_000 : remaining, answers, spent }
}
