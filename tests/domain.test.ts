import { describe, expect, it } from 'vitest'
import { Rating, type Grade } from 'ts-fsrs'
import type { SpeakingUnit, TepsUnit } from '../src/domain/content'
import { addDays, dayKey, daysBetween, yearDays } from '../src/domain/day'
import { wordDiff } from '../src/domain/diff'
import { paceSeconds, SPEAKING, TEPS_PART, TEPS_PARTS_LIST, TEPS_SECTIONS, TEPS_STAGES } from '../src/domain/exam-spec'
import { feedbackPrompt, parseFeedback } from '../src/domain/feedback'
import { morePrompt, parseMore } from '../src/domain/more'
import { peaks } from '../src/domain/peaks'
import { eul } from '../src/domain/particle'
import { minutesLeft, planDay, planProgress, type Goal } from '../src/domain/planner'
import { partStats, weakFirst, type Attempt } from '../src/domain/progress'
import { intervalLabel, newCard, recall, review } from '../src/domain/srs'
import { drillItems } from '../src/domain/teps'
import { mockSteps } from '../src/domain/timeline'

const unit = (part: SpeakingUnit['part'], n: number) => ({ id: `${part}-${n}`, part, mock: 1 }) as SpeakingUnit
const goal: Goal = { minutes: 40, speakingDate: null, tepsDate: null }
const attempt = (o: Partial<Attempt>): Attempt => ({ at: 1, day: '2027-01-05', track: 'teps', part: 'G1', unitId: 'x', question: 0, score: 1, seconds: 10, tag: '', mode: 'drill', ...o })

describe('시험 규격', () => {
  it('토익 스피킹 11문항의 모든 단계가 규격과 같다', () => {
    const units = [unit('read', 1), unit('read', 2), unit('picture', 1), unit('picture', 2), unit('respond', 1), unit('info', 1), unit('opinion', 1)]
    const steps = mockSteps(units, 1)
    expect(steps.map((s) => [s.number, s.kind, s.seconds])).toEqual([
      [1, 'prep', 45], [1, 'answer', 45], [2, 'prep', 45], [2, 'answer', 45],
      [3, 'prep', 45], [3, 'answer', 30], [4, 'prep', 45], [4, 'answer', 30],
      [5, 'prep', 3], [5, 'answer', 15], [6, 'prep', 3], [6, 'answer', 15], [7, 'prep', 3], [7, 'answer', 30],
      [8, 'study', 45], [8, 'prep', 3], [8, 'answer', 15], [9, 'prep', 3], [9, 'answer', 15], [10, 'prep', 3], [10, 'answer', 30],
      [11, 'prep', 45], [11, 'answer', 60],
    ])
    expect(Object.values(SPEAKING).map((s) => s.max)).toEqual([3, 3, 3, 3, 5])
  })
  it('문항이 모자라면 모의를 시작하지 않는다', () => {
    expect(() => mockSteps([unit('read', 1)], 1)).toThrow(/부족/)
  })
  it('TEPS는 135문항 105분이다', () => {
    const sections = Object.values(TEPS_SECTIONS)
    expect(TEPS_STAGES.map((s) => [s.questions, s.minutes])).toEqual([[40, 40], [95, 65]])
    for (const s of TEPS_STAGES) expect(s.sections.reduce((n, id) => n + TEPS_SECTIONS[id].questions, 0)).toBe(s.questions)
    for (const s of sections) expect(s.parts.reduce((n, p) => n + TEPS_PART[p].questions, 0)).toBe(s.questions)
    expect(paceSeconds('L1')).toBeNull()
    const planned = TEPS_PARTS_LIST.reduce((sum, p) => sum + (paceSeconds(p) ?? 0) * TEPS_PART[p].questions, 0) / 60
    expect(planned).toBeGreaterThan(58)
    expect(planned).toBeLessThanOrEqual(62)
  })
})

describe('날짜', () => {
  it('해와 윤년을 넘는다', () => {
    expect([yearDays(2027).length, yearDays(2028).length]).toEqual([365, 366])
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(daysBetween('2027-02-28', '2027-03-01')).toBe(1)
    expect(dayKey(new Date(2027, 0, 2, 23, 59))).toBe('2027-01-02')
  })
})

