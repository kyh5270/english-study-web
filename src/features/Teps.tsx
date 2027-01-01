import { lazy, use, useState, type ReactNode } from 'react'
import { CheckIcon, FlagIcon, SpeakerHighIcon, StopIcon } from '@phosphor-icons/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { loadTeps, loadTepsAll } from '../data/content'
import { db } from '../data/db'
import { addCards, attemptsOf, saveAttempts } from '../data/store'
import type { TepsPart, TepsUnit } from '../domain/content'
import { paceSeconds, sectionOf, TEPS_PART, TEPS_PARTS_LIST, TEPS_SECTIONS, TEPS_STAGES, type TepsSectionId } from '../domain/exam-spec'
import { eul } from '../domain/particle'
import { oldestFirst } from '../domain/past'
import { partStats, rawRate, type Attempt } from '../domain/progress'
import { drillItems, freshMock, listeningLines, readMock, sectionItems, type MockState, type TepsItem } from '../domain/teps'
import { TOPICS, type Topic } from '../domain/weak'
import { Finish, NextPlan, PlanLeft } from '../ui/Finish'
import { cue } from '../ui/hooks/cue'
import { focusHere } from '../ui/hooks/focus'
import { useExamScreen } from '../ui/hooks/device'
import { useLatch } from '../ui/hooks/once'
import { unlockAudio, useSay } from '../ui/hooks/speech'
import { useCountdown, useEvery, useKeys, useOnMount } from '../ui/hooks/timing'
import { Clock, Phrases, Verdict } from '../ui/parts'
import { Back, Bar, Bars, Head, Loading, Marks, Meter, PartIcon } from '../ui/kit'
import { GuideDoor } from '../ui/GuideDoor'
import { MoreTeps } from './MoreTeps'
import { isArea, pastItems, PastTeps, type TepsArea } from './Past'
import { Weak } from './Weak'
import { VoiceBar } from '../ui/VoiceBar'

const Guide = lazy(() => import('./Guide'))
const SETS = [1, 2, 3, 4]
const SECTIONS = Object.keys(TEPS_SECTIONS) as TepsSectionId[]
const LETTERS = ['A', 'B', 'C', 'D'] as const

export default function Teps({ path }: { path: string[] }) {
  const attempts = useLiveQuery(() => attemptsOf('teps'), [])
  const sessions = useLiveQuery(async () => new Set((await db.sessions.toArray()).map((s) => s.id)), [])
  const extra = useLiveQuery(() => db.extra.toArray(), [])
  if (!attempts || !sessions || !extra) return <Loading />
  const last = new Map(attempts.map((a) => [a.unitId, a.at]))
  const stats = new Map(partStats(attempts).map((s) => [s.part, s]))
  const set = Number(path[1])
  if (path[0] === 'guide') return <Guide track="teps" path={path.slice(1)} />
  if (path[0] === 'again' && path[1] === 'one' && path[2]) return <Again key={path[2]} only={decodeURIComponent(path[2])} area="all" attempts={attempts} extra={extra} />
  if (path[0] === 'again' && path[1] === 'wrong' && isArea(path[2])) return <Again key={path[2]} area={path[2]} attempts={attempts} extra={extra} />
  if (path[0] === 'again') return <PastTeps attempts={attempts} extra={extra} />
  const topic = TOPICS.find((t) => t.id === path[1])
  if (path[0] === 'weak' && topic) return <Drill key={topic.id} set={{ parts: topic.parts, title: topic.label, back: '#/teps/weak', topic }} last={last} extra={extra} count={10} />
  if (path[0] === 'weak') return <Weak attempts={attempts} />
  if (path[0] === 'mock' && SETS.includes(set)) return <Mock key={set} set={set} />
  const part = TEPS_PARTS_LIST.find((p) => p === path[1])
  if (path[0] === 'drill' && part) return <Drill key={part} set={{ parts: [part], title: TEPS_PART[part].label, back: '#/teps' }} last={last} extra={extra} count={path[2] === 'short' ? 3 : 10} />
  if (path[0] === 'more' && part) return <MoreTeps key={part} part={part} />
  return (
    <div className="stack wide">
      <Head title="TEPS">135문항, 105분. 목표 327점.</Head>
      <GuideDoor track="teps" />
      <section className="stack">
        <h2>모의시험</h2>
        <p className="muted">청해 40분 뒤에 어휘, 문법, 독해를 65분 안에 원하는 순서로 푼다. 중간에 나가도 남은 시간부터 이어서 풀 수 있다.</p>
        <div className="mocks">{SETS.map((n) => { const open = sessions.has(`teps-${n}`); return <a key={n} href={`#/teps/mock/${n}`} aria-label={open ? `모의 ${n} 이어 풀기` : undefined}><span>{open ? '이어 풀기' : '모의'}</span><span className="big-num">{n}</span></a> })}</div>
      </section>
      {SECTIONS.map((id) => (
        <section key={id} className="stack">
          <h2>{TEPS_SECTIONS[id].label}</h2>
          <ul className="tiles">{TEPS_SECTIONS[id].parts.map((p) => { const s = stats.get(p); return <li key={p}><a className="tile" href={`#/teps/drill/${p}`}><PartIcon part={p} /><span><strong>{TEPS_PART[p].label}</strong><span className="small muted">{paceSeconds(p) ? `문항당 ${paceSeconds(p)}초` : `실전 ${TEPS_PART[p].questions}문항`}</span></span>{s && s.count > 0 && <Meter value={s.score} />}</a></li> })}</ul>
        </section>
      ))}
    </div>
  )
}

