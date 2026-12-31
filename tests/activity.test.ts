import { expect, it } from 'vitest'
import { byDay, monthCells, shiftMonth, streak } from '../src/domain/activity'
import type { Attempt } from '../src/domain/progress'

const a = (day: string, track: Attempt['track'], part: string): Attempt => ({ at: 0, day, track, part, unitId: 'u', question: 0, score: 1, seconds: 30, tag: '', mode: 'drill' })
it('영역, 단어, 복습을 나눠 세고 직접 표시한 날을 더한다', () => {
  const done = byDay([a('2027-01-04', 'talk', 'daily'), a('2027-01-04', 'talk', 'word'), a('2027-01-04', 'talk', 'word'), a('2027-01-04', 'teps', 'review')], [{ day: '2027-01-03', activity: 'writing' }])
  expect([...done.get('2027-01-04')!].map(([k, v]) => [k, v.count, v.minutes])).toEqual([['talk', 1, 0.5], ['word-talk', 2, 1], ['review', 1, 0.5]])
  expect(done.get('2027-01-03')!.get('writing')).toEqual({ count: 0, minutes: 0, marked: true })
  expect([streak(done, '2027-01-04'), streak(done, '2027-01-05'), streak(done, '2027-01-06')]).toEqual([2, 2, 0])
})
it('달력은 월요일부터 시작하고 윤년과 해 넘김을 지킨다', () => {
  expect(monthCells('2027-01').slice(0, 5)).toEqual([null, null, null, null, '2027-01-01'])
  expect(monthCells('2028-02').filter(Boolean)).toHaveLength(29)
  for (const m of ['2027-01', '2027-02', '2028-02']) expect(monthCells(m).length % 7).toBe(0)
  expect([shiftMonth('2027-01', -1), shiftMonth('2027-12', 1)]).toEqual(['2026-12', '2028-01'])
})
