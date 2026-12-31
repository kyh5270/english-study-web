import { CheckIcon } from '@phosphor-icons/react'
import { setSetting } from '../data/store'
import { daysBetween } from '../domain/day'
import { EXAM_NAME, knownUntil, shortDate, signup, upcoming, type Exam, type ExamKind } from '../domain/exams'
import type { Goal } from '../domain/planner'

const KINDS = ['speaking', 'teps'] as const
const SITE: Record<ExamKind, string> = { speaking: 'https://www.toeicswt.co.kr/', teps: 'https://www.teps.or.kr/' }
export const mineOf = (goal: Goal, kind: ExamKind) => (kind === 'teps' ? goal.tepsDate : goal.speakingDate)
const weekday = (day: string) => new Date(`${day}T00:00`).toLocaleDateString('ko-KR', { weekday: 'short' })
const left = (today: string, day: string) => { const n = daysBetween(today, day); return n === 0 ? '오늘' : n > 0 ? `D-${n}` : '지남' }

/** 달력 칸에 붙는 시험 이름. 내 시험만 채워서 눈에 띄게 한다. */
export function ExamTags({ exams, goal }: { exams: readonly Exam[]; goal: Goal }) {
  return <span className="exam-tags" aria-hidden="true">{exams.map((e) => <span key={e.kind} data-track={e.kind} className={mineOf(goal, e.kind) === e.day ? 'mine' : ''}>{EXAM_NAME[e.kind]}</span>)}</span>
}
/** 고른 날에 있는 시험의 접수와 발표, 그리고 내 시험으로 정하기 */
export function DayExams({ exams, goal, now }: { exams: readonly Exam[]; goal: Goal; now: string }) {
  const today = now.slice(0, 10)
  return exams.map((e) => {
    const mine = mineOf(goal, e.kind) === e.day
    return (
      <div key={e.kind} data-track={e.kind} className="exam-day">
        <div className="row between"><h3>{e.name}</h3><strong className="num">{left(today, e.day)}</strong></div>
        <p>{signup(e, now).text}<br /><span className="small">성적 발표 {shortDate(e.result)}</span></p>
        {e.day >= today && <button type="button" className={mine ? 'btn main' : 'btn'} aria-pressed={mine} onClick={() => void setSetting('goal', { ...goal, [e.kind === 'teps' ? 'tepsDate' : 'speakingDate']: mine ? null : e.day })}>{mine && <CheckIcon size={18} weight="bold" aria-hidden="true" />}{mine ? '내 시험으로 정함' : '내 시험으로 정하기'}</button>}
      </div>
    )
  })
}
export function NextExams({ exams, goal, now, onPick }: { exams: readonly Exam[]; goal: Goal; now: string; onPick: (day: string) => void }) {
  return (
    <section className="panel stack" aria-label="다가오는 시험">
      <h2>다가오는 시험</h2>
      <div className="exam-next">
        {KINDS.map((kind) => (
          <div key={kind} data-track={kind}>
            <h3>{kind === 'teps' ? 'TEPS' : '토익 스피킹'}</h3>
            <ul>{upcoming(exams, kind, now, mineOf(goal, kind)).map((e) => <li key={e.day}><button type="button" onClick={() => onPick(e.day)}><span><strong>{shortDate(e.day)} ({weekday(e.day)})</strong>{mineOf(goal, kind) === e.day && <em>내 시험</em>}<span className="small muted">{signup(e, now).text}</span></span><strong className="num">{left(now.slice(0, 10), e.day)}</strong></button></li>)}</ul>
            <p className="small muted">{shortDate(knownUntil(exams, kind))} 시험까지 나와 있다. <a href={SITE[kind]} target="_blank" rel="noreferrer">공식 사이트</a></p>
          </div>
        ))}
      </div>
      <p className="small muted">2026년 12월 31일에 확인한 일정이다. TEPS는 공식 사이트가 열리지 않아 안내 사이트의 표를 따랐다. 바뀔 수 있으니 접수하기 전에 공식 사이트에서 다시 확인한다.</p>
    </section>
  )
}
