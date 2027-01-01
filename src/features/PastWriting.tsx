import { useState } from 'react'
import type { Draft } from '../data/db'
import type { WritingTask } from '../domain/content'
import { dateText } from '../domain/day'
import { scoreOfWriting, writtenOf } from '../domain/past'
import type { Attempt } from '../domain/progress'
import { useKept } from '../ui/hooks/kept'
import { Bar } from '../ui/kit'
import { Nothing, Rows } from '../ui/PastList'
import { Segments } from '../ui/parts'
import { Changes } from '../ui/Changes'

const AREAS = [['all', '전체'], ['daily', '일상'], ['email', '메일'], ['report', '보고'], ['opinion', '의견']] as const
const NAME = { daily: '일상', email: '메일', report: '보고', opinion: '의견' } as const
type Area = (typeof AREAS)[number][0]
interface Props { drafts: readonly Draft[]; attempts: readonly Attempt[] }
const metOf = (task: WritingTask, { attempts }: Props, at: number) => { const s = scoreOfWriting(attempts, task.id, at); return s === null ? null : Math.round(s * task.requirements.length) }

export function PastWriting({ tasks, ...props }: Props & { tasks: readonly WritingTask[] }) {
  const [area, setArea] = useKept<Area>('writing:area', 'all')
  const [order, setOrder] = useKept<'new' | 'low'>('writing:order', 'new')
  const all = tasks.flatMap((task) => { const texts = writtenOf(props.drafts, task.id); const last = texts[0]; return last ? [{ key: task.id, task, at: last.at, times: texts.length, met: metOf(task, props, last.at) }] : [] }).sort((a, b) => b.at - a.at)
  const list = all.filter((p) => area === 'all' || p.task.category === area)
  const level = (p: (typeof all)[number]) => (p.met === null ? 1 : p.met / p.task.requirements.length)
  if (order === 'low') list.sort((a, b) => level(a) - level(b))
  return (
    <div className="stack wide">
      <Bar to="#/writing" title="했던 글" />
      {all.length === 0 ? <Nothing href="#/writing" go="쓰러 가기">아직 끝낸 글이 없다. 초안을 쓰고 수정까지 끝내면 여기에 모인다.</Nothing> : <>
        <p className="muted">눌러서 지난 글을 읽고 다시 쓴다.</p>
        <div className="row"><Segments label="갈래" value={area} options={AREAS} onChange={setArea} /></div>
        <div className="row between"><p className="muted small">{list.length}개</p><Segments label="순서" value={order} options={[['new', '최근 것'], ['low', '조건 빠진 것']]} onChange={setOrder} /></div>
        {list.length === 0 && <p className="note">이 영역은 아직 쓰지 않았다.</p>}
        <Rows name={`writing:${area}:${order}`} key={`${area}:${order}`} items={list}>{(p) => <a className="tile" href={`#/writing/again/${p.key}`}><span><strong>{p.task.title}</strong><span className="muted small">{NAME[p.task.category]}, {dateText(p.at)}{p.times > 1 && `, ${p.times}번 썼다`}</span></span>{p.met !== null && <span className="mark"><strong className="num">{p.met} / {p.task.requirements.length}</strong><span className="muted small">스스로 센 조건</span></span>}</a>}</Rows>
      </>}
    </div>
  )
}

export function PastText({ task, ...props }: Props & { task: WritingTask }) {
  const texts = writtenOf(props.drafts, task.id)
  const [at, setAt] = useState<number | null>(null)
  const text = texts.find((t) => t.at === at) ?? texts[0]
  const met = text ? metOf(task, props, text.at) : null
  const writing = props.drafts.some((d) => d.taskId === task.id && !d.done)
  const dayOf = (d: Draft) => (texts.some((t) => t !== d && dateText(t.at) === dateText(d.at)) ? new Date(d.at).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : dateText(d.at))
  return (
    <div className="stack reader">
      <Bar to="#/writing/again" title={task.title} />
      <p className="muted">{task.brief}</p>
      <a className="btn main big" href={`#/writing/again/${task.id}/go`}>{writing ? '쓰던 글 이어 쓰기' : '예시 가리고 다시 쓰기'}</a>
      {text && (
        <section className="panel stack">
          <div className="row between"><h2>지난번에 쓴 글</h2>{met !== null && <strong><span className="muted small">스스로 센 조건</span> <span className="num">{met} / {task.requirements.length}</span></strong>}</div>
          {texts.length > 1 ? <div className="chips" role="group" aria-label="쓴 날">{texts.map((t) => <button type="button" key={t.at} aria-pressed={t === text} onClick={() => setAt(t.at)}>{dayOf(t)}</button>)}</div> : <p className="muted small">{dayOf(text)}</p>}
          <Changes first={text.first} revised={text.revised} />
          <p className="muted small">{text.first.trim() === text.revised.trim() ? '초안에서 고친 곳이 없다.' : '줄을 그은 말은 초안에서 뺀 것, 밑줄 친 말은 고치며 넣은 것이다.'}</p>
        </section>
      )}
    </div>
  )
}