describe('계획', () => {
  it('어떤 조합에서도 시간 합이 목표와 같고 항목이 1분 이상이다', () => {
    for (const minutes of [20, 40, 60] as const)
      for (const due of [0, 1, 7, 200])
        for (const speakingDate of [null, '2027-01-01', '2027-01-10', '2027-12-01']) {
          const items = planDay({ ...goal, minutes, speakingDate }, [], due, '2027-01-06')
          expect(items.reduce((n, i) => n + i.minutes, 0)).toBe(minutes)
          expect(items.every((i) => i.minutes >= 1)).toBe(true)
        }
  })
  it('시험이 가까운 영역을 먼저 놓는다', () => {
    expect(planDay({ ...goal, minutes: 20, tepsDate: '2027-01-10' }, [], 0, '2027-01-06')[0]?.track).toBe('teps')
    expect(planDay({ ...goal, minutes: 20, speakingDate: '2027-01-10' }, [], 0, '2027-01-06')[0]?.track).toBe('speaking')
  })
  it('오늘 푼 기록 때문에 오늘 계획이 바뀌지 않는다', () => {
    const before = planDay(goal, [], 0, '2027-01-06')
    const after = planDay(goal, Array.from({ length: 20 }, () => attempt({ day: '2027-01-06', score: 0 })), 0, '2027-01-06')
    expect(after).toEqual(before)
  })
  it('새 단어를 넣어도 시간 합이 목표와 같고, 나흘 동안 네 영역을 돈다', () => {
    const tracks = new Set<string>()
    for (const minutes of [20, 40, 60] as const)
      for (const words of [6, 12, 20])
        for (const [due, day] of [[0, '04'], [3, '05'], [400, '06'], [0, '07']] as const) {
          const items = planDay({ ...goal, minutes }, [], due, `2027-01-${day}`, words)
          expect(items.reduce((n, i) => n + i.minutes, 0)).toBe(minutes)
          expect(items.every((i) => i.minutes >= 1)).toBe(true)
          tracks.add(items.find((i) => i.part === 'word')!.track)
        }
    expect(tracks.size).toBe(4)
  })
  it('조금만 하면 남은 시간이 줄고, 충분히 하거나 다 비우면 끝난다', () => {
    const day = '2027-01-06'
    const plan = planDay(goal, [], 3, day, 12)
    const main = plan.find((i) => i.track === 'speaking')!
    const at = (minutes: number) => planProgress(plan, [attempt({ day, track: 'speaking', part: main.part, seconds: minutes * 60 })], day, { cards: 3, words: 12 })
    expect(minutesLeft(at(0))).toBe(40)
    expect(minutesLeft(at(5))).toBe(35)
    expect(at(5).find((i) => i.track === 'speaking' && i.part === main.part)!.done).toBe(false)
    expect(at(main.minutes).find((i) => i.track === 'speaking' && i.part === main.part)!.done).toBe(true)
    const empty = planProgress(plan, [], day, { cards: 0, words: 0 })
    expect(empty.filter((i) => i.done).map((i) => i.part)).toEqual(['', 'word'])
  })
  it('밀린 단어 복습이 가장 많은 영역을 오늘 하고, 다 해야 끝난다', () => {
    const plan = planDay(goal, [], 0, '2027-01-06', 12, { teps: 3, writing: 30 })
    const word = plan.find((i) => i.part === 'word')!
    expect(word).toMatchObject({ track: 'writing', label: '새 단어 12개와 복습' })
    expect(plan.reduce((n, i) => n + i.minutes, 0)).toBe(goal.minutes)
    const done = (dueWords: { writing?: number }) => planProgress(plan, [], '2027-01-06', { cards: 0, words: 0, dueWords }).find((i) => i.part === 'word')!.done
    expect([done({ writing: 5 }), done({})]).toEqual([false, true])
    expect(planDay(goal, [], 0, '2027-01-06', 0, { teps: 3 }).find((i) => i.part === 'word')).toMatchObject({ track: 'teps', label: '단어 복습' })
  })
  it('풀어 본 약한 파트가 먼저, 안 풀어 본 파트가 뒤에 온다', () => {
    const list = [...Array.from({ length: 10 }, () => attempt({ part: 'V1', score: 0 })), ...Array.from({ length: 10 }, () => attempt({ part: 'R1' }))]
    expect(weakFirst(partStats(list)).slice(0, 2).map((s) => s.part)).toEqual(['V1', 'R1'])
  })
  it('받침에 맞춰 을과 를을 붙인다', () => {
    expect(['빈칸', '대화 어휘', '짧은 지문'].map(eul)).toEqual(['빈칸을', '대화 어휘를', '짧은 지문을'])
  })
  it('한 번 틀렸다고 최약점이 되지 않는다', () => {
    const list = [attempt({ part: 'G1', score: 0 }), ...Array.from({ length: 10 }, (_, i) => attempt({ part: 'V1', score: i < 3 ? 1 : 0 }))]
    const s = Object.fromEntries(partStats(list).map((p) => [p.part, p.score]))
    expect(s.V1).toBeLessThan(s.G1!)
  })
})

