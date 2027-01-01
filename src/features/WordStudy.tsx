import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Rating, type Grade } from 'ts-fsrs'
import { db } from '../data/db'
import { gradeWord } from '../data/store'
import { loadWords } from '../data/words'
import { dayKey } from '../domain/day'
import type { Track } from '../domain/progress'
import { advance, buildSession, choices, spellHint, spelledRight, stepFor, withMine, type Quiz, type Step, type Word } from '../domain/words'
import { canSpeak } from '../ui/hooks/speech'
import { cue } from '../ui/hooks/cue'
import { useCountdown, useKeys, useOnMount } from '../ui/hooks/timing'
import { Finish, PlanLeft } from '../ui/Finish'
import { Bar, Loading, Marks } from '../ui/kit'
import { Clock, Listen, Verdict } from '../ui/parts'
import { WordBody } from './Words'

const LIMIT = 25
const GRADES: readonly (readonly [Grade, string])[] = [[Rating.Again, '모름'], [Rating.Hard, '어려움'], [Rating.Good, '맞음'], [Rating.Easy, '쉬움']]
const ASK: Record<Step, string> = { learn: '새 단어', meaning: '뜻 고르기', listen: '듣고 뜻 고르기', context: '문맥에서 고르기', spell: '철자 쓰기', say: '영어로 말하기' }

interface Ready { queue: Quiz[]; pools: ReadonlyMap<Track, readonly Word[]>; trackOf: ReadonlyMap<string, Track> }
/** 했던 단어를 골라 다시 할 때 */
export interface AgainWords { pick: () => Promise<{ id: string; track: Track }[]>; back: string }
async function prepareAgain(pick: AgainWords['pick']): Promise<Ready> {
  const picked = await pick()
  const tracks = [...new Set(picked.map((p) => p.track))]
  const [lists, mine, cards, hasVoice] = await Promise.all([Promise.all(tracks.map(loadWords)), db.myWords.toArray(), db.cards.bulkGet(picked.map((p) => p.id)), canSpeak()])
  const pools = new Map(tracks.map((t, i) => [t, withMine(lists[i]!, mine.filter((m) => m.track === t))]))
  return { pools, trackOf: new Map(picked.map((p) => [p.id, p.track])), queue: picked.flatMap((p, i) => { const word = pools.get(p.track)?.find((w) => w.id === p.id); return word ? [{ word, step: stepFor(p.track, Math.max(1, cards[i]?.state.reps ?? 1), hasVoice) }] : [] }) }
}
async function prepare(track: Track, extra: number, most: number): Promise<Ready> {
  const [words, mine, cards, stars, today, daily, hasVoice] = await Promise.all([
    loadWords(track), db.myWords.where('track').equals(track).toArray(), db.cards.where('id').startsWith('word:').toArray(), db.stars.toArray(),
    db.attempts.where('day').equals(dayKey(new Date())).toArray(), db.settings.get('newWords'), canSpeak(),
  ])
  const all = withMine(words, mine)
  const left = Math.max(0, ((daily?.value as number | undefined) ?? 12) - today.filter((a) => a.tag === '새 단어').length)
  return { pools: new Map([[track, all]]), trackOf: new Map(), queue: buildSession(track, all, new Map(cards.map((c) => [c.id, c])), { now: Date.now(), fresh: extra || left, starred: new Set(stars.map((s) => s.id)), hasVoice }).slice(0, most) }
}

function Question({ quiz, pool, onDone }: { quiz: Quiz; pool: readonly Word[]; onDone: (grade: Grade) => void }) {
  const { word, step } = quiz
  const [picked, setPicked] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const [result, setResult] = useState<boolean | null>(null)
  const [deadline] = useState(() => (step === 'context' ? Date.now() + LIMIT * 1000 : null))
  const starred = useLiveQuery(async () => (await db.stars.get(word.id)) !== undefined, [word.id]) ?? false
  const ms = useCountdown(result === null ? deadline : null, LIMIT * 1000, () => setResult(false))
  const pick = step === 'meaning' || step === 'listen' || step === 'context'
  const [options] = useState(() => (pick ? choices(word, pool, String(Date.now())) : []))
  const judge = (right: boolean) => { cue(right); setResult(right) }
  const choose = (w: Word) => { if (result === null) { setPicked(w.id); judge(w.id === word.id) } }
  const settle = () => onDone(result ? Rating.Good : Rating.Again)
  useKeys((key) => {
    if (result !== null && step !== 'say' && (key === 'Enter' || key === ' ')) { settle(); return true }
    if (result === null && step === 'say' && (key === 'Enter' || key === ' ')) { setResult(true); return true }
    const g = step === 'say' && result !== null ? GRADES[Number(key) - 1] : undefined
    if (g) { onDone(g[0]); return true }
    const w = pick && result === null ? options[Number(key) - 1] : undefined
    if (w) { choose(w); return true }
    return false
  })
  return (
    <>
      {result === null && (
        <section className="panel stack">
          {step === 'meaning' && <><p className={word.en.length > 18 ? 'term long en' : 'term en'} lang="en">{word.en}</p><div><Listen lines={[{ text: word.en }]} label="발음 듣기" /></div></>}
          {step === 'listen' && <><p>소리를 듣고 뜻을 고른다.</p><div><Listen lines={[{ text: word.en }]} label="단어 듣기" /></div></>}
          {step === 'context' && <><div className="row between"><p className="mean">{word.ko}</p><Clock ms={ms} total={LIMIT} small /></div>{word.example && <p className="en" lang="en">{word.example.before}<span aria-label="빈칸">______</span>{word.example.after}</p>}</>}
          {step === 'spell' && <><p className="mean">{word.ko}</p><p className="en num hint" aria-label="첫 글자 도움">{spellHint(word.en)}</p>
            <form className="stack" onSubmit={(e) => { e.preventDefault(); judge(spelledRight(word, typed)) }}>
              <label className="field">영어로 쓰기<input lang="en" autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} /></label>
              <div className="row"><button type="submit" className="btn main" disabled={!typed.trim()}>확인</button><button type="button" className="btn quiet" onClick={() => setResult(false)}>모르겠다</button></div>
            </form></>}
          {step === 'say' && <><p className="mean">{word.ko}</p><p className="muted">영어로 소리 내어 말한 뒤 답을 본다.</p><button type="button" className="btn main big" onClick={() => setResult(true)}>말해 본 뒤 답 보기</button></>}
        </section>
      )}
      {pick && <div className="options" role="group" aria-label="보기">{options.map((w, i) => <button type="button" key={w.id} className={`option${result !== null && w.id === word.id ? ' right' : ''}${result === false && w.id === picked ? ' wrong' : ''}`} disabled={result !== null} onClick={() => choose(w)}><b>{i + 1}</b><span lang={step === 'context' ? 'en' : undefined} className={step === 'context' ? 'en' : undefined}>{step === 'context' ? w.en : w.ko}</span></button>)}</div>}
      {result !== null && (
        <>
          <section className="panel stack"><WordBody word={word} starred={starred} /></section>
          {step === 'say'
            ? <div className="dock"><div className="grades wide">{GRADES.map(([g, label]) => <button type="button" className="btn" key={label} onClick={() => onDone(g)}>{label}</button>)}</div></div>
            : <Verdict ok={result} title={result ? '맞았다' : step === 'context' && !picked ? '시간이 끝났다' : '조금 뒤에 다시 나온다'} onNext={settle}>{step === 'spell' && !result && typed.trim() ? <p>쓴 답: <span className="en" lang="en">{typed}</span></p> : null}</Verdict>}
        </>
      )}
    </>
  )
}

