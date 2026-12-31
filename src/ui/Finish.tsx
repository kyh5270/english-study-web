import type { ReactNode } from 'react'
import { minutesLeft, type PlanItem } from '../domain/planner'
import { usePlan } from './hooks/plan'
import { Marks } from './kit'

export const linkOf = (i: PlanItem) => (i.track === 'review' ? '#/review' : i.part === 'word' ? `#/words/${i.track}/study` : i.track === 'talk' || i.track === 'writing' ? `#/${i.track}/next/${i.part}` : `#/${i.track}/drill/${i.part}`)
/** 시간이 없을 때 하는 짧은 묶음. TEPS는 3문항, 나머지는 같은 영역의 단어 5개다. */
export const shortOf = (i: PlanItem) => (i.track === 'review' ? '#/review/short' : i.track === 'teps' && i.part !== 'word' ? `#/teps/drill/${i.part}/short` : `#/words/${i.track}/short`)

/** 끝낸 자리에서 오늘 계획의 다음 것으로 바로 넘어간다. */
export function NextPlan() {
  const plan = usePlan()
  if (!plan) return null
  const { next } = plan
  return next
    ? <><a className="btn main big" data-again href={linkOf(next)}>이어서 {next.label}</a><a className="btn quiet" href="#/">오늘은 여기까지</a></>
    : <a className="btn main big" href="#/">오늘 계획을 모두 마쳤다</a>
}
export function PlanLeft() {
  const plan = usePlan()
  if (!plan) return null
  const left = minutesLeft(plan.steps)
  return <>{left > 0 ? `오늘 계획은 ${left}분 남았다.` : '오늘 계획을 모두 마쳤다.'}</>
}

/** 모든 학습이 끝나는 화면. 문항 막대가 그대로 결과가 된다. */
export function Finish({ scores, title, result, children, more }: { scores: readonly number[]; title: string; result?: { right: number; total: number; unit: string }; children?: ReactNode; more?: ReactNode }) {
  return (
    <div className="finish">
      <Marks scores={scores} total={scores.length} big />
      <div className="stack tight">
        {result && <p className="score num"><span aria-hidden="true">{result.right}<small>/{result.total}</small></span><span className="sr">{result.total}{result.unit} 중 {result.right}{result.unit} 맞았다</span></p>}
        <h1>{title}</h1>
      </div>
      <div className="stack" role="status">{children}</div>
      <div className="go-on"><NextPlan /></div>
      {more && <div className="row">{more}</div>}
    </div>
  )
}