const intoView = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' })
const ROOMY = 720
/** 아이폰에서 지문을 읽는 동안 질문과 보기를 화면 아래에 붙여 둔다. 높이가 모자라면 지문이 먼저 보이게 내려 두고 시작한다. 넓은 화면에서는 지문 옆에 놓인다. */
function Tray({ on, children }: { on: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(() => window.innerHeight >= ROOMY)
  return (
    <div className={on ? `stack tray${open ? '' : ' low'}` : 'stack'}>
      {on && <button type="button" className="grip" aria-expanded={open} aria-label={open ? '보기 내리기' : '보기 올리기'} onClick={() => setOpen(!open)} />}
      {children}
      {on && !open && <button type="button" className="btn main lift" onClick={() => setOpen(true)}>보기 열기</button>}
    </div>
  )
}
/** 실제 시험처럼 질문과 보기도 소리로만 낸다. 답을 확인했거나 대본을 열면 글이 보인다. */
function Listening({ item, alone, revealed, children }: { item: TepsItem; alone: boolean; revealed: boolean; children: (shown: boolean) => ReactNode }) {
  const { state, play, stop } = useSay()
  const [script, setScript] = useState(false)
  useOnMount(() => { void play(listeningLines(item, true, alone)) })
  const show = revealed || script || state === 'unavailable'
  return (
    <div className="stack">
      <VoiceBar><button type="button" className="btn quiet" onClick={() => (state === 'playing' ? stop() : void play(listeningLines(item, true, true)))}>{state === 'playing' ? <StopIcon size={20} weight="fill" aria-hidden="true" /> : <SpeakerHighIcon size={20} weight="fill" aria-hidden="true" />}{state === 'playing' ? '멈추기' : '다시 듣기'}</button>{!show && <button type="button" className="btn quiet" onClick={() => setScript(true)}>대본 보기</button>}</VoiceBar>
      {state === 'cut' && <p className="note">음성이 중간에 끊겼다. 다시 듣는다.</p>}
      {state === 'unavailable' && <p className="note">소리를 내지 못해 대본으로 푼다. 인터넷 연결을 확인한다.</p>}
      {show && <div className="panel stack tight en" lang="en">{(item.unit.script ?? []).map((l, i) => <p key={i}>{l.who === 'N' ? '' : <strong>{l.who}: </strong>}{l.text}</p>)}</div>}
      {children(show)}
    </div>
  )
}

function Passage({ unit }: { unit: TepsUnit }) {
  return unit.passage ? <div className="hold panel" role="region" aria-label="지문" tabIndex={0}><p className="en sheet pre" lang="en">{unit.passage}</p></div> : null
}

function Options({ item, chosen, revealed, hideText, onPick }: { item: TepsItem; chosen: number | undefined; revealed: boolean; hideText: boolean; onPick: (n: number) => void }) {
  const q = item.unit.questions[item.question]!
  return (
    <div ref={revealed ? intoView : undefined} className={revealed ? 'options told' : 'options'} role="group" aria-label="보기">
      {q.options.map((o, i) => (
        <button type="button" key={o} className={`option${revealed && i === q.answer ? ' right' : revealed && i === chosen ? ' wrong' : ''}`} aria-pressed={chosen === i} disabled={revealed} onClick={() => onPick(i)}>
          <b>{LETTERS[i]}</b><span className="en" lang="en">{hideText ? <span className="sr">보기 {LETTERS[i]}</span> : o}</span>{revealed && i === q.answer ? <CheckIcon size={22} weight="bold" aria-label="정답" /> : revealed && i === chosen ? <span className="small">내 답</span> : null}
        </button>
      ))}
    </div>
  )
}

const wrongCard = (item: TepsItem) => {
  const q = item.unit.questions[item.question]!
  const source = item.unit.passage ?? (item.unit.script ?? []).map((l) => `${l.who}: ${l.text}`).join('\n')
  return { id: `teps:${item.key}`, source: 'teps' as const, front: `${source}\n\n${q.prompt}\n${q.options.map((o, i) => `${LETTERS[i]}. ${o}`).join('\n')}`, back: `${LETTERS[q.answer]}. ${q.options[q.answer]}`, note: q.explain }
}
const attemptOf = (item: TepsItem, answer: number | undefined, seconds: number) => {
  const q = item.unit.questions[item.question]!
  return { track: 'teps' as const, part: item.unit.part, unitId: item.unit.id, question: item.question, score: answer === q.answer ? 1 : 0, seconds, tag: q.tag }
}

interface DrillSet { parts: readonly TepsPart[]; title: string; back: string; topic?: Topic }
function Drill({ set, last, extra, count }: { set: DrillSet; last: ReadonlyMap<string, number>; extra: readonly TepsUnit[]; count: number }) {
  const { parts, topic } = set
  const units = use(loadTeps[sectionOf(parts[0]!)]())
  const [items] = useState(() => drillItems([...extra, ...units], parts, last, count, topic?.tag))
  return <Solve items={items} title={set.title} back={set.back} more={topic ? <><a className="btn quiet" href="#/teps/weak">다른 항목</a><a className="btn quiet" href={`#/teps/guide/${topic.lesson}`}>풀이법 보기</a></> : <><a className="btn quiet" href="#/teps">다른 파트</a><a className="btn quiet" href={`#/teps/guide/teps-${parts[0]!.toLowerCase()}`}>풀이법 보기</a><a className="btn quiet" href={`#/teps/more/${parts[0]!}`}>새 문항 더하기</a></>}><Recent parts={parts} tag={topic?.tag} /></Solve>
}
const MANY = 10
/** 했던 문제를 다시 낸다. 틀린 문제는 오래된 것부터 10개씩 낸다. */
function Again(props: { only?: string; area: TepsArea; attempts: readonly Attempt[]; extra: readonly TepsUnit[] }) {
  const [round, setRound] = useState(0)
  return <AgainRound key={round} {...props} onMore={() => setRound(round + 1)} />
}
function AgainRound({ only, area, attempts, extra, onMore }: { only?: string; area: TepsArea; attempts: readonly Attempt[]; extra: readonly TepsUnit[]; onMore: () => void }) {
  const all = use(loadTepsAll())
  const past = pastItems([...extra, ...all.listening, ...all.language, ...all.reading], attempts, area)
  const wrong = past.filter((p) => p.rate < 1)
  const [items] = useState(() => (only === undefined ? oldestFirst(wrong, MANY) : past.filter((p) => p.key === only)).map((p) => p.item))
  const list = <a className="btn quiet" href="#/teps/again">했던 문제</a>
  if (!items.length) return <div className="stack reader"><Bar to="#/teps/again" title="다시 풀기" /><p className="note">다시 풀 문제가 없다.</p><div className="row">{list}</div></div>
  return <Solve items={items} title="다시 풀기" back="#/teps/again" more={<>{only === undefined && wrong.length > 0 && <button type="button" className="btn" onClick={() => { window.scrollTo(0, 0); onMore() }}>남은 틀린 문제 {wrong.length}개 풀기</button>}{list}</>} />
}
function Solve({ items, title, back, more, children }: { items: readonly TepsItem[]; title: string; back: string; more: ReactNode; children?: ReactNode }) {
  const sound = (i: TepsItem) => sectionOf(i.unit.part) === 'listening'
  const audio = items.some(sound)
  const [started, setStarted] = useState(!audio)
  const [at, setAt] = useState(0)
  const [chosen, setChosen] = useState<number | undefined>()
  const [revealed, setRevealed] = useState(false)
  const [since, setSince] = useState(() => Date.now())
  const [took, setTook] = useState(0)
  const [scores, setScores] = useState<number[]>([])
  const right = scores.filter(Boolean).length
  const item = items[at]
  const pace = item ? paceSeconds(item.unit.part) : null
  const [guessed, setGuessed] = useState(false)
  const confirm = async () => {
    if (!item || chosen === undefined || revealed) return
    const seconds = Math.max(1, Math.min(600, Math.round((Date.now() - since) / 1000)))
    const attempt = attemptOf(item, chosen, seconds)
    setTook(seconds)
    setRevealed(true)
    setScores([...scores, attempt.score])
    cue(attempt.score === 1)
    await saveAttempts([{ ...attempt, mode: 'drill' }])
    if (!attempt.score) await addCards([wrongCard(item)], true)
  }
  const next = () => {
    window.scrollTo(0, 0)
    setAt(at + 1)
    setChosen(undefined)
    setRevealed(false)
    setGuessed(false)
    setSince(Date.now())
  }
  useKeys((key) => {
    if (!item || !started) return false
    if (!revealed && /^[1-4]$/.test(key)) { setChosen(Number(key) - 1); return true }
    if (key === 'Enter' || key === ' ') { if (revealed) next(); else void confirm(); return true }
    return false
  })
  if (!started)
    return (
      <div className="stack reader">
        <Bar to={back} title={title} />
        <p>{items.length}문항. 청해는 실제 시험처럼 보기까지 음성으로 나온다. 소리를 켜고 시작한다.</p>
        <div className="dock"><button type="button" className="btn main" onClick={() => { unlockAudio(); setSince(Date.now()); setStarted(true) }}>시작</button></div>
      </div>
    )
  if (!item)
    return (
      <Finish scores={scores} title={`${eul(title)} 끝냈다`} result={{ right, total: items.length, unit: '문항' }} more={more}>
        {children}
        <p>{right < items.length ? `틀린 ${items.length - right}문항은 복습함에 담았다. 내일 계획에 나온다.` : '틀린 문항이 없다.'} <span className="muted"><PlanLeft /></span></p>
      </Finish>
    )
  const q = item.unit.questions[item.question]!
  const ask = (shown: boolean) => (
    <>
      {shown ? <h2 key={item.key} ref={focusHere} tabIndex={-1} className="en ask" lang="en">{q.prompt}</h2> : <h2 key={item.key} ref={focusHere} tabIndex={-1} className="ask">듣고 답을 고른다</h2>}
      <Options item={item} chosen={chosen} revealed={revealed} hideText={!shown} onPick={setChosen} />
    </>
  )
  const reading = item.unit.passage !== undefined && sectionOf(item.unit.part) === 'reading'
  return (
    <div className="stack">
      <Bar to={back} title={title}><p className="muted"><span className="num">{at + 1}</span> / {items.length}</p></Bar>
      <Marks scores={scores} total={items.length} at={at} />
      <div className={reading ? 'split two' : item.unit.passage ? 'split reader center duo' : 'split reader center'}>
        <Passage unit={item.unit} />
        <Tray key={item.key} on={reading && !revealed}>
          {sound(item) ? <Listening key={item.key} item={item} alone={items[at - 1]?.unit.id !== item.unit.id} revealed={revealed}>{ask}</Listening> : ask(true)}
          {revealed
            ? <><Phrases items={item.unit.vocab} source="teps" scope={item.unit.id} />
              <Verdict ok={chosen === q.answer} title={chosen === q.answer ? '맞았다' : `정답은 ${LETTERS[q.answer]}`} onNext={next}><p>{q.explain}</p>{pace && <p className="small">{took}초 걸렸다. 권하는 속도는 {pace}초다.</p>}{chosen === q.answer && <button type="button" className="btn guess" disabled={guessed} onClick={() => { setGuessed(true); void addCards([wrongCard(item)], true) }}>{guessed ? '복습함에 담았다' : '찍었다'}</button>}</Verdict></>
            : <div className="dock"><button type="button" className="btn main" disabled={chosen === undefined} onClick={() => void confirm()}>정답 확인</button><span className="keys muted small">1~4로 고르고 Enter로 넘긴다</span></div>}
        </Tray>
      </div>
    </div>
  )
}

function Recent({ parts, tag }: { parts: readonly TepsPart[]; tag: string | undefined }) {
  const rate = useLiveQuery(async () => {
    const list = (await attemptsOf('teps')).filter((a) => parts.some((p) => p === a.part) && (tag === undefined || a.tag === tag)).sort((a, b) => a.at - b.at).slice(-40)
    return { count: list.length, value: rawRate(list) ?? 0 }
  }, [parts, tag])
  return rate ? <div className="line"><span className="muted">최근 {rate.count}문항 정답률</span><strong className="num">{Math.round(rate.value * 100)}%</strong><Meter value={rate.value} /></div> : null
}

function Mock({ set }: { set: number }) {
  const all = use(loadTepsAll())
  const id = `teps-${set}`
  const saved = useLiveQuery(async () => ({ value: readMock((await db.sessions.get(id))?.data), past: await db.sessions.get(`${id}-result`) }), [id])
  const [state, setState] = useState<MockState | null>(null)
  const [view, setView] = useState<'ready' | 'run' | 'done'>('ready')
  const [result, setResult] = useState<{ item: TepsItem; answer: number | undefined }[]>([])
  const [resetting, setResetting] = useState(false)
  const left = useExamScreen(view === 'run')
  if (!saved) return <Loading />
  const current = state ?? saved.value ?? freshMock()
  const stage = TEPS_STAGES[current.stage]!
  const items = SECTIONS.flatMap((s) => sectionItems(all[s], s, set))
  const show = (answers: MockState['answers']) => {
    setResult(items.map((item) => ({ item, answer: answers[item.key] })))
    setView('done')
  }
  /** 풀던 답을 지우는 일까지 한 번에 저장해, 중간에 끊겨도 기록이 겹치거나 빠지지 않는다. */
  const submit = async (final: MockState) => {
    await db.transaction('rw', db.attempts, db.cards, db.sessions, async () => {
      if (!(await db.sessions.get(id))) return
      await saveAttempts(items.map((i) => ({ ...attemptOf(i, final.answers[i.key], Math.round((final.spent[i.key] ?? 0) / 1000)), mode: 'mock', mock: set })))
      const missed = (i: TepsItem) => final.answers[i.key] !== i.unit.questions[i.question]!.answer
      await addCards([...items.filter(missed), ...items.filter((i) => final.flags[i.key] && !missed(i))].slice(0, 40).map(wrongCard), true)
      await db.sessions.delete(id)
      await db.sessions.put({ id: `${id}-result`, data: final.answers, at: Date.now() })
    })
    show(final.answers)
  }
  if (view === 'done') return <Result set={set} result={result} left={left} />
  if (view === 'ready')
    return (
      <div className="stack reader">
        <Back to="#/teps">TEPS</Back>
        <h1>TEPS 모의 {set}: {stage.label}</h1>
        <p>{stage.questions}문항, 남은 시간 {Math.ceil(current.remaining / 60_000)}분.{current.stage === 0 ? ' 질문과 보기는 음성으로만 나온다.' : ' 푸는 순서는 자유다. 문항 목록에서 원하는 곳으로 바로 간다.'}</p>
        <div className="dock"><button type="button" className="btn main" onClick={() => { unlockAudio(); setState(current); setView('run') }}>{saved.value ? '이어 풀기' : '시작'}</button>
          {saved.value && !resetting && <button type="button" className="btn quiet" onClick={() => setResetting(true)}>처음부터</button>}</div>
        {saved.past && <button type="button" className="btn" onClick={() => show(saved.past!.data as MockState['answers'])}>{new Date(saved.past.at).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })} 결과와 해설 보기</button>}
        {resetting && saved.value && <div className="note stack tight" role="alert"><p>지금까지 고른 답과 남은 시간을 지운다.</p><div className="row"><button type="button" className="btn" onClick={() => { void db.sessions.delete(id); setState(freshMock()); setResetting(false) }}>지우고 처음부터</button><button type="button" className="btn quiet" onClick={() => setResetting(false)}>취소</button></div></div>}
      </div>
    )
  return (
    <Section key={current.stage} set={set} items={stage.sections.flatMap((s) => sectionItems(all[s], s, set))} stage={stage} initial={current}
      onSave={(s) => void db.sessions.put({ id, data: s, at: Date.now() })}
      onEnd={async (s) => {
        const upcoming = TEPS_STAGES[s.stage + 1]
        if (!upcoming) { await submit(s); return }
        const next = { ...s, stage: s.stage + 1, at: 0, remaining: upcoming.minutes * 60_000 }
        await db.sessions.put({ id, data: next, at: Date.now() })
        setState(next)
        setView('ready')
      }} />
  )
}

