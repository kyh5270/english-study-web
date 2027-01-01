import { expect, it } from 'vitest'
import { lastTakes, meanMark, pastOf, itemKey, unitKey } from '../src/domain/past'
import type { Attempt } from '../src/domain/progress'

const attempt = (unitId: string, question: number, at: number, score: number): Attempt => ({ unitId, question, at, score, day: '2027-01-01', track: 'speaking', part: 'respond', seconds: 15, tag: '', mode: 'drill' })
const list = [attempt('a', 0, 100, 0), attempt('a', 1, 100, 0), attempt('b', 0, 150, 1), attempt('a', 0, 200, 1), attempt('a', 1, 200, 0.5)]

it('문제마다 마지막에 푼 점수와 푼 횟수를 최근 것부터 준다', () => {
  expect(pastOf(list, unitKey)).toEqual([{ key: 'a', part: 'respond', at: 200, before: 100, times: 2, rate: 0.75 }, { key: 'b', part: 'respond', at: 150, before: 0, times: 1, rate: 1 }])
  expect(pastOf(list, itemKey).map((p) => [p.key, p.rate])).toEqual([['a:0', 1], ['a:1', 0.5], ['b:0', 1]])
})
it('마지막에 푼 때의 녹음만 고르고, 채점하지 않은 새 녹음은 섞지 않는다', () => {
  const mark = (total: number) => ({ total, max: 60 })
  const takes = [{ at: 90, question: 0, mark: mark(10) }, { at: 190, question: 0, mark: mark(40) }, { at: 191, question: 1, mark: mark(30) }, { at: 210, question: 1, mark: mark(50), again: true as const }, { at: 300, question: 0, mark: mark(1) }]
  const last = lastTakes(takes, { at: 200, before: 100 })
  expect([...last].map(([q, t]) => [q, t.at])).toEqual([[0, 190], [1, 210]])
  expect(meanMark(last, 2)).toEqual({ total: 45, max: 60 })
  expect(meanMark(last, 3)).toBeNull()
})
