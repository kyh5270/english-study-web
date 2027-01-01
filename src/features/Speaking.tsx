import { lazy, use, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { loadSpeaking } from '../data/content'
import { db } from '../data/db'
import { addCards, attemptsOf, dropNotes, loadNotes, markRecording, markTake, removeRecording, ofRun, removeTake, saveAttempts, saveLast, type AnswerNote, type Said } from '../data/store'
import type { SpeakingPart, SpeakingUnit } from '../domain/content'
import type { Feedback } from '../domain/feedback'
import { heardText, type HeardWord } from '../domain/heard'
import { partStats } from '../domain/progress'
import { SPEAKING } from '../domain/exam-spec'
import { deviceScore, used, type DeviceScore } from '../domain/score'
import { mockSteps, promptText, questionText, sampleText, unitSteps, type Step } from '../domain/timeline'
import { FeedbackBox } from '../ui/FeedbackBox'
import { useExamScreen } from '../ui/hooks/device'
import { useSpeakingRun } from '../ui/hooks/exam'
import { focusLost, goHere, takeOver } from '../ui/hooks/focus'
import { Closing, useNote } from '../ui/hooks/note'
import { useOnce } from '../ui/hooks/once'
import { useRecorder, type Take } from '../ui/hooks/recorder'
import { useRetake, type Retake } from '../ui/hooks/retake'
import { unlockAudio } from '../ui/hooks/speech'
import { PastOne, PastSpeaking } from './Past'
import { NextPlan } from '../ui/Finish'
import { GuideDoor } from '../ui/GuideDoor'
import { Heard } from '../ui/Heard'
import { Bar, Bars, Head, Loading, Meter, PartIcon } from '../ui/kit'
import { useLevelBars } from '../ui/hooks/timing'
import { Choice, Clock, ReadAlong, Phrases, Mine, Playback } from '../ui/parts'
import { loadPhotos } from '../ui/hooks/photos'
import { Scene } from '../ui/Photo'
import { ScoreCard } from '../ui/Score'
import { Slashed } from '../ui/Slashed'
import { VoiceBar } from '../ui/VoiceBar'

const Guide = lazy(() => import('./Guide'))
const PARTS = Object.keys(SPEAKING) as SpeakingPart[]

export default function Speaking({ path }: { path: string[] }) {
  const units = use(loadSpeaking())
  const attempts = useLiveQuery(() => attemptsOf('speaking'), [])
  if (!attempts) return <Loading />
  const last = new Map(attempts.map((a) => [a.unitId, a.at]))
  const mock = Number(path[1])
  if (path[0] === 'guide') return <Guide track="speaking" path={path.slice(1)} />
  if (path[0] === 'mock' && mock >= 1 && mock <= 8) return <Exam key={path[1]} steps={mockSteps(units, mock)} title={`토익 스피킹 모의 ${mock}`} mock={mock} />
  if (path[0] === 'again') {
    const unit = units.find((u) => u.id === path[1])
    if (unit && path[2] === 'go') return <Drill key={unit.id} first={unit} back={`#/speaking/again/${unit.id}`} />
    return unit ? <PastOne unit={unit} attempts={attempts} /> : <PastSpeaking attempts={attempts} />
  }
  const part = PARTS.find((p) => p === path[1])
  if (path[0] === 'drill' && part) {
    const unit = units.filter((u) => u.part === part && u.mock === null).sort((a, b) => (last.get(a.id) ?? 0) - (last.get(b.id) ?? 0))[0]
    if (unit) return <Drill key={part} first={unit} />
  }
  return (
    <div className="stack wide">
      <Head title="토익 스피킹">11문항, 약 20분. 목표 160점.</Head>
      <GuideDoor track="speaking" />
      <section className="stack">
        <h2>모의시험</h2>
        <p className="muted">시작하면 멈출 수 없다. 조용한 곳에서 이어폰을 준비한다.</p>
        <div className="mocks">{[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <a key={n} href={`#/speaking/mock/${n}`}><span>모의</span><span className="big-num">{n}</span></a>)}</div>
      </section>
      <section className="stack">
        <h2>파트 훈련</h2>
        <ul className="tiles">{partStats(attempts).filter((s) => s.track === 'speaking').map(({ part: p, label, count, score }) => { const s = SPEAKING[p as SpeakingPart]; return <li key={p}><a className="tile" href={`#/speaking/drill/${p}`}><PartIcon part={p} /><span><strong>{label}</strong><span className="muted small">{s.numbers}번, 응답 {[...new Set(s.answers)].join('초·')}초</span></span>{count > 0 && <Meter value={score} />}</a></li> })}</ul>
      </section>
    </div>
  )
}

function Drill({ first, back }: { first: SpeakingUnit; back?: string }) {
  const [unit] = useState(first)
  const [round, setRound] = useState(0)
  return <Exam key={round} steps={unitSteps(unit)} title={SPEAKING[unit.part].label} back={back} onRetry={() => setRound(round + 1)} />
}

/** 이어서 채점할 때 되살리는 글과 다시 말한 녹음 */
interface Kept { note: AnswerNote; second: Retake | null }
interface Pending { startedAt: number; scores: Record<string, number>; partial?: boolean }
const keysOf = (steps: readonly Step[]) => [...new Set(steps.map((s) => `${s.unit.id}:${s.question}`))]
const wrote = (n: AnswerNote | undefined) => Boolean(n && (n.first.text.trim() || n.first.ai))
interface ExamProps { steps: readonly Step[]; title: string; mock?: number; back?: string | undefined; onRetry?: () => void }
function Exam({ steps: initial, title, mock, back = '#/speaking', onRetry }: ExamProps) {
  const [steps] = useState(initial)
  const [phase, setPhase] = useState<'ready' | 'run' | 'score'>('ready')
  const [takes, setTakes] = useState<ReadonlyMap<string, Take>>(new Map())
  const id = `speaking-score:${mock ?? initial[0]!.unit.id}`
  const waiting = useLiveQuery(async () => (await db.sessions.get(id))?.data as Pending | undefined, [id])
  const [scores, setScores] = useState<Record<string, number>>({})
  const [startedAt, setStartedAt] = useState(0)
  const [partial, setPartial] = useState(false)
  const [kept, setKept] = useState<ReadonlyMap<string, Kept>>(new Map())
  const recorder = useRecorder()
  const left = useExamScreen(phase === 'run')
  const begin = async () => {
    unlockAudio()
    setStartedAt(Date.now())
    setPartial(false)
    setKept(new Map())
    if (waiting) void dropNotes(keysOf(steps), waiting.startedAt).catch(() => undefined)
    await Promise.all([recorder.open(), loadPhotos([...new Set(steps.flatMap((s) => (s.unit.part === 'picture' ? [s.unit.scene] : [])))])])
    setPhase('run')
  }
  const keep = (s: Record<string, number>, cut = partial) => db.sessions.put({ id, data: { startedAt, scores: s, partial: cut } satisfies Pending, at: Date.now() })
  const resume = async (p: Pending) => {
    const units = [...new Set(steps.map((s) => s.unit.id))]
    const since = (await db.recordings.where('unitId').anyOf(units).toArray()).filter((r) => ofRun(r, p.startedAt))
    const found = since.filter((r) => !r.again)
    /** 중간에 그만둔 뒤 녹음을 모두 지웠으면 채점할 것이 없다. */
    const notes = await loadNotes(keysOf(steps), p.startedAt)
    if (p.partial && !found.length && !Object.keys(p.scores).length && ![...notes.values()].some(wrote)) return void (await db.sessions.delete(id))
    setTakes(new Map(found.map((r) => [`${r.unitId}:${r.question}`, { blob: r.blob, seconds: r.seconds, peaks: r.peaks ?? [] }])))
    setKept(new Map([...notes].map(([k, note]) => {
      const r = note.secondId === null ? undefined : since.find((x) => x.id === note.secondId)
      return [k, r ? { note, second: { blob: r.blob, seconds: r.seconds, peaks: r.peaks ?? [], id: r.id, saved: true } } : { note: { ...note, second: NONE, secondId: null }, second: null }]
    })))
    setScores(p.scores)
    setPartial(p.partial ?? false)
    setStartedAt(p.startedAt)
    setPhase('score')
  }
  if (phase === 'run') return <Run back={back} run={startedAt} steps={steps} title={title} mock={mock} recorder={recorder} left={left} onTake={() => void keep({}, true)} onDone={(t) => { void keep({}, false); setTakes(t); setPhase('score') }} />
  if (phase === 'score') return <Score back={back} steps={partial ? steps.filter((s) => takes.has(`${s.unit.id}:${s.question}`) || scores[`${s.unit.id}:${s.question}`] !== undefined || wrote(kept.get(`${s.unit.id}:${s.question}`)?.note)) : steps} takes={takes} partial={partial} mock={mock} title={title} left={left} startedAt={startedAt} scores={scores} onScores={(s) => { setScores(s); void keep(s) }} kept={kept} onSaved={async () => { await dropNotes(keysOf(steps), startedAt); await db.sessions.delete(id) }} onRetry={onRetry} />
  const minutes = Math.ceil(steps.reduce((s, x) => s + x.seconds, 0) / 60)
  return (
    <div className="stack reader">
      <Bar to={back} title={title} />
      <p>{mock ? '11문항을 실제 순서와 시간으로 푼다.' : '실제 시험과 같은 준비 시간과 응답 시간으로 한 문제를 푼다.'} 약 {minutes}분 걸린다.</p>
      <ul className="stack tight muted"><li>시작을 누르면 마이크 권한을 묻는다. 허용하지 않아도 시간에 맞춰 말할 수 있다.</li><li>녹음은 이 브라우저에만 저장된다.</li><li>시험 중 다른 앱으로 넘어가면 녹음이 끊길 수 있다.</li></ul>
      {waiting && <p className="note">채점을 마치지 않은 답변이 있다. 새로 시작하면 채점 기회는 사라진다.</p>}
      <div className="dock">{waiting && <button type="button" className="btn main big" onClick={() => void resume(waiting)}>이어서 채점</button>}<button type="button" className={waiting ? 'btn' : 'btn main big'} onClick={() => void begin()}>{waiting ? '새로 시작' : '시작'}</button></div>
    </div>
  )
}

const KIND = { study: '자료 읽기', prep: '준비', answer: '응답' } as const

function Run({ back, run, steps, title, mock, recorder, left, onTake, onDone }: { back: string; run: number; onTake: () => void; steps: readonly Step[]; title: string; mock: number | undefined; recorder: ReturnType<typeof useRecorder>; left: number; onDone: (t: Map<string, Take>) => void }) {
  const { step, stage, heard, remaining, unsaved, next } = useSpeakingRun(steps, recorder, run, onTake, onDone)
  const [quitting, setQuitting] = useState(false)
  const hideQuestion = step.unit.part === 'info' && heard && step.kind !== 'study'
  const total = steps.at(-1)?.number ?? 1
  const first = steps[0]?.number ?? 1
  return (
    <div className="run">
      <div className="full stack tight">
        {mock ? <div className="row between"><p><strong>{title}</strong></p><p className="muted">{step.number} / 11번</p><button type="button" className="btn quiet" onClick={() => setQuitting(true)}>그만두기</button></div> : <Bar to={back} title={title} heading="p">{SPEAKING[step.unit.part].answers.length > 1 && <p className="muted">{step.question + 1}번째 질문</p>}</Bar>}
        {quitting && <div className="note stack tight" role="alert"><p>여기서 끝낸다. 지금까지 녹음한 답은 이 모의시험을 다시 열어 채점할 수 있다.</p><div className="row"><a className="btn" href="#/speaking">끝내고 나가기</a><button type="button" className="btn quiet" onClick={() => setQuitting(false)}>계속 풀기</button></div></div>}
        {total > first && <div className="steps" aria-hidden="true">{Array.from({ length: total - first + 1 }, (_, i) => <i key={i} className={first + i < step.number ? 'done' : first + i === step.number ? 'now' : ''} />)}</div>}
      </div>
      <div className={`stage ${stage === 'running' ? step.kind : 'wait'}`}>
        <div>
          <h1 aria-live="polite">{stage === 'starting' ? '곧 시작' : stage === 'hearing' ? '질문 듣기' : stage === 'saving' ? '저장' : KIND[step.kind]}</h1>
          {recorder.recording ? <p className="rec">녹음 중</p> : step.kind === 'answer' && recorder.state === 'blocked' ? <p>녹음 없이 진행</p> : null}
        </div>
        {stage === 'running' && <Clock ms={remaining} total={step.seconds} />}
        {recorder.recording ? <Live level={recorder.level} /> : <Bars />}
      </div>
      <div className="stack">
        {left > 0 && <p className="note">화면을 벗어난 동안 시간이 흘렀고 녹음이 끊겼을 수 있다.</p>}
        {unsaved && <p className="note" role="alert">저장 공간이 모자라 녹음을 기기에 남기지 못했다. 채점할 때까지는 들을 수 있다.</p>}
        <Prompt unit={step.unit} question={step.question} hideQuestion={hideQuestion} reading={step.kind === 'study'} />
        {!mock && stage === 'running' && <div className="dock"><button type="button" className="btn" onClick={() => void next()}>{step.kind === 'answer' ? '답변 끝내기' : '준비 끝내기'}</button></div>}
      </div>
    </div>
  )
}

const SILENCE = Array.from({ length: 24 }, () => 0.05)
function Live({ level }: { level: () => number }) {
  const ref = useRef<HTMLDivElement>(null)
  useLevelBars(ref, level)
  return <div ref={ref} style={{ gridColumn: '1 / -1' }}><Bars values={SILENCE} className="live" /></div>
}

function Prompt({ unit, question, hideQuestion = false, reading = false }: { unit: SpeakingUnit; question: number; hideQuestion?: boolean; reading?: boolean }) {
  const text = questionText(unit, question)
  return (
    <div className="stack">
      {unit.part === 'respond' && <p className="en muted" lang="en">{unit.intro}</p>}
      {unit.part === 'info' && <InfoTable unit={unit} />}
      {unit.part === 'info' && reading ? <p className="muted">표를 읽는다. 질문은 음성으로 나온다.</p> : hideQuestion ? <p className="muted">실제 시험처럼 질문은 음성으로만 나온다.</p> : <p className="en sheet" lang="en"><strong>{text}</strong></p>}
      {unit.part === 'read' && <p className="en sheet panel" lang="en">{unit.text}</p>}
      {unit.part === 'picture' && <Scene id={unit.scene} />}
    </div>
  )
}

function InfoTable({ unit }: { unit: Extract<SpeakingUnit, { part: 'info' }> }) {
  const t = unit.table
  return (
    <div className="panel stack tight en" lang="en">
      <h2>{t.heading}</h2>
      {t.details.map((d) => <p key={d}>{d}</p>)}
      <div className="scroll" tabIndex={0} role="group" aria-label={t.heading}><table><thead><tr>{t.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{t.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>
      {t.notes.map((n) => <p key={n} className="small">{n}</p>)}
    </div>
  )
}

const RUBRIC: readonly (readonly [number, string])[] = [[0, '답하지 못함'], [1, '뜻이 거의 안 통함'], [2, '통하지만 멈춤·오류가 잦음'], [3, '내용이 맞고 매끄러움']]
const RUBRIC_LONG: readonly (readonly [number, string])[] = [[0, '답하지 못함'], [1, '의견만 말함'], [2, '이유가 약함'], [3, '이유 하나를 설명함'], [4, '이유와 예가 분명함'], [5, '60초를 짜임새 있게 채움']]

/** 준비하고 듣고 채점한 시간까지 공부한 시간으로 센다. 채점을 미뤄 두었을 때는 시험 시간의 두 배까지만 센다. */
const share = (steps: readonly Step[], startedAt: number, answers: number) => Math.round(Math.min((Date.now() - startedAt) / 1000, steps.reduce((s, x) => s + x.seconds, 0) * 2) / answers)

function Score({ back, steps, takes, kept, partial, mock, title, left, startedAt, scores, onScores, onSaved, onRetry }: { back: string; steps: readonly Step[]; takes: ReadonlyMap<string, Take>; kept: ReadonlyMap<string, Kept>; partial: boolean; mock: number | undefined; title: string; left: number; startedAt: number; scores: Record<string, number>; onScores: (s: Record<string, number>) => void; onSaved: () => Promise<void>; onRetry: (() => void) | undefined }) {
  const answers = steps.filter((s) => s.kind === 'answer')
  const [saved, setSaved] = useState(false)
  const [closing] = useState(() => new Closing())
  const [talking, setTalking] = useState<string | null>(null)
  const key = (s: Step) => `${s.unit.id}:${s.question}`
  const once = useOnce()
  const real = mock !== undefined && !partial
  const save = () => once('save', async () => {
    const each = share(steps, startedAt, answers.length)
    const now = new Date()
    closing.close(now.getTime())
    await db.transaction('rw', db.attempts, db.cards, db.sessions, db.recordings, async () => {
      await saveAttempts(answers.map((s) => ({ track: 'speaking', part: s.unit.part, unitId: s.unit.id, question: s.question, score: (scores[key(s)] ?? 0) / SPEAKING[s.unit.part].max, seconds: Math.max(s.seconds, each), tag: '', mode: real ? 'mock' : 'drill', ...(real ? { mock } : {}) })), now)
      await saveLast(answers.map((s) => ({ unitId: s.unit.id, question: s.question })), startedAt, now.getTime())
      await addCards(answers.filter((s) => s.unit.part !== 'read' && s.unit.part !== 'picture' && (scores[key(s)] ?? 0) / SPEAKING[s.unit.part].max < 0.6).map((s) => ({ id: `speaking:${key(s)}`, source: 'speaking' as const, front: promptText(s.unit, s.question), back: sampleText(s.unit, s.question), note: '' })))
      await onSaved()
    }).catch((e: unknown) => { closing.close(null); throw e })
    setSaved(true)
  })
  const missing = answers.filter((s) => scores[key(s)] === undefined).length
  return (
    <div className="stack reader">
      <Bar to={back} title={`${title} 채점`} />
      <p className="muted">내 녹음을 먼저 듣고 고른다. 공식 점수가 아니라 다음 훈련을 정하는 기준이다.</p>
      {partial && <p className="note">중간에 끝낸 시험이다. 녹음한 {answers.length}문항만 채점하고, 모의시험 점수 대신 파트 연습으로 남긴다.</p>}
      {left > 0 && <p className="note">시험 중 화면을 {left}번 벗어났다. 이번 결과는 실전 기록으로 보기 어렵다.</p>}
      <ol className="stack wide">
        {answers.map((s) => <Answer key={key(s)} step={s} take={takes.get(key(s))} score={scores[key(s)]} numbered={Boolean(mock)} startedAt={startedAt} kept={kept.get(key(s))} closing={closing} talking={talking === key(s)} busy={talking !== null} onTalk={(on) => setTalking(on ? key(s) : null)} onScore={(v) => { if (!saved) onScores({ ...scores, [key(s)]: v }) }} />)}
      </ol>
      {saved
        ? <div className="go-on"><p role="status">저장했다.</p>{onRetry && <button type="button" className="btn" onClick={onRetry}>바로 한 번 더</button>}<NextPlan /></div>
        : <div className="dock"><button type="button" className="btn main" disabled={missing > 0} onClick={() => void save()}>{missing ? `${missing}문항 더 채점하기` : '채점 저장'}</button></div>}
    </div>
  )
}

type Turn = 'first' | 'second'
const NONE: Said = { words: [], text: '', ai: null }
function Answer({ step, take: recorded, startedAt, kept, closing, score, numbered, talking, busy, onTalk, onScore }: { step: Step; take: Take | undefined; startedAt: number; kept: Kept | undefined; closing: Closing; score: number | undefined; numbered: boolean; talking: boolean; busy: boolean; onTalk: (on: boolean) => void; onScore: (v: number) => void }) {
  const { unit, question } = step
  const key = `${unit.id}:${question}`
  const [erased, setErased] = useState(false)
  const [cleared, setCleared] = useState(false)
  const [dropped, setDropped] = useState(false)
  const take = erased ? undefined : recorded
  const [second, setSecond] = useState<Retake | null>(kept?.second ?? null)
  /** 첫 답과 다시 말한 답은 받아쓴 글, 고친 글, AI 답을 따로 둔다. 바꿀 때마다 기기에 적어 두어 앱이 닫혀도 이어진다. */
  const { note, latest: newest, change, edit, keep } = useNote(unit.id, question, kept?.note ?? { startedAt, first: NONE, second: NONE, secondId: null, fixes: [] }, closing)
  const [open, setOpen] = useState<Record<Turn, boolean>>({ first: Boolean(note.first.text || note.first.ai), second: Boolean(note.second.text || note.second.ai) })
  const firstFixer = useRef<HTMLElement>(null)
  const secondFixer = useRef<HTMLElement>(null)
  const pressed = useRef<HTMLButtonElement>(null)
  const focusFix = (turn: Turn) => { if (turn === 'first') firstFixer.current?.focus(); else secondFixer.current?.focus() }
  /** 이미 적어 둔 글은 지우지 않고, 바꿀지 묻는다. */
  const openFix = (turn: Turn, said: string, keep = false) => {
    flushSync(() => {
      setOpen((o) => ({ ...o, [turn]: true }))
      const { text } = newest()[turn]
      if (!text.trim()) edit(turn, { text: said })
      else if (!keep && text !== said) edit(turn, { ask: true })
    })
    focusFix(turn)
  }
  const before = useLiveQuery(async () => (await db.recordings.where('unitId').equals(unit.id).toArray()).filter((r) => r.question === question && r.at < startedAt).sort((a, b) => b.at - a.at)[0], [unit.id, question, startedAt])
  const text = questionText(unit, question)
  const read = unit.part === 'read'
  const marked = ({ words, text: mine, ask }: Said): DeviceScore | null => (words.length ? deviceScore(unit, question, words, mine.trim() && !ask ? mine : undefined) : null)
  const first = marked(note.first)
  const latest = marked(note.second)
  /** 다음번에 견줄 점수를 지금 글대로 적어 둔다. */
  const keepMark = (turn: Turn) => {
    const mark = marked(newest()[turn])
    if (!mark) return
    const { total, max } = mark
    void (turn === 'first' ? markTake(unit.id, question, startedAt, { total, max }) : markRecording(newest().secondId ?? undefined, { total, max })).then(keep).catch(() => undefined)
  }
  const heard = (turn: Turn) => (words: HeardWord[]) => {
    const mine = newest()[turn].text
    edit(turn, { words, ask: words.length > 0 && Boolean(mine.trim()) && mine !== heardText(words) })
    keepMark(turn)
  }
  const settle = (turn: Turn, patch: Partial<Said>) => { flushSync(() => edit(turn, { ...patch, ask: false })); keepMark(turn); focusFix(turn) }
  const again = (label: string, main: boolean) => <button type="button" className={main ? 'btn main' : 'btn'} disabled={busy} onClick={(e) => { pressed.current = e.currentTarget; setDropped(false); onTalk(true) }}>{label}</button>
  const stopAgain = () => { flushSync(() => onTalk(false)); pressed.current?.focus({ preventScroll: true }); pressed.current?.scrollIntoView({ block: 'nearest' }) }
  const card = (turn: Turn, mark: DeviceScore) => {
    const { ai, words } = note[turn]
    return (
      <ScoreCard title={turn === 'second' ? '다시 말한 점수' : ai?.scores ? '기기가 잰 점수' : '내 점수'} score={mark} waits={!read && !ai?.scores}
        before={turn === 'second' ? first && { total: first.total, max: first.max, when: '방금 전에는' } : before?.mark ? { ...before.mark, when: '지난번에는' } : null}>
        <div className="row">{!read && !ai && <button type="button" className="btn main" onClick={() => openFix(turn, heardText(words), true)}>AI 피드백 받고 100점 채우기</button>}{again(turn === 'first' ? '바로 다시 말하기' : '한 번 더 말하기', read)}</div>
      </ScoreCard>
    )
  }
  const fix = (turn: Turn) => read ? null : (
    <details open={open[turn]} onToggle={(e) => { const now = e.currentTarget.open; setOpen((o) => ({ ...o, [turn]: now })) }}>
      <summary ref={turn === 'first' ? firstFixer : secondFixer}>{turn === 'second' ? '다시 말한 내용을 고치고 피드백 받기' : '말한 내용을 적고 피드백 받기'}</summary>
      <div className="stack">{note[turn].ask && <div className="note stack tight" role="status"><p>먼저 적어 둔 글을 그대로 두었다. 점수는 들린 말로 매겼다.</p><div className="row"><button type="button" className="btn" onClick={() => settle(turn, { text: heardText(note[turn].words) })}>글로 옮긴 말로 바꾸기</button><button type="button" className="btn" onClick={() => settle(turn, {})}>내가 적은 글로 매기기</button></div></div>}<label className="field">내가 한 말<textarea lang="en" value={note[turn].text} onChange={(e) => edit(turn, { text: e.target.value, ask: false })} onBlur={() => keepMark(turn)} /></label><p className="muted small">실제로 한 말 그대로 적는다. 문법이 틀린 말도 고치지 않는다.</p>
        <FeedbackBox open kind={`토익 스피킹 ${SPEAKING[unit.part].label}`} task={unit.part === 'info' ? `${JSON.stringify(unit.table)}\n질문: ${text}` : unit.part === 'picture' ? `사진 묘사. 장면: ${unit.points.join(' / ')}` : text} answer={note[turn].text} criteria="질문에 맞는 내용, 문법, 어휘, 이어지는 흐름. 발음은 글로 판단하지 않는다." scope={key}
          speaking={{ seconds: step.seconds, device: turn === 'first' ? first : latest, result: note[turn].ai, onRead: (ai) => change((n) => ({ ...n, [turn]: { ...n[turn], ai }, fixes: ai.corrections })), after: <div className="row">{again('고친 말로 다시 말하기', true)}</div> }} /></div>
    </details>
  )
  return (
    <li className="stack panel">
      <h2>{numbered ? `${step.number}번 ` : ''}{SPEAKING[unit.part].label}</h2>
      {question === 0 && (unit.part === 'info' || unit.part === 'picture') ? <Prompt unit={unit} question={question} /> : <p className="en" lang="en"><strong>{text}</strong></p>}
      {take ? <Mine title={<h3>내 답변</h3>} name={`${step.number}번 내 답변`} onErase={async () => { await removeTake(unit.id, question, startedAt); edit('first', { words: [] }); setErased(true) }}><Playback blob={take.blob} peaks={take.peaks} seconds={take.seconds} label={`${step.number}번 내 답변`}>{(tape) => <Heard blob={take.blob} tape={tape} script={read ? unit.text : null} onFix={(said) => openFix('first', said)} onWords={heard('first')} known={note.first.words} />}</Playback></Mine> : <p ref={erased ? focusLost : null} tabIndex={-1} className="muted">{erased ? '녹음을 지웠다. 기억나는 대로 채점한다.' : '녹음이 없다.'}</p>}
      {take && first && card('first', first)}
      {fix('first')}
      {talking && <Again step={step} run={startedAt} fixes={note.fixes} onStop={stopAgain} onDone={(t) => { setSecond(t); setOpen((o) => ({ ...o, second: false })); change((n) => ({ ...n, second: NONE, secondId: t.id ?? null })); onTalk(false) }} />}
      {second && !talking && <Mine title={<h3 ref={second === kept?.second ? null : goHere} tabIndex={-1}>다시 말한 답</h3>} name="다시 말한 답" onErase={async () => { await removeRecording(second.id); setSecond(null); setDropped(true); change((n) => ({ ...n, second: NONE, secondId: null })) }}>
        {!second.saved && <p className="note">저장 공간이 모자라 이 녹음은 남지 않는다. 이 화면에서는 들을 수 있다.</p>}
        <Playback blob={second.blob} peaks={second.peaks} seconds={second.seconds} label="다시 말한 답">{(tape) => <Heard key={second.id} blob={second.blob} tape={tape} script={read ? unit.text : null} onFix={(said) => openFix('second', said)} onWords={heard('second')} known={note.second.words} />}</Playback>
        {latest && card('second', latest)}
        {latest && note.fixes.length > 0 && <Used fixes={note.fixes} text={note.second.text || heardText(note.second.words)} />}
        {fix('second')}
      </Mine>}
      {dropped && !second && !talking && <p ref={focusLost} tabIndex={-1} className="small muted">다시 말한 답을 지웠다.</p>}
      {cleared ? <p ref={focusLost} tabIndex={-1} className="small muted">지난번 녹음을 지웠다.</p> : before && <Mine title={<p className="small muted">지난번 녹음 ({new Date(before.at).toLocaleDateString('ko-KR')}){before.mark && `, 기기가 잰 점수 ${before.mark.total} / ${before.mark.max}`}</p>} name="지난번 녹음" onErase={async () => { await removeRecording(before.id); setCleared(true) }}><Playback blob={before.blob} peaks={before.peaks} seconds={before.seconds} label="지난번 녹음" /></Mine>}
      <Choice label="내 답변은" value={score} options={unit.part === 'opinion' ? RUBRIC_LONG : RUBRIC} onChange={onScore} />
      {score !== undefined && (
        <div className="stack">
          <h3>예시 답변</h3>
          <ReadAlong line={{ text: sampleText(unit, question) }} label="예시 듣기">{(lit, button) => <>
            <p className="en" lang="en"><Slashed text={sampleText(unit, question)} lit={lit} /></p>
            <VoiceBar>{button}</VoiceBar>
          </>}</ReadAlong>
          {unit.part === 'read' && <ul className="stack tight">{unit.focus.map((f) => <li key={f}>{f}</li>)}</ul>}
          {unit.part === 'picture' && <ol className="stack tight">{unit.points.map((f) => <li key={f}>{f}</li>)}</ol>}
          {unit.part === 'opinion' && <ol className="stack tight">{unit.outline.map((f) => <li key={f}>{f}</li>)}</ol>}
          {question === SPEAKING[unit.part].answers.length - 1 && <Phrases items={unit.expressions} source="speaking" scope={unit.id} />}
        </div>
      )}
    </li>
  )
}

/** 고쳐 준 말을 다시 말한 답에서 썼는지 보여 준다. */
function Used({ fixes, text }: { fixes: Feedback['corrections']; text: string }) {
  return (
    <section className="stack tight" aria-label="고친 말을 썼는지">
      <h3>고친 말을 썼는지</h3>
      <ul className="stack tight">{fixes.map((f, i) => <li key={i}><p className="en" lang="en"><strong>{f.better}</strong></p><p className="small muted">{used(f.original, f.better, text) ? '이번 답에서 들렸다.' : '들리지 않았다. 복습함에서 다시 묻는다.'}</p></li>)}</ul>
    </section>
  )
}
/** 채점 화면에서 같은 문항에 한 번 더 답한다. */
function Again({ step, run, fixes, onStop, onDone }: { step: Step; run: number; fixes: Feedback['corrections']; onStop: () => void; onDone: (take: Retake) => void }) {
  const { unit, question, seconds } = step
  const { remaining, running, blocked, empty, left, level, start, finish } = useRetake(unit.id, question, seconds, run, onDone)
  return (
    <section className="retake stack" aria-label="다시 말하기">
      <h3 ref={goHere} tabIndex={-1}>다시 말하기</h3>
      <Prompt unit={unit} question={question} />
      {fixes.length > 0 && <div><p className="small muted">이번에 써 볼 말</p><ul>{fixes.slice(0, 3).map((f, i) => <li key={i} className="en" lang="en">{f.better}</li>)}</ul></div>}
      {running && <div className="stage answer"><div><p className="rec">녹음 중</p></div><Clock ms={remaining} total={seconds} /><Live level={level} /></div>}
      {left > 0 && <p className="note">화면을 벗어난 동안 녹음이 끊겼을 수 있다.</p>}
      {blocked && !running && <p className="note bad" role="alert">마이크를 쓸 수 없다. 브라우저의 사이트 설정에서 마이크를 켠 뒤 다시 누른다.</p>}
      {empty && <p className="note bad" role="alert">녹음된 소리가 없다. 다시 누른다.</p>}
      <div className="row">{running ? <button key="stop" ref={takeOver} type="button" className="btn main" onClick={() => void finish()}>답변 끝내기</button> : <button key="start" type="button" className="btn main" onClick={() => void start()}>{seconds}초 말하기 시작</button>}<button type="button" className="btn quiet" onClick={onStop}>그만두기</button></div>
    </section>
  )
}