function Section({ set, items, stage, initial, onSave, onEnd }: { set: number; items: TepsItem[]; stage: (typeof TEPS_STAGES)[number]; initial: MockState; onSave: (s: MockState) => void; onEnd: (s: MockState) => Promise<void> }) {
  const [deadline, setDeadline] = useState<number | null>(() => Date.now() + initial.remaining)
  const [state, setState] = useState(initial)
  const [since, setSince] = useState(() => Date.now())
  const [asking, setAsking] = useState(false)
  const over = useLatch()
  const item = items[state.at]!
  const q = item.unit.questions[item.question]!
  const section = sectionOf(item.unit.part)
  const audio = section === 'listening'
  const snapshot = (s: MockState): MockState => {
    const now = Math.min(Date.now(), deadline ?? Infinity)
    return { ...s, remaining: Math.max(0, (deadline ?? now) - now), spent: { ...s.spent, [item.key]: (s.spent[item.key] ?? 0) + Math.max(0, now - since) } }
  }
  const commit = (change: Partial<MockState>) => {
    if (over.shut) return
    const next = { ...snapshot(state), ...change }
    setState(next)
    setSince(Date.now())
    onSave(next)
  }
  const end = () => {
    if (!over.close()) return
    const final = snapshot(state)
    setDeadline(null)
    void onEnd(final)
  }
  const remaining = useCountdown(deadline, initial.remaining, end)
  useEvery(5000, () => commit({}))
  const move = (at: number) => { if (at >= 0 && at < items.length) { window.scrollTo(0, 0); setAsking(false); commit({ at }) } }
  const pick = (n: number) => commit({ answers: { ...state.answers, [item.key]: n } })
  const flagged = state.flags[item.key] === true
  const flag = () => { const { [item.key]: had, ...rest } = state.flags; commit({ flags: had ? rest : { ...rest, [item.key]: true } }) }
  useKeys((key) => {
    if (/^[1-4]$/.test(key)) { pick(Number(key) - 1); return true }
    if (key === '5') { flag(); return true }
    if (key === 'ArrowRight' || key === 'Enter') { move(state.at + 1); return true }
    if (key === 'ArrowLeft' && !audio) { move(state.at - 1); return true }
    return false
  })
  const blank = items.filter((i) => state.answers[i.key] === undefined).length
  const isLast = state.at === items.length - 1
  return (
    <div className="stack">
      <div className="row between"><p><strong>{audio ? `모의 ${set} 청해` : TEPS_PART[item.unit.part].label}</strong> <span className="muted"><span className="num">{state.at + 1}</span> / {items.length}</span></p><Clock ms={remaining} total={stage.minutes * 60} small /></div>
      <div className={item.unit.passage && section === 'reading' ? 'split two' : 'split reader center'}>
        <Passage unit={item.unit} />
        <Tray key={item.key} on={Boolean(item.unit.passage) && section === 'reading'}>
          {audio ? <ExamAudio key={item.key} item={item} chosen={state.answers[item.key]} onPick={pick} /> : <><h1 className="en ask" lang="en" ref={focusHere} tabIndex={-1}>{q.prompt}</h1><Options item={item} chosen={state.answers[item.key]} revealed={false} hideText={false} onPick={pick} /></>}
          <div className="dock">
            {!audio && <button type="button" className="btn" disabled={state.at === 0} onClick={() => move(state.at - 1)}>이전</button>}
            {isLast ? <button type="button" className="btn main" onClick={() => (blank && !asking ? setAsking(true) : end())}>{asking ? '그래도 제출' : `${audio ? '청해' : '시험'} 제출`}</button> : <button type="button" className="btn main" onClick={() => move(state.at + 1)}>다음</button>}
            <button type="button" className="btn icon" aria-pressed={flagged} aria-label="다시 볼 문항으로 표시" onClick={flag}><FlagIcon size={20} weight={flagged ? 'fill' : 'bold'} /></button>
            <span className="keys muted small">1~4 선택, 5 표시, 방향키 이동</span>
          </div>
          {asking && <p className="note" role="alert">{blank}문항이 비어 있다. 제출하면 돌아올 수 없다.</p>}
        </Tray>
      </div>
      {!audio && <Sheet items={items} state={state} move={move} />}
      <p><a href="#/teps" onClick={() => { if (!over.shut) onSave(snapshot(state)) }}>저장하고 나가기</a></p>
    </div>
  )
}

