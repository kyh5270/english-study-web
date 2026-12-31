import { addDays } from './day'

export type ExamKind = 'speaking' | 'teps'
/** 접수 시각이 없는 날짜는 그날 끝까지로 본다. late는 추가접수, result는 성적 발표다. */
export interface Exam { kind: ExamKind; day: string; name: string; apply: readonly string[]; late?: readonly string[]; result: string }
export interface Signup { open: boolean; closed: boolean; text: string }

export const EXAM_NAME: Record<ExamKind, string> = { speaking: '토스', teps: '텝스' }
/** '2027-01-13 10:00'을 '1월 13일 10시'로 읽는다. */
export function shortDate(at: string): string {
  const [day = '', time] = at.split(' ')
  const [, m, d] = day.split('-').map(Number)
  const [h, min] = (time ?? '').split(':').map(Number)
  return `${m}월 ${d}일${time ? ` ${h}시${min ? ` ${min}분` : ''}` : ''}`
}
/** now는 'YYYY-MM-DD HH:mm'이다. */
export function signup(exam: Exam, now: string): Signup {
  for (const [name, span] of [['접수', exam.apply], ['추가접수', exam.late]] as const) {
    const [from, to] = span ?? []
    if (!from || !to) continue
    if (now < from) return { open: false, closed: false, text: `${shortDate(from)}부터 ${name}` }
    if (now <= (to.includes(' ') ? to : `${to} 23:59`)) return { open: true, closed: false, text: `${name} 중, ${shortDate(to)}까지` }
  }
  return { open: false, closed: true, text: '접수 마감' }
}
/** 아직 신청할 수 있는 가까운 시험. 내가 고른 시험은 접수가 끝나도 남긴다. */
export function upcoming(exams: readonly Exam[], kind: ExamKind, now: string, mine: string | null, count = 3): Exam[] {
  const left = exams.filter((e) => e.kind === kind && e.day >= now.slice(0, 10) && (e.day === mine || !signup(e, now).closed))
  const near = left.slice(0, count)
  const own = left.find((e) => e.day === mine)
  return own && !near.includes(own) ? [...near, own] : near
}
/** 일정이 확인된 마지막 날 다음 날부터는 알 수 없다. */
export const knownUntil = (exams: readonly Exam[], kind: ExamKind): string => exams.reduce((last, e) => (e.kind === kind && e.day > last ? e.day : last), addDays('2027-01-01', -1))
