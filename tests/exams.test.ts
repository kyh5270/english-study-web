import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { z } from 'zod'
import { knownUntil, shortDate, signup, upcoming, type Exam } from '../src/domain/exams'

const day = z.string().regex(/^2027-\d\d-\d\d$/)
const at = z.string().regex(/^202[678]-\d\d-\d\d( \d\d:\d\d)?$/)
const schema: z.ZodType<Exam> = z.strictObject({ kind: z.enum(['speaking', 'teps']), day, name: z.string(), apply: z.tuple([at, at]), late: z.tuple([at, at]).optional(), result: at })
const exams = z.array(schema).parse(JSON.parse(readFileSync('content/exams.json', 'utf8')))
const find = (kind: string, d: string) => { const e = exams.find((x) => x.kind === kind && x.day === d); if (!e) throw new Error(d); return e }

it('시험 일정은 날짜순이고 접수, 시험, 발표 순서가 맞으며 겹치지 않는다', () => {
  expect(exams.map((e) => e.day)).toEqual(exams.map((e) => e.day).toSorted())
  expect(new Set(exams.map((e) => e.kind + e.day)).size).toBe(exams.length)
  for (const e of exams) expect([...e.apply, ...(e.late ?? []), e.day, e.result]).toEqual([...e.apply, ...(e.late ?? []), e.day, e.result].toSorted())
  expect(exams.filter((e) => e.kind === 'teps')).toHaveLength(21)
})
it('접수 전, 접수 중, 추가접수, 마감을 시각까지 가린다', () => {
  const s = find('speaking', '2027-01-16')
  expect(signup(s, '2027-01-13 10:00')).toMatchObject({ open: true, text: '접수 중, 1월 13일 10시까지' })
  expect(signup(s, '2027-01-13 10:01').closed).toBe(true)
  const t = find('teps', '2027-01-30')
  expect(signup(t, '2027-01-10 23:00').text).toBe('접수 중, 1월 10일까지')
  expect(signup(t, '2027-01-11 09:00').text).toBe('1월 13일부터 추가접수')
  expect(signup(t, '2027-01-26 23:59').text).toBe('추가접수 중, 1월 26일까지')
  expect(shortDate('2027-01-06 14:30')).toBe('1월 6일 14시 30분')
})
it('다가오는 시험은 신청할 수 있는 것만 보이고 내 시험은 늘 남는다', () => {
  expect(upcoming(exams, 'speaking', '2027-01-07 11:00', null).map((e) => e.day)).toEqual(['2027-01-16', '2027-01-17', '2027-01-23'])
  expect(upcoming(exams, 'speaking', '2027-01-07 11:00', '2027-01-09').map((e) => e.day)).toContain('2027-01-09')
  expect(upcoming(exams, 'teps', '2027-01-07 11:00', '2027-12-04').map((e) => e.day).at(-1)).toBe('2027-12-04')
  expect([knownUntil(exams, 'speaking'), knownUntil(exams, 'teps')]).toEqual(['2027-06-27', '2027-12-04'])
})