/** 95문항을 파트별로 나눠 보여 주고, 비운 문항과 표시한 문항으로 바로 간다. */
function Sheet({ items, state, move }: { items: TepsItem[]; state: MockState; move: (at: number) => void }) {
  const rows = items.map((item, at) => ({ item, at, blank: state.answers[item.key] === undefined, flag: state.flags[item.key] === true }))
  const parts = TEPS_PARTS_LIST.filter((p) => rows.some((r) => r.item.unit.part === p))
  return (
    <details className="exam-sheet">
      <summary>문항 목록, 빈 문항 {rows.filter((r) => r.blank).length}개, 표시 {rows.filter((r) => r.flag).length}개</summary>
      <div className="stack tight">{parts.map((p) => (
        <section key={p} aria-label={TEPS_PART[p].label}>
          <h2>{TEPS_PART[p].label}</h2>
          <div className="dots">{rows.filter((r) => r.item.unit.part === p).map((r) => <button type="button" key={r.item.key} className={[r.blank ? '' : 'done', r.flag ? 'flag' : ''].join(' ').trim()} aria-current={r.at === state.at ? 'true' : undefined} aria-label={`${r.at + 1}번${r.blank ? ' 비어 있음' : ''}${r.flag ? ' 표시함' : ''}`} onClick={() => move(r.at)}>{r.at + 1}</button>)}</div>
        </section>
      ))}</div>
    </details>
  )
}

