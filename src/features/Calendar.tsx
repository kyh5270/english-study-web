import { useRef, useState } from 'react'
import { CaretLeftIcon, CaretRightIcon, CheckIcon } from '@phosphor-icons/react'
import { Dexie } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { DEFAULT_GOAL, db } from '../data/db'
import { loadExams } from '../data/content'
import { toggleMark } from '../data/store'
import { ACTIVITIES, ACTIVITY_NAME, byDay, monthCells, shiftMonth, streak, type Activity, type Done } from '../domain/activity'
import { dayKey } from '../domain/day'
import { EXAM_NAME, type Exam } from '../domain/exams'
import type { Goal } from '../domain/planner'
import { useMinute } from '../ui/hooks/timing'
import { Loading } from '../ui/kit'
import { DayExams, ExamTags, mineOf, NextExams } from './Exams'

const trackOf = (a: Activity) => a.replace('word-', '')
const linkOf = (a: Activity) => (a.startsWith('word-') ? `#/words/${trackOf(a)}` : `#/${a}`)
const LEARN = ACTIVITIES.slice(0, 4)
const WORDS = ACTIVITIES.slice(4, 8)
const dayName = (day: string) => new Date(`${day}T00:00`).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' })

/** 자리가 늘 같은 점. 윗줄은 학습 네 영역, 아랫줄은 단어 네 영역, 밑줄은 복습이다. */
function Stamp({ done }: { done: ReadonlyMap<Activity, Done> | undefined }) {
  const dot = (a: Activity) => <i key={a} data-track={trackOf(a)} className={done?.has(a) ? 'on' : ''} />
  return <span className="stamp" aria-hidden="true">{LEARN.map(dot)}{WORDS.map(dot)}<i data-track="review" className={done?.has('review') ? 'on line' : 'line'} /></span>
}

function DayList({ day, today, done }: { day: string; today: string; done: ReadonlyMap<Activity, Done> | undefined }) {
  const minutes = Math.round([...(done?.values() ?? [])].reduce((s, d) => s + d.minutes, 0))
  return (
    <section className="panel stack" aria-label="고른 날">
      <div className="row between"><h2>{dayName(day)}</h2><p className="muted">{done ? `${done.size}가지, ${minutes}분` : day > today ? '아직 오지 않은 날' : '기록 없음'}</p></div>
      {day <= today && <ul className="acts">
        {ACTIVITIES.map((a) => {
          const d = done?.get(a)
          const auto = d !== undefined && d.count > 0
          return (
            <li key={a} data-track={trackOf(a)}>
              <span className={d ? 'tick on' : 'tick'} aria-hidden="true">{d && <CheckIcon size={16} weight="bold" />}</span>
              <span><strong>{ACTIVITY_NAME[a]}</strong><span className="muted small">{auto ? `${d.count}${a.startsWith('word-') ? '번 물음' : a === 'review' ? '장' : '문항'}, ${Math.max(1, Math.round(d.minutes))}분` : d ? '직접 표시함' : '안 함'}</span></span>
              {auto ? <span className="muted small">자동 기록</span> : day <= today && <button type="button" className="btn quiet" aria-label={`${ACTIVITY_NAME[a]} ${d ? '표시 지우기' : '했음으로 표시'}`} onClick={() => void toggleMark(day, a)}>{d ? '지우기' : '했음'}</button>}
              {!d && day === today && <a className="btn" href={linkOf(a)} aria-label={`${ACTIVITY_NAME[a]} 하러 가기`}>하기</a>}
            </li>
          )
        })}
      </ul>}
      {day <= today && <p className="muted small">앱에서 한 것은 저절로 남는다. 책이나 강의로 따로 한 날은 "했음"을 눌러 채운다.</p>}
    </section>
  )
}

