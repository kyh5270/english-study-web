import { use, useState } from 'react'
import { CaretLeftIcon, CaretRightIcon, CheckIcon, XIcon } from '@phosphor-icons/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { loadLesson } from '../data/content'
import { db } from '../data/db'
import { changeSetting, saveAttempts } from '../data/store'
import { itemLine, LESSON_TITLE, LESSONS, progressed, trackOf, workedLines, type Card, type GuideDone, type GuideProgress, type Lesson, type Worked } from '../domain/guide'
import { TOPICS } from '../domain/weak'
import { Figure, Marked, titleOf } from '../ui/Figure'
import { cue } from '../ui/hooks/cue'
import { focusHere } from '../ui/hooks/focus'
import { go } from '../ui/hooks/route'
import { useKeys } from '../ui/hooks/timing'
import { Bar, Marks } from '../ui/kit'
import { Listen, Segments, Verdict } from '../ui/parts'
import { Photo } from '../ui/Photo'
import { VoiceBar } from '../ui/VoiceBar'
import { GuideHome } from './GuideHome'

const LETTERS = ['A', 'B', 'C', 'D'] as const
const TABS = [['solve', '풀이'], ['try', '예제'], ['trap', '함정'], ['words', '외울 말'], ['check', '확인']] as const
type Tab = (typeof TABS)[number][0]

const save = (id: string, next: Partial<GuideDone>) => changeSetting<GuideProgress>('guide', (before) => progressed((before ?? {}) as GuideProgress, id, next))

export default function Guide({ track, path }: { track: 'teps' | 'speaking'; path: string[] }) {
  const [id, tab] = path
  if (id && LESSON_TITLE[id] && trackOf(id) === track) return <Open key={id} id={id} tab={TABS.find(([t]) => t === tab)?.[0] ?? 'solve'} />
  return <GuideHome track={track} />
}

function Open({ id, tab }: { id: string; tab: Tab }) {
  const lesson = use(loadLesson(id))
  const track = trackOf(id)
  const back = `#/${track}/guide`
  if (!lesson) return <div className="stack reader"><Bar to={back} title={LESSON_TITLE[id]!} /><p className="note">이 단원을 찾지 못했다. 새 버전이 있는지 확인한다.</p></div>
  const show = (t: Tab) => go(`${track}/guide/${id}/${t}`)
  return (
    <div className="guide">
      <nav className="guide-list" aria-label="공부법 단원">{LESSONS[track].map((g) => <div key={g.label}><h2>{g.label}</h2>{g.ids.map((i) => <a key={i} href={`#/${track}/guide/${i}`} aria-current={i === id ? 'page' : undefined}>{LESSON_TITLE[i]}</a>)}</div>)}</nav>
      <div className="stack">
        <Bar to={back} title={LESSON_TITLE[id]!} />
        <Segments label="보기" value={tab} options={TABS} onChange={show} />
        {tab === 'solve' && <Solve lesson={lesson} next={() => show('try')} />}
        {tab === 'try' && <Tries lesson={lesson} next={() => show('trap')} />}
        {tab === 'trap' && <Traps lesson={lesson} next={() => show('words')} />}
        {tab === 'words' && <Cards lesson={lesson} next={() => show('check')} />}
        {tab === 'check' && <Checks lesson={lesson} />}
      </div>
    </div>
  )
}

function Solve({ lesson, next }: { lesson: Lesson; next: () => void }) {
  const total = lesson.steps.reduce((n, s) => n + (s.seconds ?? 0), 0)
  return (
    <>
      <p className="guide-key">{lesson.summary}</p>
      {total > 0 && <div className="time-bar" role="img" aria-label={`${lesson.steps.filter((s) => s.seconds).map((s) => `${s.do} ${s.seconds}초`).join(', ')}`}>{lesson.steps.map((s, i) => s.seconds && <span key={i} style={{ flexGrow: s.seconds }}><b className="num">{s.seconds}</b></span>)}<em className="small">초</em></div>}
      <ol className="guide-steps">{lesson.steps.map((s, i) => <li key={i}><b className="num" aria-hidden="true">{i + 1}</b><div><p className="row between"><strong>{s.do}</strong>{s.seconds && <span className="num">{s.seconds}초</span>}</p><p>{s.how}</p></div></li>)}</ol>
      <div className="dock"><button type="button" className="btn main" onClick={next}>예제로 따라 하기</button></div>
    </>
  )
}

