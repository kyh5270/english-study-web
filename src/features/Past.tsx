import { use, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { loadSpeaking, loadTepsAll } from '../data/content'
import { db, type Recording } from '../data/db'
import { allLast, loadLast, type LastAnswer } from '../data/store'
import type { SpeakingPart, SpeakingUnit, TepsUnit } from '../domain/content'
import { SPEAKING, TEPS_PART } from '../domain/exam-spec'
import { itemKey, lastTakes, meanMark, pastOf, unitKey, unseen, type Past } from '../domain/past'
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

/** 마지막에 저장한 답의 녹음과 점수. 다른 기기에서 푼 답이면 여기에는 없다. */
function kept(past: Past, unit: SpeakingUnit, takes: readonly Recording[], last: ReadonlyMap<string, LastAnswer>) {
  const old = lastTakes(takes, past)
  return SPEAKING[unit.part].answers.map((_, q) => {
    const own = last.get(`${unit.id}:${q}`)
    const take = own?.at === past.at ? takes.find((t) => t.id === own.take) : old.get(q)
    return { take, mark: (own?.at === past.at ? own.mark : take?.mark) ?? undefined }
  })
}
/** 한 문제를 보고 돌아왔을 때 고르던 자리를 지킨다. */
const seen: { part: SpeakingPart | 'all'; order: 'new' | 'low'; area: TepsArea; only: 'all' | 'wrong'; speaking: number; teps: number } = { part: 'all', order: 'new', area: 'all', only: 'all', speaking: PAGE, teps: PAGE }
const remember = (next: Partial<typeof seen>) => { Object.assign(seen, next) }

function Rows<T extends { key: string }>({ track, items, children }: { track: 'speaking' | 'teps'; items: readonly T[]; children: (item: T) => ReactNode }) {
  const [shown, setShown] = useState(seen[track])
  return (
    <>
      <ul className="tiles past">{items.slice(0, shown).map((i) => <li key={i.key}>{children(i)}</li>)}</ul>
      {items.length > shown && <button type="button" className="btn" style={{ justifySelf: 'center' }} onClick={() => { setShown(shown + PAGE); remember({ [track]: shown + PAGE }) }}>{items.length - shown}개 더 보기</button>}
    </>
  )
}
const Nothing = ({ href }: { href: string }) => <div className="note stack tight"><p>아직 푼 문제가 없다. 한 문제를 풀고 채점하면 여기에 모인다.</p><div className="row"><a className="btn" href={href}>풀러 가기</a></div></div>

const PARTS: readonly (readonly [SpeakingPart | 'all', string])[] = [['all', '전체'], ['read', '읽기'], ['picture', '사진'], ['respond', '응답'], ['info', '정보'], ['opinion', '의견']]
export function PastSpeaking({ attempts }: { attempts: readonly Attempt[] }) {
  const units = new Map(use(loadSpeaking()).map((u) => [u.id, u]))
  const [part, setPart] = useState(seen.part)
  const [order, setOrder] = useState(seen.order)
  const data = useLiveQuery(async () => ({ takes: await db.recordings.toArray(), last: await allLast() }), [])
  if (!data) return <Loading />
  const takes = new Map<string, Recording[]>()
  for (const t of data.takes) { const list = takes.get(t.unitId); if (list) list.push(t); else takes.set(t.unitId, [t]) }
  const all = pastOf(attempts, unitKey).flatMap((p) => {
    const unit = units.get(p.key)
    if (!unit) return []
    const mark = meanMark(kept(p, unit, takes.get(p.key) ?? [], data.last).map((k) => k.mark))
    return [{ ...p, unit, mark, level: mark ? mark.total / mark.max : p.rate }]
  })
  const list = all.filter((p) => part === 'all' || p.unit.part === part)
  if (order === 'low') list.sort((a, b) => a.level - b.level)
  return (
    <div className="stack wide">
      <Bar to="#/speaking" title="했던 문제" />
      {all.length === 0 ? <Nothing href="#/speaking" /> : <>
        <p className="muted">눌러서 지난 답을 보고 다시 푼다.</p>
        <div className="row"><Segments label="파트" value={part} options={PARTS} onChange={(v) => { remember({ part: v, speaking: PAGE }); setPart(v) }} /></div>
        <div className="row between"><p className="muted small">{list.length}문제</p><Segments label="순서" value={order} options={[['new', '최근 것'], ['low', '점수 낮은 것']]} onChange={(v) => { remember({ order: v, speaking: PAGE }); setOrder(v) }} /></div>
        {list.length === 0 && <p className="note">이 파트는 아직 풀지 않았다.</p>}
        <Rows track="speaking" key={`${part}:${order}`} items={list}>{(p) => <a className="tile" href={`#/speaking/again/${p.key}`}><span><strong>{p.unit.title}</strong><span className="muted small">{SPEAKING[p.unit.part].label}, {dateText(p.at)}{timesText(p)}</span></span><span className="mark"><strong className="num">{p.mark ? `${p.mark.total} / ${p.mark.max}` : percent(p.rate)}</strong><span className="muted small">{p.mark ? '기기가 잰 점수' : '스스로 채점'}</span></span></a>}</Rows>
      </>}
    </div>
  )
}

export function PastOne({ unit, attempts }: { unit: SpeakingUnit; attempts: readonly Attempt[] }) {
  const past = pastOf(attempts.filter((a) => a.unitId === unit.id), unitKey)[0]
  const answers = SPEAKING[unit.part].answers
  const data = useLiveQuery(async () => ({ takes: await db.recordings.where('unitId').equals(unit.id).toArray(), last: await loadLast(answers.map((_, q) => `${unit.id}:${q}`)), waiting: Boolean(await db.sessions.get(`speaking-score:${unit.id}`)) }), [unit.id])
  if (!data) return <Loading />
  const takes = past ? kept(past, unit, data.takes, data.last) : []
  const own = attempts.filter((a) => a.unitId === unit.id && a.at === past?.at)
  return (
    <div className="stack reader">
      <Bar to="#/speaking/again" title={unit.title} />
      <p className="muted">{SPEAKING[unit.part].label}{answers.length > 1 && `, ${answers.length}문항`}</p>
      <a className="btn main big" href={`#/speaking/again/${unit.id}/go`}>다시 풀기</a>
      {data.waiting && <div className="note stack tight"><p>답하고 채점을 마치지 않은 답이 있다.</p><div className="row"><a className="btn" href={`#/speaking/again/${unit.id}/go`}>이어서 채점</a></div></div>}
      {unit.part === 'picture' && <Scene id={unit.scene} />}
      {past && (
        <section className="panel stack">
          <div className="row between"><h2>지난번에 한 답</h2><p className="muted small">{dateText(past.at)}{timesText(past)}</p></div>
          <ol className="stack past-answers">{answers.map((_, q) => {
            const { take, mark } = takes[q]!
            const reply = data.last.get(`${unit.id}:${q}`)?.ai
            const self = own.find((a) => a.question === q)
            const level = mark ? mark.total / mark.max : (self?.score ?? 0)
            return (
              <li key={q} className="stack tight">
                <p className="en" lang="en"><strong>{questionText(unit, q)}</strong></p>
                <p className="row between"><span className="muted small">{mark ? '기기가 잰 점수' : '스스로 채점'}</span><strong className="num">{mark ? `${mark.total} / ${mark.max}` : self ? percent(self.score) : '채점 안 함'}</strong></p>
                <Meter value={level} />
                {take ? <Playback blob={take.blob} peaks={take.peaks} seconds={take.seconds} label={`${q + 1}번째 답`} /> : <p className="muted small">이 기기에는 녹음이 없다.</p>}
                {reply && (
                  <details>
                    <summary>{answers.length > 1 && `${q + 1}번째 답 `}AI 피드백 보기</summary>
                    <div className="stack">
                      <p className="muted small">{dateText(reply.at)}{reply.again ? '에 다시 말한 답' : '에 한 답'}에 받았다.{reply.at !== past.at &&  ' 이 기기에 있는 마지막 피드백이다.'}{reply.feedback.scores && ` 내용 ${reply.feedback.scores.content.points} / 20, 문법과 표현 ${reply.feedback.scores.language.points} / 20`}</p>
                      {reply.text && <><h3>내가 한 말</h3><p className="en pre" lang="en">{reply.text}</p></>}
                      <p>{reply.feedback.summary}</p>
                      {reply.feedback.corrections.length > 0 && <ul className="stack">{reply.feedback.corrections.map((c, i) => <li key={i}><p className="en" lang="en"><del>{c.original}</del> <ins>{c.better}</ins></p><p className="muted small">{c.why}</p></li>)}</ul>}
                      <h3>내 말을 살린 답</h3>
                      <p className="en pre" lang="en">{reply.feedback.upgraded}</p>
                    </div>
                  </details>
                )}
              </li>
            )
          })}</ol>
        </section>
      )}
      <p className="muted small">다시 풀어도 지난 점수 기록은 남는다. 녹음과 AI 피드백은 이 기기에만 있다.</p>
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
  return pastOf(attempts.filter((a) => !unseen(a) && (area === 'all' || a.part.startsWith(area))), itemKey).flatMap((p) => { const item = items.get(p.key); return item ? [{ ...p, item }] : [] })
}
/** 무슨 문항이었는지 알아볼 만큼만 보여 준다. 청해는 대본을 미리 보지 않게 비운다. */
const opening = ({ unit, question }: TepsItem) => (unit.part.startsWith('L') ? '' : (unit.passage ?? unit.questions[question]!.prompt).replace(/\s+/g, ' ').slice(0, 80))
export function PastTeps({ attempts, extra }: { attempts: readonly Attempt[]; extra: readonly TepsUnit[] }) {
  const all = use(loadTepsAll())
  const [area, setArea] = useState(seen.area)
  const [only, setOnly] = useState(seen.only)
  const every = pastItems([...all.listening, ...all.language, ...all.reading, ...extra], attempts, 'all')
  const items = every.filter((p) => area === 'all' || p.part.startsWith(area))
  const wrong = items.filter((p) => p.rate < 1)
  const list = only === 'wrong' ? wrong : items
  return (
    <div className="stack wide">
      <Bar to="#/teps" title="했던 문제" />
      {every.length === 0 ? <Nothing href="#/teps" /> : <>
        <p className="muted">눌러서 그 문제만 다시 푼다.</p>
        <div className="row"><Segments label="영역" value={area} options={AREAS} onChange={(v) => { remember({ area: v, teps: PAGE }); setArea(v) }} /></div>
        {wrong.length > 0 && <a className="door-card" href={`#/teps/again/wrong/${area}`}><strong>틀린 문제만 다시 풀기</strong><span>{wrong.length}문제{wrong.length > 10 && ', 한 번에 10문제씩'}</span></a>}
        <div className="row between"><p className="muted small">{items.length}문제, {items.length - wrong.length}개 맞음</p><Segments label="보기" value={only} options={[['all', '모두'], ['wrong', '틀린 것']]} onChange={(v) => { remember({ only: v, teps: PAGE }); setOnly(v) }} /></div>
        {list.length === 0 && <p className="note">{items.length ? '틀린 문제가 없다.' : '이 영역은 아직 풀지 않았다.'}</p>}
        <Rows track="teps" key={`${area}:${only}`} items={list}>{(p) => <a className="tile" href={`#/teps/again/one/${encodeURIComponent(p.key)}`}><span><strong>{p.item.unit.questions[p.item.question]!.tag || TEPS_PART[p.item.unit.part].label}</strong>{opening(p.item) ? <span className="en clip" lang="en">{opening(p.item)}</span> : <span>청해 {p.item.number}번</span>}<span className="muted small">{TEPS_PART[p.item.unit.part].label}, {dateText(p.at)}{timesText(p)}</span></span><strong className={p.rate < 1 ? 'missed' : 'muted'}>{p.rate < 1 ? '틀림' : '맞음'}</strong></a>}</Rows>
      </>}
    </div>
  )
}