export default function Calendar() {
  useMinute()
  const at = new Date()
  const today = dayKey(at)
  const now = `${today} ${at.toTimeString().slice(0, 5)}`
  const [month, setMonth] = useState(today.slice(0, 7))
  const [day, setDay] = useState(today)
  const top = useRef<HTMLElement>(null)
  const [only, setOnly] = useState<Activity | null>(null)
  const loaded = useLiveQuery(async () => {
    const [attempts, marks, goal, exams] = await Promise.all([db.attempts.toArray(), db.marks.toArray(), db.settings.get('goal'), Dexie.waitFor(loadExams())])
    return { days: byDay(attempts, marks), goal: (goal?.value as Goal | undefined) ?? DEFAULT_GOAL, exams: Map.groupBy(exams, (e) => e.day), all: exams }
  }, [])
  if (!loaded) return <Loading />
  const { days: data, goal, exams, all } = loaded
  const examsOn = (c: string): readonly Exam[] => exams.get(c) ?? []
  const cells = monthCells(month)
  const inMonth = cells.filter((c): c is string => c !== null && data.has(c))
  const move = (by: number) => { const next = shiftMonth(month, by); setMonth(next); setDay(next === today.slice(0, 7) ? today : `${next}-01`) }
  const [y, m] = month.split('-').map(Number)
  const run = streak(data, today)
  return (
    <div className="stack">
      <div className="row between"><h1>달력</h1><p className="muted">{run > 0 ? `${run}일째 이어서 하는 중` : '오늘 하나만 해도 이어지기 시작한다'}</p></div>
      <div className="cal-page">
        <section ref={top} className="panel stack" aria-label="한 달">
          <div className="row between">
            <button type="button" className="btn quiet" aria-label="이전 달" onClick={() => move(-1)}><CaretLeftIcon size={20} weight="bold" aria-hidden="true" /></button>
            <h2 aria-live="polite">{y}년 {m}월 <span className="muted small">{inMonth.length}일 공부</span></h2>
            <button type="button" className="btn quiet" aria-label="다음 달" onClick={() => move(1)}><CaretRightIcon size={20} weight="bold" aria-hidden="true" /></button>
          </div>
          <div className="cal">
            {[...'월화수목금토일'].map((d) => <span key={d} className="muted small" aria-hidden="true">{d}</span>)}
            {cells.map((c, i) => {
              if (!c) return <span key={`blank-${i}`} />
              const done = data.get(c)
              const names = done ? ACTIVITIES.filter((a) => done.has(a)).map((a) => ACTIVITY_NAME[a]).join(', ') : ''
              const tests = examsOn(c).map((e) => `, ${EXAM_NAME[e.kind]} ${mineOf(goal, e.kind) === c ? '내 시험' : '시험'}`).join('')
              return (
                <button type="button" key={c} className={c === today ? 'now' : ''} aria-pressed={c === day} aria-current={c === today ? 'date' : undefined} aria-label={`${dayName(c)}, ${names ? `${names} 했음` : '기록 없음'}${tests}`} onClick={() => setDay(c)}>
                  <span className="num">{Number(c.slice(8))}</span>
                  {only ? <span className={done?.has(only) ? 'tick on' : 'tick'} data-track={trackOf(only)} aria-hidden="true">{done?.has(only) && <CheckIcon size={16} weight="bold" />}</span> : <Stamp done={done} />}
                  <ExamTags exams={examsOn(c)} goal={goal} />
                </button>
              )
            })}
          </div>
          <DayExams exams={examsOn(day)} goal={goal} now={now} />
          <div className="stack tight">
            <p className="muted small">{only ? `${ACTIVITY_NAME[only]}만 보는 중. 다시 누르면 전체를 본다.` : '하나를 누르면 그 학습만 달력에 표시한다. 숫자는 이번 달에 한 날 수다.'}</p>
            <div className="legend" role="group" aria-label="학습별로 보기">{ACTIVITIES.map((a) => <button type="button" key={a} data-track={trackOf(a)} aria-pressed={only === a} onClick={() => setOnly(only === a ? null : a)}><i className={a.startsWith('word-') ? 'round-dot' : ''} aria-hidden="true" />{ACTIVITY_NAME[a]} <span className="num">{inMonth.filter((c) => data.get(c)?.has(a)).length}</span></button>)}</div>
          </div>
        </section>
        <DayList day={day} today={today} done={data.get(day)} />
        <NextExams exams={all} goal={goal} now={now} onPick={(d) => { setMonth(d.slice(0, 7)); setDay(d); top.current?.scrollIntoView({ block: 'start' }) }} />
      </div>
    </div>
  )
}