export function WordStudy({ track, extra, most = Infinity, again }: { track: Track; extra: number; most?: number; again?: AgainWords }) {
  const back = again?.back ?? `#/words/${track}`
  const [ready, setReady] = useState<Ready | null>(null)
  const [turn, setTurn] = useState(0)
  const [scores, setScores] = useState<number[]>([])
  const [learnt, setLearnt] = useState(0)
  const [failed, setFailed] = useState(false)
  const started = useRef(0)
  useOnMount((signal) => {
    (again ? prepareAgain(again.pick) : prepare(track, extra, most)).then((r) => { if (!signal.aborted) { started.current = Date.now(); setReady(r) } }, () => { if (!signal.aborted) setFailed(true) })
  })
  const quiz = ready?.queue[0]
  const starred = useLiveQuery(async () => (quiz ? (await db.stars.get(quiz.word.id)) !== undefined : false), [quiz?.word.id]) ?? false
  const move = (again: boolean) => {
    started.current = Date.now()
    setReady((r) => r && { ...r, queue: advance(r.queue, again) })
    setTurn((n) => n + 1)
    window.scrollTo(0, 0)
  }
  const done = (grade: Grade) => {
    if (!quiz) return
    const seconds = Math.min(90, (Date.now() - started.current) / 1000)
    void gradeWord(ready?.trackOf.get(quiz.word.id) ?? track, quiz.word, grade, seconds)
    setScores([...scores, Number(grade !== Rating.Again)])
    move(grade === Rating.Again)
  }
  const learned = () => { setLearnt(learnt + 1); move(true) }
  useKeys((key) => { if (quiz?.step !== 'learn' || (key !== 'Enter' && key !== ' ')) return false; learned(); return true })
  if (failed) return <div className="stack"><Bar to={back} title="단어를 불러오지 못했다" /><p role="alert">인터넷 연결을 확인한다. 학습 기록은 그대로 있다.</p><button type="button" className="btn main" onClick={() => window.location.reload()}>다시 불러오기</button></div>
  if (!ready) return <div className="stack"><Bar to={back} title="단어" heading="p" /><Loading /></div>
  if (!quiz)
    return (
      <Finish scores={scores} title={scores.length ? '단어를 마쳤다' : '지금 할 단어가 없다'} more={<a className="btn quiet" href={back}>{again ? '했던 단어로' : '단어장으로'}</a>}>
        {scores.length > 0 && <p>{learnt > 0 && `새 단어 ${learnt}개를 배웠고, `}{scores.length}번 묻는 동안 {scores.filter(Boolean).length}번 맞혔다.</p>}
        {again && scores.length > 0 && <p>틀렸던 단어는 이어서 두 번 맞혀야 맞음으로 바뀐다.</p>}
        <p className="muted"><PlanLeft /></p>
      </Finish>
    )
  return (
    <div className="stack">
      <Bar to={back} title={ASK[quiz.step]}><p className="muted"><span className="num">{ready.queue.length}</span>개 남음</p></Bar>
      <Marks scores={scores} total={scores.length + ready.queue.length} />
      {quiz.step === 'learn'
        ? <><section className="panel stack"><WordBody word={quiz.word} starred={starred} /></section><div className="dock"><button type="button" className="btn main big" onClick={learned}>외웠다. 조금 뒤에 물어보기</button></div></>
        : <Question key={turn} quiz={quiz} pool={ready.pools.get(ready.trackOf.get(quiz.word.id) ?? track) ?? []} onDone={done} />}
    </div>
  )
}