const Pager = ({ at, total, set, children }: { at: number; total: number; set: (n: number) => void; children: string }) => (
  <div className="pager"><button type="button" className="btn icon" aria-label="이전" disabled={at === 0} onClick={() => set(at - 1)}><CaretLeftIcon size={20} weight="bold" /></button><p className="small muted">{children} <span className="num">{at + 1}</span> / {total}</p><button type="button" className="btn icon" aria-label="다음" disabled={at === total - 1} onClick={() => set(at + 1)}><CaretRightIcon size={20} weight="bold" /></button></div>
)

function Tries({ lesson, next }: { lesson: Lesson; next: () => void }) {
  const [at, setAt] = useState(0)
  const last = at === lesson.worked.length - 1
  return (
    <>
      <Pager at={at} total={lesson.worked.length} set={setAt}>예제</Pager>
      <Example key={at} id={lesson.id} worked={lesson.worked[at]!} />
      <div className="dock"><button type="button" className="btn main" onClick={() => { if (last) next(); else setAt(at + 1); window.scrollTo(0, 0) }}>{last ? '함정 보기' : '다음 예제'}</button></div>
    </>
  )
}
const legendOf = (id: string) => (id === 'speak-read' ? [['y', '올릴 말'], ['g', '힘줄 말']] : id.startsWith('speak-') ? [['y', '잇는 말'], ['g', '이유와 결과']] : [['y', '먼저 볼 곳'], ['g', '답의 근거'], ['p', '오답을 지우는 근거']]) as readonly (readonly [string, string])[]
/** 답을 고르기 전에는 표시를 감춰 스스로 풀어 보게 한다. */
function Example({ id, worked: w }: { id: string; worked: Worked }) {
  const [chosen, setChosen] = useState<number | null>(null)
  const open = !w.options || chosen !== null
  const lines = workedLines(id, w)
  return (
    <div className="split two">
      <div className="stack">
        <h2>{w.title}</h2>
        {w.photo && <Photo id={w.photo} alt={(w.question ?? '').replace(/^사진: /, '')} />}
        {lines.length > 0 && <VoiceBar lines={lines}><Listen lines={lines} /></VoiceBar>}
        <div className="panel"><p className={open ? 'en pre' : 'en pre unmarked'} lang="en"><Marked text={w.text} /></p></div>
        {open && <p className="keys-hl small" aria-label="색 표시">{legendOf(id).map(([as, label]) => <mark key={as} className={`hl ${as}`}>{label}</mark>)}</p>}
      </div>
      <div className="stack">
        {w.question && !w.photo && <p className="en ask pre" lang={/[가-힣]/.test(w.question) ? undefined : 'en'}><strong>{w.question}</strong></p>}
        {w.options && <div className="options" role="group" aria-label="보기">{w.options.map((o, i) => {
          const wrong = w.wrong?.find((x) => x.at === i)
          return (
            <button type="button" key={i} disabled={open} className={`option${open && i === w.answer ? ' right' : open && i === chosen ? ' wrong' : ''}`} onClick={() => { cue(i === w.answer); setChosen(i) }}>
              <b>{LETTERS[i]}</b><span><span className="en" lang="en">{o}</span>{open && wrong && <span className="why small"><i>{wrong.tag}</i>{wrong.why}</span>}</span>{open && i === w.answer && <CheckIcon size={22} weight="bold" aria-label="정답" />}
            </button>
          )
        })}</div>}
        {chosen !== null && <h3 ref={focusHere} tabIndex={-1} role="status">{chosen === w.answer ? '맞았다' : `정답은 ${LETTERS[w.answer!]}`}</h3>}
        {open ? <ol className="guide-walk" aria-label="푸는 순서">{w.walk.map((s, i) => <li key={i}><strong>{s.do}</strong><p>{s.say}</p></li>)}</ol> : <p className="muted">먼저 골라 본다. 고르면 근거와 푸는 순서가 나온다.</p>}
      </div>
    </div>
  )
}