/** 실전과 같은 횟수만 들려준다. 음성이 없는 기기에서는 글로 보여 준다. */
function ExamAudio({ item, chosen, onPick }: { item: TepsItem; chosen: number | undefined; onPick: (n: number) => void }) {
  const { state, play } = useSay()
  useOnMount(() => { void play(listeningLines(item, true), 1) })
  const q = item.unit.questions[item.question]!
  const text = state === 'unavailable'
  return (
    <div className="stack">
      <h1 style={{ fontSize: '1.15rem' }} ref={focusHere} tabIndex={-1}>{text ? <span className="en" lang="en">{q.prompt}</span> : state === 'playing' ? '음성이 나오고 있다' : state === 'cut' ? '음성이 끊겼다' : '답을 고른다'}</h1>
      {state === 'cut' && <div className="row"><button type="button" className="btn" onClick={() => void play(listeningLines(item, true), 1)}>끊긴 음성 다시 듣기</button></div>}
      {!text && <div className="panel" style={{ height: '7rem', color: state === 'playing' ? 'var(--f-text)' : 'var(--line)' }}><Bars /></div>}
      {text && <div className="panel stack tight en" lang="en">{(item.unit.script ?? []).map((l, i) => <p key={i}>{l.who === 'N' ? '' : <strong>{l.who}: </strong>}{l.text}</p>)}</div>}
      <Options item={item} chosen={chosen} revealed={false} hideText={!text} onPick={onPick} />
    </div>
  )
}