describe('복습', () => {
  it('맞히면 간격이 늘고 틀리면 짧아진다', () => {
    let card = newCard({ id: 'a', source: 'teps', front: 'f', back: 'b', note: '' }, new Date('2027-01-01'))
    const gaps: number[] = []
    for (let i = 0; i < 6; i++) {
      const now = new Date(card.due)
      card = review(card, Rating.Good, now)
      gaps.push(card.due - now.getTime())
    }
    expect(gaps.at(-1)).toBeGreaterThan(gaps[1]!)
    expect(review(card, Rating.Again, new Date(card.due)).due - card.due).toBeLessThan(gaps.at(-1)!)
    expect(intervalLabel(card, Rating.Again, new Date(card.due))).toMatch(/분|시간|일/)
  })
  it('복습함은 모름만 오늘 다시 묻고, 어떤 순서로 눌러 온 카드든 떠올리면 내일 이후로 간다', () => {
    const day = 86_400_000
    const now = new Date('2027-01-01T09:00:00')
    const walk = (card: ReturnType<typeof newCard>, at: Date, depth: number) => {
      const due = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy].map((g) => recall(card, g as Grade, at))
      expect(due[0]!.due - at.getTime()).toBe(600_000)
      expect(due[1]!.due - at.getTime()).toBeGreaterThanOrEqual(day)
      expect(due.map((d) => d.due)).toEqual(due.map((d) => d.due).sort((a, b) => a - b))
      if (depth) for (const next of due) walk(next, new Date(next.due), depth - 1)
    }
    const fresh = newCard({ id: 'talk:a:b', source: 'talk', front: '', back: '', note: '' }, now)
    walk(fresh, now, 3)
    for (const old of [Rating.Again, Rating.Hard, Rating.Good] as const) walk(review(fresh, old, now), new Date(now.getTime() + 900_000), 2)
  })
})

describe('AI 피드백', () => {
  const good = { summary: '좋다', corrections: [{ original: 'a', better: 'b', why: 'c' }], upgraded: 'B.', next: '연습' }
  it('코드 블록과 설명이 섞여도 읽는다', () => {
    expect(parseFeedback(`결과입니다\n\`\`\`json\n${JSON.stringify(good)}\n\`\`\`\n끝`)).toEqual({ ok: true, value: good })
  })
  it.each(['', '그냥 글', '{"summary":', '{"summary":"x"}', '{}'])('잘못된 답 %j은 거절한다', (raw) => {
    expect(parseFeedback(raw).ok).toBe(false)
  })
  it('프롬프트에 과제와 답안이 들어간다', () => {
    const p = feedbackPrompt({ kind: 'k', task: 'TASK', answer: 'ANSWER', criteria: 'c' })
    expect(p).toContain('TASK')
    expect(p).toContain('ANSWER')
  })
})

describe('문항 더하기', () => {
  const unit = { passage: 'He ____ yesterday.', questions: [{ prompt: 'p', options: ['a', 'b', 'c', 'd'], answer: 0, explain: 'e', tag: '시제' }], vocab: [] }
  it('맞는 문항만 받고 같은 문항은 같은 id가 된다', () => {
    const one = parseMore('G2', JSON.stringify([unit]))
    const two = parseMore('G2', `설명 [참고] 없음\n${JSON.stringify([unit])}`.replace('[참고]', ''))
    expect(one.ok && one.units[0]?.set).toBe(0)
    expect(one).toEqual(two)
  })
  it.each([
    ['빈칸 없음', [{ ...unit, passage: 'x' }]], ['보기 중복', [{ ...unit, questions: [{ ...unit.questions[0], options: ['a', 'A', 'c', 'd'] }] }]],
    ['모르는 꼬리표', [{ ...unit, questions: [{ ...unit.questions[0], tag: '동명사' }] }]],
    ['정답 범위', [{ ...unit, questions: [{ ...unit.questions[0], answer: 4 }] }]], ['빈 배열', []], ['질문 둘', [{ ...unit, questions: [...unit.questions, ...unit.questions] }]],
  ])('%s은 거절한다', (_, value) => { expect(parseMore('G2', JSON.stringify(value)).ok).toBe(false) })
  it('청해에는 대본이 있어야 하고 약한 태그가 요청문에 들어간다', () => {
    expect(parseMore('L1', JSON.stringify([unit])).ok).toBe(false)
    expect(morePrompt('G2', ['가정법'])).toContain('가정법')
  })
})

describe('도구', () => {
  it('차이를 합치면 원문과 수정문이 복원된다', () => {
    const a = 'I go to school yesterday with my friend'
    const b = 'I went to school yesterday with a friend of mine'
    const parts = wordDiff(a, b)
    const join = (skip: string) => parts.filter((p) => p.kind !== skip).map((p) => p.text).join(' ')
    expect([join('add'), join('del')]).toEqual([a, b])
  })
  it('파형은 24칸이고 무음은 0이다', () => {
    expect(peaks(new Float32Array(1000))).toEqual(Array(24).fill(0))
    expect(Math.max(...peaks(Float32Array.from({ length: 4800 }, (_, i) => Math.sin(i) * (i / 4800))))).toBe(1)
  })
  it('안 푼 유닛을 먼저 고르고 유닛을 쪼개지 않는다', () => {
    const units = ['a', 'b', 'c'].map((id) => ({ id, part: 'R4', set: 0, questions: [{}, {}] }) as unknown as TepsUnit)
    expect(drillItems(units, ['R4'], new Map([['a', 5]]), 3).map((i) => i.unit.id)).toEqual(['b', 'b', 'c', 'c'])
    expect(drillItems([{ ...units[0]!, set: 1 }], ['R4'], new Map(), 3)).toEqual([])
  })
})
