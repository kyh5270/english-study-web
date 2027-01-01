import { use, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { loadSpeaking, loadTepsAll } from '../data/content'
import { db } from '../data/db'
import { loadReplies } from '../data/store'
import type { SpeakingPart, SpeakingUnit, TepsUnit } from '../domain/content'
import { SPEAKING, TEPS_PART } from '../domain/exam-spec'
import { itemKey, lastTakes, meanMark, pastOf, unitKey, type Past } from '../domain/past'
import type { Attempt } from '../domain/progress'
import { toItems, type TepsItem } from '../domain/teps'
import { questionText } from '../domain/timeline'
import { Bar, Loading, Meter } from '../ui/kit'
import { Scene } from '../ui/Photo'
import { Playback, Segments } from '../ui/parts'

const PAGE = 24
const dateText = (at: number) => new Date(at).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })
const percent = (rate: number) => `${Math.round(rate * 100)}%`
const timesText = (p: Past) => (p.times > 1 ? `, ${p.times}번 풀었다` : '')

function Rows<T extends { key: string }>({ items, children }: { items: readonly T[]; children: (item: T) => ReactNode }) {
  const [shown, setShown] = useState(PAGE)
  return (
    <>
      <ul className="tiles past">{items.slice(0, shown).map((i) => <li key={i.key}>{children(i)}</li>)}</ul>
      {items.length > shown && <button type="button" className="btn" style={{ justifySelf: 'center' }} onClick={() => setShown(shown + PAGE)}>{items.length - shown}개 더 보기</button>}
    </>
  )
}
const Nothing = ({ href }: { href: string }) => <div className="note stack tight"><p>아직 푼 문제가 없다. 한 문제를 풀고 채점하면 여기에 모인다.</p><div className="row"><a className="btn" href={href}>풀러 가기</a></div></div>

const PARTS: readonly (readonly [SpeakingPart | 'all', string])[] = [['all', '전체'], ['read', '읽기'], ['picture', '사진'], ['respond', '응답'], ['info', '정보'], ['opinion', '의견']]
export function PastSpeaking({ attempts }: { attempts: readonly Attempt[] }) {
  const units = new Map(use(loadSpeaking()).map((u) => [u.id, u]))
  const [part, setPart] = useState<SpeakingPart | 'all'>('all')
  const [order, setOrder] = useState<'new' | 'low'>('new')
  const takes = useLiveQuery(() => db.recordings.toArray(), [])
  if (!takes) return <Loading />
  const all = pastOf(attempts, unitKey).flatMap((p) => {
    const unit = units.get(p.key)
    if (!unit) return []
    const mark = meanMark(lastTakes(takes.filter((t) => t.unitId === p.key), p), SPEAKING[unit.part].answers.length)
    return [{ ...p, unit, mark, level: mark ? mark.total / mark.max : p.rate }]
  })
  const list = all.filter((p) => part === 'all' || p.unit.part === part)
  if (order === 'low') list.sort((a, b) => a.level - b.level)
  return (
    <div className="stack wide">
      <Bar to="#/speaking" title="했던 문제" />
      {all.length === 0 ? <Nothing href="#/speaking" /> : <>
        <p className="muted">눌러서 지난 답을 보고 다시 푼다.</p>
        <div className="row"><Segments label="파트" value={part} options={PARTS} onChange={setPart} /></div>
        <div className="row between"><p className="muted small">{list.length}문제</p><Segments label="순서" value={order} options={[['new', '최근 것'], ['low', '점수 낮은 것']]} onChange={setOrder} /></div>
        {list.length === 0 && <p className="note">이 파트는 아직 풀지 않았다.</p>}
        <Rows key={`${part}:${order}`} items={list}>{(p) => <a className="tile" href={`#/speaking/again/${p.key}`}><span><strong>{p.unit.title}</strong><span className="muted small">{SPEAKING[p.unit.part].label}, {dateText(p.at)}{timesText(p)}</span></span><span className="mark"><strong className="num">{p.mark ? `${p.mark.total} / ${p.mark.max}` : percent(p.rate)}</strong><span className="muted small">{p.mark ? '기기가 잰 점수' : '스스로 채점'}</span></span></a>}</Rows>
      </>}
    </div>
  )
}