const Traps = ({ lesson, next }: { lesson: Lesson; next: () => void }) => (
  <>
    <ul className="traps">{lesson.traps.map((t) => (
      <li key={t.name} className="panel stack tight"><h2>{t.name}</h2><p className="bad"><XIcon size={18} weight="bold" aria-label="틀림" /><span>{t.bad}</span></p><p className="good"><CheckIcon size={18} weight="bold" aria-label="맞음" /><span>{t.good}</span></p><p className="muted">{t.why}</p></li>
    ))}</ul>
    <div className="dock"><button type="button" className="btn main" onClick={next}>외울 말 보기</button></div>
  </>
)

function Cards({ lesson, next }: { lesson: Lesson; next: () => void }) {
  const saved = useLiveQuery(async () => ((await db.settings.get('guide'))?.value as GuideProgress | undefined)?.[lesson.id]?.cards ?? 0, [lesson.id])
  const [at, setAt] = useState<number | null>(null)
  if (saved === undefined) return null
  const total = lesson.cards.length
  const now = at ?? (saved >= total ? 0 : saved)
  const last = now === total - 1
  const move = (n: number) => { setAt(n); window.scrollTo(0, 0) }
  const forward = () => { void save(lesson.id, { cards: now + 1 }); if (last) next(); else move(now + 1) }
  return (
    <>
      <Pager at={now} total={total} set={move}>카드</Pager>
      <OneCard key={now} card={lesson.cards[now]!} last={last} forward={forward} back={() => { if (now > 0) move(now - 1) }} />
    </>
  )
}
function OneCard({ card, last, forward, back }: { card: Card; last: boolean; forward: () => void; back: () => void }) {
  const [picked, setPicked] = useState(0)
  /** null이면 다 보이는 상태, 아니면 가린 뒤 연 줄이다. */
  const [opened, setOpened] = useState<ReadonlySet<number> | null>(null)
  const shut = (i: number) => opened !== null && !opened.has(i)
  const left = opened ? card.items.length - opened.size : 0
  const pick = (i: number) => { setPicked(i); if (shut(i)) setOpened(new Set([...opened!, i])) }
  const item = card.items[picked]!
  const hidden = shut(picked)
  useKeys((key) => {
    if (key === 'ArrowRight') { forward(); return true }
    if (key === 'ArrowLeft') { back(); return true }
    if (/^[1-6]$/.test(key) && Number(key) <= card.items.length) { pick(Number(key) - 1); return true }
    return false
  })
  return (
    <>
      <div className="stack tight"><h2 ref={focusHere} tabIndex={-1} className="card-title">{card.title}</h2><p className="muted">{card.lead}</p></div>
      <div className="card-body">
        <Figure card={card} picked={picked} shut={shut} onPick={pick} />
        <div className="ex panel stack tight" aria-live="polite">
          {hidden ? <p className="muted">가린 줄을 눌러 답을 연다. {left}개 남았다.</p> : <>
            <p className="en" lang="en"><strong>{item.ex ?? titleOf(item)}</strong></p>
            <p>{item.exKo ?? item.ko}</p>
            <VoiceBar><Listen lines={[itemLine(item)]} /></VoiceBar>
          </>}
        </div>
      </div>
      <div className="dock"><button type="button" className="btn" onClick={() => setOpened(opened && left > 0 ? new Set(card.items.keys()) : opened ? null : new Set())}>{opened ? (left > 0 ? '모두 열기' : '다 보기') : '가리고 맞히기'}</button><button type="button" className="btn main" onClick={forward}>{last ? '확인 문제 풀기' : '다음 카드'}</button><span className="keys muted small">숫자로 고르고 방향키로 넘긴다</span></div>
    </>
  )
}

