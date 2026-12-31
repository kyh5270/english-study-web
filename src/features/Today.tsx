import type { CSSProperties } from 'react'
import { ArrowRightIcon, CheckIcon } from '@phosphor-icons/react'
import { setSetting } from '../data/store'
import { dayKey, daysBetween, weekOf } from '../domain/day'
import { minutesLeft, type Goal, type Minutes, type PlanStep } from '../domain/planner'
import { minutesByDay, type Attempt } from '../domain/progress'
import { linkOf, shortOf } from '../ui/Finish'
import { usePlan } from '../ui/hooks/plan'
import { Loading, TRACK, VOICE, WORD_AREAS } from '../ui/kit'

const TOTAL = 40
const LENGTHS: readonly Minutes[] = [20, 40, 60]
const areaOf = (i: PlanStep) => (i.part === 'word' ? WORD_AREAS.find((a) => a.track === i.track)!.label : TRACK[i.track].label)
const minuteText = (n: number) => (n < 60 ? `${n}분` : n % 60 ? `${Math.floor(n / 60)}시간 ${n % 60}분` : `${n / 60}시간`)

/** 하루 계획이 하나의 파형이 되고, 공부한 만큼 색이 찬다. */
function DayWave({ steps, next, goal }: { steps: readonly PlanStep[]; next: PlanStep | undefined; goal: number }) {
  return (
    <div className="wave" aria-hidden="true">
      {steps.flatMap((s, n) => {
        const count = Math.max(2, Math.round((s.minutes / goal) * TOTAL))
        const full = s.done ? count : Math.min(count - 1, Math.floor((s.spent / s.minutes) * count))
        return Array.from({ length: count }, (_, i) => <i key={`${n}-${i}`} data-track={s.track} className={i < full ? 'on' : s === next && i === full ? 'at' : ''} style={{ '--v': VOICE[(i * 3 + n * 5) % VOICE.length] } as CSSProperties} />)
      })}
    </div>
  )
}

function ExamDays({ goal, today }: { goal: Goal; today: string }) {
  const days = ([['토스', goal.speakingDate], ['텝스', goal.tepsDate]] as const).flatMap(([name, date]) => { const left = date ? daysBetween(today, date) : -1; return left >= 0 ? [{ name, left }] : [] })
  return days.length > 0
    ? <a className="dday" href="#/calendar" aria-label={days.map((d) => `${d.name} 시험까지 ${d.left}일`).join(', ')}>{days.map((d) => <span key={d.name}>{d.name} <b className="num">D-{d.left}</b></span>)}</a>
    : <a className="dday" href="#/calendar">시험일 정하기</a>
}

function Week({ attempts, today, goal }: { attempts: readonly Attempt[]; today: string; goal: number }) {
  const minutes = minutesByDay(attempts)
  const days = weekOf(today).map((day) => ({ day, min: Math.round(minutes.get(day) ?? 0), studied: minutes.has(day) }))
  const count = days.filter((d) => d.studied).length
  return (
    <section className="panel stack" aria-labelledby="week">
      <div className="row between"><h2 id="week">이번 주</h2><p className="muted small">{count ? `${count}일 공부, ${minuteText(days.reduce((n, d) => n + d.min, 0))}` : '아직 공부한 날이 없다'}</p></div>
      <ol className="week">{days.map((d, i) => <li key={d.day} className={d.day === today ? 'now' : ''}><i style={{ '--v': d.studied ? Math.max(0.12, Math.min(1, d.min / goal)) : 0 } as CSSProperties} />{'월화수목금토일'[i]}<span className="sr"> {d.min}분</span></li>)}</ol>
    </section>
  )
}

export function Today() {
  const plan = usePlan()
  if (!plan) return <Loading />
  const { goal, attempts, steps, next, dueWords } = plan
  const today = dayKey(new Date())
  const planned = Math.round(steps.reduce((n, s) => n + s.spent, 0))
  const extra = Math.round(minutesByDay(attempts).get(today) ?? 0) - planned
  const left = minutesLeft(steps)
  const main = next ?? steps.find((s) => s.track !== 'review') ?? steps[0]!
  const [, m, d] = today.split('-').map(Number)
  return (
    <div className="stack">
      <div className="row between tight"><h1>{m}월 {d}일 {new Date(`${today}T00:00`).toLocaleDateString('ko-KR', { weekday: 'long' })}</h1><ExamDays goal={goal} today={today} /></div>
      <section aria-label="오늘 계획">
        <DayWave steps={steps} next={next} goal={goal.minutes} />
        <div className="row between small plan-line">
          <p className="muted"><strong className="ink">{planned}분</strong> 했다. {left > 0 ? `${left}분 남았다` : '계획을 마쳤다'}{extra > 0 && <><br />계획 밖에서 {extra}분 더 했다</>}</p>
          <label className="length">하루 <select value={goal.minutes} aria-label="하루 학습 시간" onChange={(e) => void setSetting('goal', { ...goal, minutes: Number(e.target.value) as Minutes })}>{LENGTHS.map((n) => <option key={n} value={n}>{n}분</option>)}</select></label>
        </div>
      </section>
      <nav className="switch solid" aria-label="단어">{WORD_AREAS.map((a) => <a key={a.track} data-track={a.track} className={dueWords[a.track] ? 'due' : undefined} href={`#/words/${a.track}`}><span>{a.short}</span> <span>단어</span>{dueWords[a.track] ? <span className="sr">복습 {dueWords[a.track]}개 밀림</span> : null}</a>)}<a className="random" href="#/listen"><span>랜덤</span> <span>듣기</span></a></nav>
      <div className="home">
        <section className="hero" data-track={main.track}>
          <div className="row between"><p className="kind">{areaOf(main)}</p><p className="small">{next ? `${main.minutes}분` : '끝냄'}</p></div>
          <h2>{main.label}</h2>
          <p>{next ? `${main.reason}.` : '오늘 계획을 모두 마쳤다. 더 하고 싶을 때만 이어서 한다.'}</p>
          <div className="acts-row"><a className="btn main big" href={linkOf(main)}>{next ? (main.spent > 0 ? '이어서 하기' : '시작하기') : '더 하기'}<ArrowRightIcon size={20} weight="bold" aria-hidden="true" /></a><a className="btn big ghost" href={shortOf(main)}>{main.part === 'word' || main.track === 'teps' || main.track === 'review' ? '2분만' : '단어 5개만'}</a></div>
        </section>
        <ul className="then panel">
          {steps.filter((s) => s !== main).map((s) => <li key={`${s.track}${s.part}`} data-track={s.track}><a href={linkOf(s)}><i aria-hidden="true" /><span><strong>{s.label}</strong><span className="muted small">{areaOf(s)}</span></span><span className="muted small">{s.done ? <><CheckIcon size={16} weight="bold" aria-hidden="true" /> 끝냄</> : `${s.minutes}분`}</span></a></li>)}
        </ul>
      </div>
      <Week attempts={attempts} today={today} goal={goal.minutes} />
      {!attempts.some((a) => a.mode === 'mock') && <FirstMock />}
    </div>
  )
}

/** 첫 모의시험을 보기 전에만 권한다. */
export const FirstMock = () => (
  <section className="panel stack">
    <h2>출발점 재기</h2>
    <p className="muted">모의시험을 한 번씩 보면 약한 파트를 더 빨리 찾는다. TEPS는 중간에 나가도 이어서 풀 수 있다.</p>
    <div className="row"><a className="btn" href="#/speaking/mock/1">토익 스피킹 모의 1</a><a className="btn" href="#/teps/mock/1">TEPS 모의 1</a></div>
  </section>
)
