import { SPEAKING, SPEAKING_ORDER } from './exam-spec'
import type { SpeakingUnit } from './content'

export interface Step {
  unit: SpeakingUnit
  question: number
  number: number
  kind: 'study' | 'prep' | 'answer'
  seconds: number
}

/** 한 유닛을 자료 읽기, 준비, 응답 단계로 편다. first는 첫 문항 번호다. */
export function unitSteps(unit: SpeakingUnit, first = 1): Step[] {
  const spec = SPEAKING[unit.part]
  const steps: Step[] = []
  if (spec.study) steps.push({ unit, question: 0, number: first, kind: 'study', seconds: spec.study })
  spec.answers.forEach((seconds, question) => {
    const at = { unit, question, number: first + question }
    steps.push({ ...at, kind: 'prep', seconds: spec.prep }, { ...at, kind: 'answer', seconds })
  })
  return steps
}

export function mockSteps(units: readonly SpeakingUnit[], mock: number): Step[] {
  const pool = units.filter((u) => u.mock === mock)
  const used = new Set<string>()
  let number = 1
  return SPEAKING_ORDER.flatMap((part) => {
    const unit = pool.find((u) => u.part === part && !used.has(u.id))
    if (!unit) throw new Error(`모의 ${mock}에 ${SPEAKING[part].label} 문항이 부족하다`)
    used.add(unit.id)
    const steps = unitSteps(unit, number)
    number += SPEAKING[part].answers.length
    return steps
  })
}

export function questionText(unit: SpeakingUnit, question: number): string {
  if (unit.part === 'respond' || unit.part === 'info') return unit.questions[question]?.question ?? ''
  if (unit.part === 'opinion') return unit.question
  return unit.part === 'read' ? 'Read the text aloud.' : 'Describe the picture in as much detail as you can.'
}

export function sampleText(unit: SpeakingUnit, question: number): string {
  if (unit.part === 'respond' || unit.part === 'info') return unit.questions[question]?.sample ?? ''
  return unit.part === 'read' ? unit.text : unit.sample
}

/** 문항만 따로 다시 볼 때 필요한 상황과 표를 질문 앞에 붙인 글 */
export function promptText(unit: SpeakingUnit, question: number): string {
  const ask = questionText(unit, question)
  if (unit.part === 'respond') return `${unit.intro}\n\n${ask}`
  if (unit.part !== 'info') return ask
  const t = unit.table
  return [t.heading, ...t.details, '', ...t.rows.map((r) => r.join(' | ')), ...(t.notes.length ? ['', ...t.notes] : []), '', ask].join('\n')
}