function Checks({ lesson }: { lesson: Lesson }) {
  const [list, setList] = useState(() => lesson.checks.map((_, i) => i))
  const [scores, setScores] = useState<number[]>([])
  const [chosen, setChosen] = useState<number | null>(null)
  const [began, setBegan] = useState(() => Date.now())
  const track = trackOf(lesson.id)
  const at = chosen === null ? scores.length : scores.length - 1
  const q = lesson.checks[list[at]!]
  const answer = (i: number) => {
    if (!q || chosen !== null || i >= q.options.length) return
    const right = i === q.answer
    cue(right)
    setChosen(i)
    const all = [...scores, Number(right)]
    setScores(all)
    if (all.length < list.length) return
    const rate = all.reduce((a, b) => a + b, 0) / all.length
    if (list.length === lesson.checks.length) void save(lesson.id, { best: rate })
    void saveAttempts([{ track, part: 'guide', unitId: lesson.id, question: 0, score: rate, seconds: Math.min(1200, Math.round((Date.now() - began) / 1000)), tag: '공부법', mode: 'drill' }])
  }
  const next = () => { setChosen(null); window.scrollTo(0, 0) }
  useKeys((key) => {
    if (chosen !== null && (key === 'Enter' || key === ' ')) { next(); return true }
    if (chosen === null && /^[1-4]$/.test(key)) { answer(Number(key) - 1); return true }
    return false
  })
  const again = (only: number[]) => { setList(only); setScores([]); setChosen(null); setBegan(Date.now()) }
  if (!q) {
    const missed = list.filter((_, i) => !scores[i])
    const practice = track === 'speaking' ? `#/speaking/drill/${lesson.id.slice(6)}` : /^(grammar|vocab)-/.test(lesson.id) ? `#/teps/weak/${TOPICS.find((t) => t.lesson === lesson.id)?.id ?? ''}` : `#/teps/drill/${lesson.id.slice(5).toUpperCase()}`
    return (
      <div className="finish">
        <Marks scores={scores} total={scores.length} big />
        <div className="stack tight"><p className="score num"><span aria-hidden="true">{list.length - missed.length}<small>/{list.length}</small></span><span className="sr">{list.length}문항 중 {list.length - missed.length}문항 맞았다</span></p><h2 ref={focusHere} tabIndex={-1}>{missed.length ? '틀린 것만 다시 본다' : '모두 맞혔다'}</h2></div>
        <div className="go-on"><a className="btn main big" href={practice}>실전 문항 풀기</a>{missed.length > 0 && <button type="button" className="btn big" onClick={() => again(missed)}>틀린 {missed.length}개 다시</button>}<a className="btn quiet" href={`#/${track}/guide`}>다른 단원 보기</a></div>
      </div>
    )
  }
  return (
    <div className="stack reader">
      <Marks scores={scores} total={list.length} at={at} />
      <h2 key={at} ref={focusHere} tabIndex={-1} className="en ask pre" lang={/[가-힣]/.test(q.q) ? undefined : 'en'}>{q.q}</h2>
      <div className="options" role="group" aria-label="보기">{q.options.map((o, i) => <button type="button" key={o} disabled={chosen !== null} className={`option${chosen !== null && i === q.answer ? ' right' : chosen === i ? ' wrong' : ''}`} onClick={() => answer(i)}><b>{LETTERS[i]}</b><span className="en">{o}</span>{chosen !== null && i === q.answer && <CheckIcon size={22} weight="bold" aria-label="정답" />}</button>)}</div>
      {chosen !== null && <Verdict ok={chosen === q.answer} title={chosen === q.answer ? '맞았다' : `정답은 ${LETTERS[q.answer]}`} onNext={next}><p>{q.why}</p></Verdict>}
    </div>
  )
}
