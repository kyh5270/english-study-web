import type { ReactNode } from 'react'
import type { Feedback } from '../domain/feedback'
import type { DeviceScore, ScoreItem } from '../domain/score'
import { goHere } from './hooks/focus'
import { Meter } from './kit'

const Item = ({ label, got, max, why }: ScoreItem) => <li><p className="row between"><strong>{label}</strong><strong className="num">{got} / {max}</strong></p><Meter value={got / max} /><p className="small muted">{why}</p></li>
const Total = ({ got, max, children }: { got: number; max: number; children?: ReactNode }) => <p className="rated-total"><strong className="num">{got}</strong> <span>/ {max}</span> {children}</p>

export interface Before { total: number; max: number; when: string }
/** 기기가 바로 잰 점수와 그 까닭, 다음에 고칠 것 하나 */
export function ScoreCard({ title, score, before, waits, children }: { title: string; score: DeviceScore; before: Before | null; waits: boolean; children: ReactNode }) {
  const gap = before?.max === score.max ? score.total - before.total : null
  return (
    <section className="heard rated stack" aria-label={title}>
      <h3>{title}</h3>
      <div>
        <Total got={score.total} max={score.max}>{gap !== null && gap > 0 && <strong className="rated-up">{gap}점 올랐다</strong>}</Total>
        {before && gap !== null && <p className="small">{before.when} {before.total}점이었다.</p>}
        <p className="small muted">English Study 기준이다. 공식 점수가 아니다.</p>
      </div>
      <ul>
        {score.items.map((i) => <Item key={i.label} {...i} />)}
        {waits && [['내용', '질문에 맞는 답과 까닭인지 본다.'], ['문법과 표현', '틀린 문장과 더 나은 말을 찾는다.']].map(([label, why]) => <li key={label}><p className="row between"><strong>{label}</strong><strong>AI가 채움</strong></p><span className="rated-wait" aria-hidden="true" /><p className="small muted">{why}</p></li>)}
      </ul>
      <div className="rated-next stack tight"><p><strong>다음에는 이것 하나</strong></p><p>{score.tip.text}</p>{score.tip.line && <p className="en" lang="en">{score.tip.line}</p>}</div>
      <p className="small muted">기계가 잘못 적은 곳이 있으면 점수도 달라진다. 발음은 매기지 않는다.</p>
      {children}
    </section>
  )
}
/** AI가 읽은 점수를 기기가 잰 점수와 더한다. */
export function FullScore({ device, scores, fresh }: { /** 방금 읽은 점수면 그 자리로 데려간다. */ fresh: boolean; device: DeviceScore | null; scores: NonNullable<Feedback['scores']> }) {
  const read = scores.content.points + scores.language.points
  return (
    <div className="rated stack">
      <h3 ref={fresh ? goHere : null} tabIndex={-1}>내 점수</h3>
      <div>
        <Total got={read + (device?.total ?? 0)} max={40 + (device?.max ?? 0)} />
        <p className="small muted">{device ? `기기가 잰 ${device.total}점에 AI가 읽은 ${read}점을 더했다.` : 'AI가 읽은 점수만 있다.'} 공식 점수가 아니다.</p>
      </div>
      <ul><Item label="내용" got={scores.content.points} max={20} why={scores.content.why} /><Item label="문법과 표현" got={scores.language.points} max={20} why={scores.language.why} /></ul>
    </div>
  )
}