function Result({ set, result, left }: { set: number; result: { item: TepsItem; answer: number | undefined }[]; left: number }) {
  const ok = (r: { item: TepsItem; answer: number | undefined }) => r.answer === r.item.unit.questions[r.item.question]!.answer
  const wrong = result.filter((r) => !ok(r))
  return (
    <div className="stack wide reader">
      <Back to="#/teps">TEPS</Back>
      <div className="stack tight"><h1>TEPS 모의 {set} 결과</h1><p className="muted">정답 수다. 공식 점수는 문항 난도를 반영하므로 여기서 환산하지 않는다.</p></div>
      {left > 0 && <p className="note">시험 중 화면을 {left}번 벗어났다.</p>}
      <ul className="list panel">{SECTIONS.map((s) => { const own = result.filter((r) => sectionOf(r.item.unit.part) === s); const n = own.filter(ok).length; return <li key={s}><div className="line"><strong>{TEPS_SECTIONS[s].label}</strong><strong className="num">{n} / {own.length}</strong><Meter value={n / Math.max(1, own.length)} /></div></li> })}</ul>
      <section className="stack">
        <h2>틀린 문항 {wrong.length}개</h2>
        {wrong.length > 40 && <p className="muted">앞의 40개만 복습함에 담았다.</p>}
        {wrong.map(({ item, answer }) => { const q = item.unit.questions[item.question]!; return <details key={item.key}><summary>{TEPS_PART[item.unit.part].label}: {q.tag}{answer === undefined ? ' (비움)' : ''}</summary><div className="stack"><p className="en pre" lang="en">{item.unit.passage ?? (item.unit.script ?? []).map((l) => `${l.who}: ${l.text}`).join('\n')}</p><p className="en" lang="en"><strong>{q.prompt}</strong></p><Options item={item} chosen={answer} revealed hideText={false} onPick={() => undefined} /><p>{q.explain}</p></div></details> })}
      </section>
      <div className="go-on"><NextPlan /></div>
    </div>
  )
}