export function PastOne({ unit, attempts }: { unit: SpeakingUnit; attempts: readonly Attempt[] }) {
  const past = pastOf(attempts.filter((a) => a.unitId === unit.id), unitKey)[0]
  const answers = SPEAKING[unit.part].answers
  const data = useLiveQuery(async () => ({ takes: await db.recordings.where('unitId').equals(unit.id).toArray(), replies: await loadReplies(answers.map((_, q) => `${unit.id}:${q}`)) }), [unit.id])
  if (!data) return <Loading />
  const takes = past ? lastTakes(data.takes, past) : new Map<number, never>()
  const own = attempts.filter((a) => a.unitId === unit.id && a.at === past?.at)
  return (
    <div className="stack reader">
      <Bar to="#/speaking/again" title={unit.title} />
      <p className="muted">{SPEAKING[unit.part].label}{answers.length > 1 && `, ${answers.length}문항`}</p>
      <a className="btn main big" href={`#/speaking/again/${unit.id}/go`}>다시 풀기</a>
      {unit.part === 'picture' && <Scene id={unit.scene} />}
      {past && (
        <section className="panel stack">
          <div className="row between"><h2>지난번에 한 답</h2><p className="muted small">{dateText(past.at)}{timesText(past)}</p></div>
          <ol className="stack past-answers">{answers.map((_, q) => {
            const take = takes.get(q)
            const reply = data.replies.get(`${unit.id}:${q}`)
            const self = own.find((a) => a.question === q)
            const level = take?.mark ? take.mark.total / take.mark.max : (self?.score ?? 0)
            return (
              <li key={q} className="stack tight">
                <p className="en" lang="en"><strong>{questionText(unit, q)}</strong></p>
                <p className="row between"><span className="muted small">{take?.mark ? '기기가 잰 점수' : '스스로 채점'}</span><strong className="num">{take?.mark ? `${take.mark.total} / ${take.mark.max}` : self ? percent(self.score) : '채점 안 함'}</strong></p>
                <Meter value={level} />
                {take ? <Playback blob={take.blob} peaks={take.peaks} seconds={take.seconds} label={`${q + 1}번째 답`} /> : <p className="muted small">이 기기에는 녹음이 없다.</p>}
                {reply && (
                  <details>
                    <summary>AI 피드백 보기</summary>
                    <div className="stack">
                      <p className="muted small">{dateText(reply.at)}에 받았다.{reply.ai.scores && ` 내용 ${reply.ai.scores.content.points} / 20, 문법과 표현 ${reply.ai.scores.language.points} / 20`}</p>
                      <p>{reply.ai.summary}</p>
                      {reply.ai.corrections.length > 0 && <ul className="stack">{reply.ai.corrections.map((c, i) => <li key={i}><p className="en" lang="en"><del>{c.original}</del> <ins>{c.better}</ins></p><p className="muted small">{c.why}</p></li>)}</ul>}
                      <h3>내 말을 살린 답</h3>
                      <p className="en pre" lang="en">{reply.ai.upgraded}</p>
                    </div>
                  </details>
                )}
              </li>
            )
          })}</ol>
        </section>
      )}
      <p className="muted small">다시 풀어도 지난 기록은 남고, 글로 옮기면 지난번 점수와 견준다.</p>
    </div>
  )
}

export type TepsArea = 'all' | 'L' | 'V' | 'G' | 'R'
const AREAS: readonly (readonly [TepsArea, string])[] = [['all', '전체'], ['L', '청해'], ['V', '어휘'], ['G', '문법'], ['R', '독해']]
export const isArea = (v: string | undefined): v is TepsArea => AREAS.some(([a]) => a === v)
export interface PastItem extends Past { item: TepsItem }
/** 지금 앱에 있는 문항 가운데 풀어 본 것 */
export function pastItems(units: readonly TepsUnit[], attempts: readonly Attempt[], area: TepsArea): PastItem[] {
  const items = new Map(toItems(units).map((i) => [i.key, i]))
  return pastOf(attempts.filter((a) => area === 'all' || a.part.startsWith(area)), itemKey).flatMap((p) => { const item = items.get(p.key); return item ? [{ ...p, item }] : [] })
}
/** 무슨 문항이었는지 알아보게 첫 줄을 보여 준다. */
const opening = ({ unit, question }: TepsItem) => (unit.passage ?? unit.script?.[0]?.text ?? unit.questions[question]!.prompt).replace(/\s+/g, ' ')
export function PastTeps({ attempts, extra }: { attempts: readonly Attempt[]; extra: readonly TepsUnit[] }) {
  const all = use(loadTepsAll())
  const [area, setArea] = useState<TepsArea>('all')
  const [only, setOnly] = useState<'all' | 'wrong'>('all')
  const items = pastItems([...extra, ...all.listening, ...all.language, ...all.reading], attempts, area)
  const wrong = items.filter((p) => p.rate < 1)
  const list = only === 'wrong' ? wrong : items
  return (
    <div className="stack wide">
      <Bar to="#/teps" title="했던 문제" />
      {attempts.length === 0 ? <Nothing href="#/teps" /> : <>
        <p className="muted">눌러서 그 문제만 다시 푼다.</p>
        <div className="row"><Segments label="영역" value={area} options={AREAS} onChange={setArea} /></div>
        {wrong.length > 0 && <a className="door-card" href={`#/teps/again/wrong/${area}`}><strong>틀린 문제만 다시 풀기</strong><span>{wrong.length}문제{wrong.length > 10 && ', 한 번에 10문제씩'}</span></a>}
        <div className="row between"><p className="muted small">{items.length}문제, {items.length - wrong.length}개 맞음</p><Segments label="보기" value={only} options={[['all', '모두'], ['wrong', '틀린 것']]} onChange={setOnly} /></div>
        {list.length === 0 && <p className="note">{items.length ? '틀린 문제가 없다.' : '이 영역은 아직 풀지 않았다.'}</p>}
        <Rows key={`${area}:${only}`} items={list}>{(p) => <a className="tile" href={`#/teps/again/one/${encodeURIComponent(p.key)}`}><span><strong>{p.item.unit.questions[p.item.question]!.tag || TEPS_PART[p.item.unit.part].label}</strong><span className="en clip" lang="en">{opening(p.item)}</span><span className="muted small">{TEPS_PART[p.item.unit.part].label}, {dateText(p.at)}{timesText(p)}</span></span><strong className={p.rate < 1 ? 'missed' : 'muted'}>{p.rate < 1 ? '틀림' : '맞음'}</strong></a>}</Rows>
      </>}
    </div>
  )
}
