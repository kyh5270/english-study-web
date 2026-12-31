import type { CSSProperties } from 'react'
import { ArrowRightIcon, HeadphonesIcon, CheckIcon } from '@phosphor-icons/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, DEFAULT_GOAL } from '../data/db'
import { dueCards, setSetting } from '../data/store'
import { minutesByDay } from '../domain/progress'
import { dayKey, daysBetween, weekOf } from '../domain/day'
import { planDay, type Goal, type PlanItem } from '../domain/planner'
import { Bars, Loading, Ring, TRACK, WORD_AREAS } from '../ui/kit'
import { Segments } from '../ui/parts'
import { VoiceStrip } from '../ui/VoiceStrip'

const href = (i: PlanItem) => (i.track === 'review' ? '#/review' : i.track === 'talk' || i.track === 'writing' ? `#/${i.track}/next/${i.part}` : `#/${i.track}/drill/${i.part}`)

const nameOf = (i: PlanItem) => (i.track === 'review' ? '복습 카드' : i.label)

function Goals({ goal, today }: { goal: Goal; today: string }) {
  return (
    <section className="panel stack">
      <h2>올해 목표</h2>
      <dl className="stack">
        {([['토익 스피킹', 160, goal.speakingDate], ['TEPS', 327, goal.tepsDate]] as const).map(([name, score, date]) => {
          const left = date ? daysBetween(today, date) : -1
          return <div key={name} className="row between"><dt><strong>{name}</strong><br /><span className="muted small">{left >= 0 ? `시험까지 ${left}일` : '시험일 미정'}</span></dt><dd className="big-num">{score}</dd></div>
        })}
      </dl>
      {!goal.speakingDate && !goal.tepsDate && <p className="small"><a href="#/calendar">달력에서 시험일을 고르면</a> 남은 날에 맞춰 비중이 바뀐다.</p>}
    </section>
  )
}

export function Today() {
  const today = dayKey(new Date())
  const data = useLiveQuery(async () => {
    const [goal, attempts, due, voices] = await Promise.all([db.settings.get('goal'), db.attempts.toArray(), dueCards().count(), db.voices.toArray()])
    return { goal: (goal?.value as Goal | undefined) ?? DEFAULT_GOAL, attempts, due, voices }
  }, [])
  if (!data) return <Loading />
  const { goal, attempts, due, voices } = data
  const plan = planDay(goal, attempts, due, today)
  const doneToday = attempts.filter((a) => a.day === today)
  const isDone = (i: PlanItem) => i.track !== 'review' && doneToday.some((a) => a.track === i.track && a.part === i.part)
  const now = plan.find((i) => !isDone(i)) ?? plan[0]!
  const finished = plan.every(isDone)
  const minutes = minutesByDay(attempts)
  const studied = Math.round(minutes.get(today) ?? 0)
  const voice = voices.at(-1)?.peaks
  const [, m, d] = today.split('-').map(Number)
  const hasMock = attempts.some((a) => a.mode === 'mock')
  const { Icon, label } = TRACK[now.track]
  return (
    <div className="stack">
      <div className="row between">
        <h1>{m}월 {d}일 {new Date(`${today}T00:00`).toLocaleDateString('ko-KR', { weekday: 'long' })}</h1>
        <Segments label="하루 학습 시간" value={goal.minutes} options={[[20, '20분'], [40, '40분'], [60, '60분']]} onChange={(v) => void setSetting('goal', { ...goal, minutes: v })} />
      </div>
      <nav className="switch solid" aria-label="단어">{WORD_AREAS.map((a) => <a key={a.track} data-track={a.track} href={`#/words/${a.track}`}><span>{a.short}</span> <span>단어</span></a>)}</nav>
      <a className="listen-link" href="#/listen"><HeadphonesIcon size={24} weight="fill" aria-hidden="true" /><span><strong>랜덤 듣기</strong><span className="small muted">단어, 숙어, 예문을 쉬지 않고 들려준다</span></span><ArrowRightIcon size={20} weight="bold" aria-hidden="true" /></a>
      <div className="home">
        <section className="hero" data-track={now.track}>
          <span className="art"><Bars values={voice?.length ? voice : undefined} /></span>
          <p className="kind"><Icon size={24} weight="fill" aria-hidden="true" />{label}</p>
          <div className="stack">
            <h2>{nameOf(now)}</h2>
            <p>{finished ? '오늘 계획을 모두 마쳤다. 더 하고 싶으면 이어서 한다.' : `${now.minutes}분. ${now.reason}`}</p>
            <div className="row"><a className="btn big" href={href(now)}>{finished ? '더 하기' : '시작하기'}<ArrowRightIcon size={20} weight="bold" aria-hidden="true" /></a></div>
          </div>
        </section>
        <section className="panel today" aria-label="학습 시간">
          <Ring value={studied / goal.minutes}><strong>{studied}</strong><span className="small muted">/ {goal.minutes}분</span></Ring>
          <ol className="week">{weekOf(today).map((day, i) => { const min = Math.round(minutes.get(day) ?? 0); return <li key={day} className={day === today ? 'now' : ''}><i style={{ '--v': Math.min(1, min / goal.minutes) } as CSSProperties} />{'월화수목금토일'[i]}<span className="sr"> {min}분</span></li> })}</ol>
          <a className="small" href="#/calendar">달력에서 날짜별로 보기</a>
        </section>
        <div className="more">
        {plan.filter((i) => i !== now).map((i) => {
          const T = TRACK[i.track]
          return (
            <a key={i.track} className="next" data-track={i.track} href={href(i)}>
              <span className="stack tight"><span className="kind small"><T.Icon size={20} weight="fill" aria-hidden="true" />{T.label}</span><h3>{nameOf(i)}</h3><span className="muted small">{isDone(i) ? '오늘 했다' : `${i.minutes}분. ${i.reason}`}</span></span>
              <span className="round" aria-hidden="true">{isDone(i) ? <CheckIcon size={20} weight="bold" /> : <ArrowRightIcon size={20} weight="bold" />}</span>
            </a>
          )
        })}
        <Goals goal={goal} today={today} />
        {!hasMock && (
          <section className="panel stack">
            <h2>출발점 재기</h2>
            <p className="muted">처음에 모의시험을 한 번씩 보면 약한 파트를 더 빨리 찾는다.</p>
            <div className="row"><a className="btn" href="#/speaking/mock/1">토익 스피킹 모의 1</a><a className="btn" href="#/teps/mock/1">TEPS 모의 1</a></div>
          </section>
        )}
        </div>
        <div className="panel full"><VoiceStrip voices={voices} today={today} /></div>
      </div>
    </div>
  )
}
