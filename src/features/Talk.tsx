import { use, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { loadTalk } from '../data/content'
import { simpler } from '../data/cards'
import { addCards, attemptsOf, saveAttempts, saveRecording } from '../data/store'
import type { TalkScene } from '../domain/content'
import type { Attempt } from '../domain/progress'
import { focusHere, goHere, showHere } from '../ui/hooks/focus'
import { useOnce } from '../ui/hooks/once'
import { useRecorder, type Take } from '../ui/hooks/recorder'
import { Browse } from '../ui/Browse'
import { useLevelBars } from '../ui/hooks/timing'
import { Finish, PlanLeft } from '../ui/Finish'
import { Bar, Bars, Head, Loading, Marks } from '../ui/kit'
import { AgainDoor } from '../ui/PastList'
import { Choice, ReadAlong, Phrases, Playback } from '../ui/parts'
import { Slashed } from '../ui/Slashed'
import { VoiceBar } from '../ui/VoiceBar'
import { PastScene, PastTalk, stuckTurns } from './PastTalk'

const CATEGORY = { daily: '일상', travel: '여행', work: '회사' } as const

/** 내 차례를 모두 해 본 상황만 해 본 것으로 센다. */
function lastDone(scenes: readonly TalkScene[], attempts: readonly Attempt[]): Map<string, number> {
  const said = new Map<string, Map<number, number>>()
  for (const a of attempts) said.set(a.unitId, (said.get(a.unitId) ?? new Map<number, number>()).set(a.question, a.at))
  return new Map(scenes.flatMap((s) => { const own = said.get(s.id); return own && s.turns.every((t, i) => t.who !== 'me' || own.has(i)) ? [[s.id, Math.max(...own.values())] as const] : [] }))
}

export default function Talk({ path }: { path: string[] }) {
  const scenes = use(loadTalk())
  const attempts = useLiveQuery(() => attemptsOf('talk'), [])
  if (!attempts) return <Loading />
  const last = lastDone(scenes, attempts)
  if (path[0] === 'again') {
    const old = scenes.find((s) => s.id === path[1])
    if (old && path[2]) return path[2] === 'stuck' ? <Stuck key={path.join('/')} scene={old} attempts={attempts} /> : <Scene key={path.join('/')} first={old} back={`#/talk/again/${old.id}`} />
    return old ? <PastScene scene={old} attempts={attempts} /> : <PastTalk scenes={scenes} attempts={attempts} />
  }
  const next = path[0] === 'next' ? scenes.filter((s) => s.category === path[1]).sort((a, b) => (last.get(a.id) ?? 0) - (last.get(b.id) ?? 0))[0] : undefined
  const scene = next ?? scenes.find((s) => s.id === path[0])
  if (scene) return <Scene key={path.join('/')} first={scene} />
  return (
    <div className="stack wide">
      <Head title="회화">한국어 지시를 보고 먼저 말한다. 예시는 그 뒤에 나온다.</Head>
      <AgainDoor href="#/talk/again" title="했던 상황 다시 하기">지난 답을 보고 골라서 한 번 더</AgainDoor>
      <Browse categories={CATEGORY} items={scenes.map((s) => ({ id: s.id, category: s.category, title: s.title, detail: s.goal, done: last.has(s.id), href: `#/talk/${s.id}` }))} />
    </div>
  )
}

const SILENCE = Array.from({ length: 32 }, () => 0.05)
function Live({ level }: { level: () => number }) {
  const ref = useRef<HTMLDivElement>(null)
  useLevelBars(ref, level)
  return <div ref={ref} style={{ height: 64 }}><Bars values={SILENCE} className="live" /></div>
}

/** 다시 할 문장은 들어올 때 정한다. 이미 다 바로 나왔으면 지난 답을 보여 준다. */
function Stuck({ scene, attempts }: { scene: TalkScene; attempts: readonly Attempt[] }) {
  const [only] = useState(() => stuckTurns(scene, attempts))
  return only.length ? <Scene first={scene} back={`#/talk/again/${scene.id}`} only={only} /> : <PastScene scene={scene} attempts={attempts} />
}
/** 막힌 문장만 다시 할 때는 그 문장과 바로 앞의 상대 말만 거친다. 앞의 대화는 그대로 보여 준다. */
const orderOf = (scene: TalkScene, only: readonly number[] | undefined) => scene.turns.map((_, i) => i).filter((i) => !only || only.includes(i) || (only.includes(i + 1) && scene.turns[i]!.who === 'partner'))

function Scene({ first, back = '#/talk', only }: { first: TalkScene; back?: string; only?: readonly number[] }) {
  const [scene] = useState(first)
  const [order] = useState(() => orderOf(first, only))
  const [step, setStep] = useState(0)
  const at = order[step] ?? scene.turns.length
  const [shown, setShown] = useState(false)
  const [take, setTake] = useState<Take | null>(null)
  const [startedAt, setStartedAt] = useState(() => Date.now())
  const [scores, setScores] = useState<number[]>([])
  const mic = useRecorder()
  const once = useOnce()
  const [unsaved, setUnsaved] = useState(false)
  const turn = scene.turns[at]
  const speak = async () => {
    if (mic.recording) {
      const result = await mic.stop()
      mic.close()
      setTake(result)
      setShown(true)
      if (result) await saveRecording({ unitId: scene.id, question: at, ...result }).catch(() => setUnsaved(true))
    } else if (await mic.open()) mic.start()
  }
  const rate = (score: number) => once(at, async () => {
    if (turn?.who !== 'me') return
    await saveAttempts([{ track: 'talk', part: scene.category, unitId: scene.id, question: at, score, seconds: Math.min(180, Math.round((Date.now() - startedAt) / 1000)), tag: '', mode: 'drill' }])
    if (score < 1) await addCards([{ id: `talk:${scene.id}:${at}`, source: 'talk', front: `${scene.title}\n${turn.cue}`, back: turn.sample, note: simpler(turn.simpler) }], true)
    setScores([...scores, score])
    setTake(null)
    setShown(false)
    setStartedAt(Date.now())
    setStep(step + 1)
    if (step + 1 >= order.length) window.scrollTo(0, 0)
  })
  const stuck = scores.filter((s) => s < 1).length
  if (!turn)
    return (
      <Finish scores={scores} title={only ? '고른 문장을 마쳤다' : '대화를 마쳤다'} more={<a className="btn quiet" href={back === '#/talk' ? back : '#/talk/again'}>{back === '#/talk' ? '다른 상황 고르기' : '했던 상황'}</a>}>
        <p>{stuck ? `바로 나오지 않은 ${stuck}문장을 복습함에 담았다.` : only ? `다시 말한 ${scores.length}문장이 바로 나왔다.` : '모든 문장이 바로 나왔다.'} <span className="muted"><PlanLeft /></span></p>
        <section className="panel stack"><Phrases items={scene.expressions} source="talk" scope={scene.id} />
          <details><summary>나눈 대화 다시 보기</summary><ol className="stack">{scene.turns.map((t, i) => <li key={i} className={t.who === 'me' ? 'turn me' : 'turn'}><p className="en" lang="en">{t.who === 'me' ? t.sample : t.en}</p></li>)}</ol></details>
        </section>
      </Finish>
    )
  return (
    <div className="stack reader center">
      <Bar to={back} title={scene.title} />
      <Marks scores={scores} total={order.filter((i) => scene.turns[i]!.who === 'me').length} />
      <p>{scene.situation}</p>
      <p className="muted">익힐 것: {scene.goal}</p>
      <VoiceBar />
      <ol className="stack">
        {scene.turns.slice(0, at).map((t, i) => <li key={i} className={t.who === 'me' ? 'turn me' : 'turn'}><p className="en" lang="en">{t.who === 'me' ? t.sample : t.en}</p></li>)}
          <li key={at} ref={only && at > 0 ? goHere : step > 0 ? focusHere : undefined} tabIndex={-1} className={turn.who === 'me' ? 'turn now me stack' : 'turn now stack'}>
            {turn.who === 'partner' ? (
              <ReadAlong key={at} line={{ text: turn.en }}>{(lit, button) => <>
                <p className="en sheet" lang="en"><Slashed text={turn.en} lit={lit} /></p>
                {shown ? <p className="muted">{turn.ko}</p> : null}
                <div className="row">
                  {button}
                  {!shown && <button type="button" className="btn quiet" onClick={() => setShown(true)}>뜻 보기</button>}
                  <button type="button" className="btn main" onClick={() => { setShown(false); setStartedAt(Date.now()); setStep(step + 1) }}>내 차례</button>
                </div>
              </>}</ReadAlong>
            ) : (
              <>
                <p className="sheet"><strong>{turn.cue}</strong></p>
                {mic.recording && <div className="stack tight" style={{ color: 'var(--f-text)' }}><p className="rec" role="status">녹음 중</p><Live level={mic.level} /></div>}
                {mic.state === 'blocked' && <p className="note">마이크를 쓸 수 없다. 소리 내어 말한 뒤 예시를 본다.</p>}
                {unsaved && <p className="note" role="alert">저장 공간이 모자라 녹음을 기기에 남기지 못했다. 이 화면에서는 들을 수 있다.</p>}
                {take && <Playback blob={take.blob} peaks={take.peaks} seconds={take.seconds} label="내 답변" />}
                {shown ? (
                  <>
                    <ReadAlong key={at} line={{ text: turn.sample }} label="예시 듣고 따라 말하기">{(lit, button) => <>
                      <div><p className="en sheet" lang="en"><Slashed text={turn.sample} lit={lit} /></p><p className="en muted" lang="en">{turn.simpler}</p></div>
                      {button}
                    </>}</ReadAlong>
                    <div ref={showHere}><Choice label="방금 내 말은" value={undefined as number | undefined} options={[[0, '막혔다'], [0.5, '더듬었다'], [1, '바로 나왔다']]} onChange={(v) => void rate(v)} /></div>
                  </>
                ) : (
                  <div className="row">
                    <button type="button" className="btn main" onClick={() => void speak()}>{mic.recording ? '말하기 끝' : '녹음하며 말하기'}</button>
                    {!mic.recording && <button type="button" className="btn quiet" onClick={() => setShown(true)}>말했다, 예시 보기</button>}
                  </div>
                )}
              </>
            )}
          </li>
      </ol>
    </div>
  )
}
