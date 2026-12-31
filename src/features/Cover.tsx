import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Rating } from 'ts-fsrs'
import { db } from '../data/db'
import { gradeWord, setSetting } from '../data/store'
import { loadWords } from '../data/words'
import { answerRight, byNeed, inFilter, ROUND, shuffled, unseen, wrongWords, type CoverWord, type Filter } from '../domain/cover'
import { WORD_TOPIC, type WordTopic } from '../domain/content'
import { dayKey } from '../domain/day'
import type { Track } from '../domain/progress'
import { withMine } from '../domain/words'
import { cue } from '../ui/hooks/cue'
import { focusField, focusHere, showHere } from '../ui/hooks/focus'
import { useKeys, useOnMount } from '../ui/hooks/timing'
import { Bar, Loading, Marks, WORD_AREAS } from '../ui/kit'
import { Segments } from '../ui/parts'

interface Choice { from: Track | 'all'; order: 'need' | 'random'; side: 'ko' | 'en'; way: 'mind' | 'write' }
interface Seen { day: string; ids: string[] }
const START: Choice = { from: 'all', order: 'need', side: 'ko', way: 'mind' }
const TRACKS = WORD_AREAS.map((a) => a.track)
export const FILTERS: readonly (readonly [Filter, string])[] = [['all', '전체'], ['word', '단어'], ['idiom', '숙어'], ['weak', '모르는 것'], ['star', '별표'], ['mine', '내 단어']]
/** 단어장에서 고른 목록. 가리고 맞히기 안에서 과목을 바꾸면 풀린다. */
export interface Picked { filter: Filter; topic: WordTopic | null }

const seenToday = async (): Promise<string[]> => {
  const saved = (await db.settings.get('coverSeen'))?.value as Seen | undefined
  return saved?.day === dayKey(new Date()) ? saved.ids : []
}
async function deal(from: Choice['from'], order: Choice['order'], picked: Picked): Promise<CoverWord[]> {
  const tracks = from === 'all' ? TRACKS : [from]
  const [lists, mine, cardRows, starRows, seen] = await Promise.all([Promise.all(tracks.map(loadWords)), db.myWords.toArray(), db.cards.where('id').startsWith('word:').toArray(), db.stars.toArray(), seenToday()])
  const cards = new Map(cardRows.map((c) => [c.id, c]))
  const stars = new Set(starRows.map((s) => s.id))
  const all = new Map(lists.flatMap((words, i) => withMine(words, mine.filter((m) => m.track === tracks[i])).map((word) => [word.id, { word, track: tracks[i]! }] as const)))
  const list = [...all.values()].filter(({ word }) => inFilter(word, picked.filter, cards.get(word.id), stars.has(word.id)) && (!picked.topic || word.entry?.topic === picked.topic))
  const rest = unseen(list, new Set(seen))
  return (order === 'random' ? shuffled(rest) : byNeed(rest, cards, stars, Date.now())).slice(0, ROUND)
}

interface RoundProps { round: readonly CoverWord[]; side: Choice['side']; more: () => void }
const Head2 = () => <div className="cover-head small muted" aria-hidden="true"><span>영어</span><span>뜻</span></div>
const En = ({ w }: { w: CoverWord }) => <span className="en" lang="en">{w.word.en}</span>

/** 속으로 떠올리고 연다. 맞았는지 묻지 않으므로 복습 날짜도 바꾸지 않는다. */
function Mind({ round, side, more, onOpen }: RoundProps & { onOpen: (ids: string[]) => void }) {
  const [opened, setOpened] = useState<ReadonlySet<number>>(new Set())
  const now = round.findIndex((_, i) => !opened.has(i))
  const all = now < 0
  const open = (list: number[]) => { setOpened(new Set([...opened, ...list])); onOpen(list.map((i) => round[i]!.word.id)) }
  const next = () => { if (all) more(); else open([now]) }
  useKeys((key) => { if (key !== 'Enter' && key !== ' ') return false; next(); return true })
  return (
    <>
      <Head2 />
      <ul className="cover">
        {round.map((w, i) => {
          const shut = !opened.has(i) && <button type="button" className="lid" aria-label={side === 'ko' ? `${w.word.en}의 뜻 열기` : `${w.word.ko}의 영어 열기`} onClick={() => open([i])} />
          return <li key={w.word.id} ref={i === now ? showHere : undefined} className={i === now ? 'now' : undefined}>{side === 'en' && shut ? shut : <En w={w} />}{side === 'ko' && shut ? shut : <span>{w.word.ko}</span>}</li>
        })}
      </ul>
      <p className="sr" role="status">{all ? '모두 열었다' : `${round.length}개 중 ${opened.size}개 열었다`}</p>
      <div className="dock cover-dock">
        <button type="button" className="btn big" onClick={() => { if (all) setOpened(new Set()); else open(round.map((_, i) => i)) }}>{all ? '모두 가리기' : '모두 열기'}</button>
        <button type="button" className="btn main big" onClick={next}>{all ? '다른 단어 보기' : '열기'}</button>
      </div>
    </>
  )
}

/** 쓴 답은 앱이 확인한다. 처음 맞힌 결과만 복습 날짜에 남긴다(onDone). */
function Write({ round, side, more, onDone }: RoundProps & { onDone: (w: CoverWord, right: boolean, seconds: number) => void }) {
  const [list, setList] = useState(round)
  const [scores, setScores] = useState<number[]>([])
  const [typed, setTyped] = useState('')
  const [wrong, setWrong] = useState(false)
  const started = useRef(0)
  useOnMount(() => { started.current = Date.now() })
  const at = scores.length
  const now = list[at]
  const settle = (right: boolean) => {
    if (!now) return
    onDone(now, right, Math.min(90, (Date.now() - started.current) / 1000))
    started.current = Date.now()
    setScores([...scores, Number(right)])
    setTyped('')
    setWrong(false)
  }
  const check = () => {
    if (!now) return
    const right = typed.trim() !== '' && answerRight(now.word, side, typed)
    cue(right)
    if (right) settle(true)
    else setWrong(true)
  }
  useKeys((key) => { if (!wrong || key !== 'Enter') return false; settle(false); return true })
  if (!now) {
    const missed = list.filter((_, i) => !scores[i])
    const right = list.length - missed.length
    return (
      <div className="finish">
        <Marks scores={scores} total={scores.length} big />
        <div className="stack tight">
          <p className="score num"><span aria-hidden="true">{right}<small>/{list.length}</small></span><span className="sr">{list.length}개 중 {right}개 맞았다</span></p>
          <h2 ref={focusHere} tabIndex={-1}>{missed.length ? '한 바퀴를 돌았다' : '모두 맞혔다'}</h2>
        </div>
        {missed.length > 0 && <><ul className="panel cover still" aria-label="틀린 단어">{missed.map((w) => <li key={w.word.id}><En w={w} /><span>{w.word.ko}</span></li>)}</ul><p className="muted">틀린 {missed.length}개는 단어 복습에 다시 나온다.</p></>}
        <div className="go-on">
          {missed.length > 0 && <button type="button" className="btn main big" onClick={() => { setList(missed); setScores([]) }}>틀린 {missed.length}개만 다시</button>}
          <button type="button" className={missed.length ? 'btn big' : 'btn main big'} onClick={more}>다른 단어 하기</button>
        </div>
      </div>
    )
  }
  return (
    <>
      <Marks scores={scores} total={list.length} />
      <Head2 />
      <ul className="cover">
        {list.map((w, i) => {
          if (i !== at) return <li key={w.word.id} className={i < at ? (scores[i] ? 'hit' : 'miss') : undefined}>{i > at && side === 'en' ? <i className="lid" /> : <En w={w} />}{i > at && side === 'ko' ? <i className="lid" /> : <span>{w.word.ko}</span>}</li>
          if (wrong) return <li key={w.word.id} ref={showHere} className="now"><En w={w} /><span>{w.word.ko}</span></li>
          return (
            <li key={w.word.id} ref={showHere} className="now write">
              {side === 'en' ? <span>{w.word.ko}</span> : <En w={w} />}
              <form onSubmit={(e) => { e.preventDefault(); check() }}>
                <input key={side} ref={focusField} aria-label={side === 'en' ? '영어로 쓰기' : '뜻 쓰기'} placeholder={side === 'en' ? '영어로 쓰기' : '뜻 쓰기'} lang={side === 'en' ? 'en' : 'ko'} enterKeyHint="done" autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} />
                <button type="submit" className="btn main">{typed.trim() ? '확인' : '모르겠다'}</button>
              </form>
            </li>
          )
        })}
      </ul>
      {wrong && (
        <>
          <section className="panel stack tight" role="status">
            <p className="small muted">{typed.trim() ? '내가 쓴 것' : '답을 보고 넘어간다'}</p>
            {typed.trim() && <p className="mine" lang={side === 'en' ? 'en' : 'ko'}>{side === 'en' ? wrongWords(now.word.en, typed).map((t, i) => <span key={i}>{i > 0 && ' '}{t.wrong ? <u>{t.text}</u> : t.text}</span>) : typed}</p>}
          </section>
          <div className="dock cover-dock">
            {typed.trim() && <button type="button" className="btn big" onClick={() => settle(true)}>맞은 걸로</button>}
            <button type="button" ref={focusField} className="btn main big" onClick={() => settle(false)}>다음</button>
          </div>
        </>
      )}
    </>
  )
}

function Table({ choice, picked, set }: { choice: Choice; picked: Picked; set: (next: Partial<Choice>, keepList?: boolean) => void }) {
  const [round, setRound] = useState<CoverWord[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [turn, setTurn] = useState(0)
  /** 이미 답을 본 단어. 바로 다시 맞힌 것을 외운 것으로 세지 않는다. */
  const known = useRef(new Set<string>())
  const load = (signal?: AbortSignal) => deal(choice.from, choice.order, picked).then((r) => { if (!signal?.aborted) { setRound(r); setTurn((n) => n + 1) } }, () => { if (!signal?.aborted) setFailed(true) })
  useOnMount((signal) => void load(signal))
  const more = async () => {
    const ids = (round ?? []).map((w) => w.word.id)
    const seen = await seenToday()
    const again = ids.some((id) => seen.includes(id))
    await setSetting('coverSeen', { day: dayKey(new Date()), ids: again ? ids : [...seen, ...ids] } satisfies Seen)
    await load()
    window.scrollTo(0, 0)
  }
  const done = ({ word, track }: CoverWord, right: boolean, seconds: number) => {
    if (known.current.has(word.id)) return
    known.current.add(word.id)
    void gradeWord(track, word, right ? Rating.Good : Rating.Again, seconds)
  }
  const list = [FILTERS.find(([f]) => f === picked.filter && f !== 'all')?.[1], picked.topic && WORD_TOPIC[picked.topic]].filter(Boolean).join(', ')
  return (
    <>
      <div className="cover-set">
        <select aria-label="과목" value={choice.from} onChange={(e) => set({ from: e.target.value as Choice['from'] })}>
          <option value="all">네 과목 모두</option>
          {WORD_AREAS.map((a) => <option key={a.track} value={a.track}>{a.label}{list && a.track === choice.from ? `: ${list}` : ''}</option>)}
        </select>
        <Segments label="순서" value={choice.order} options={[['need', '외울 것부터'], ['random', '랜덤']]} onChange={(order) => set({ order }, true)} />
        <Segments label="가릴 쪽" value={choice.side} options={[['ko', '뜻 가리기'], ['en', '영어 가리기']]} onChange={(side) => set({ side }, true)} />
        <Segments label="맞히는 방법" value={choice.way} options={[['mind', '속으로'], ['write', '직접 쓰기']]} onChange={(way) => set({ way }, true)} />
      </div>
      {failed && <p className="note" role="alert">단어를 불러오지 못했다. 인터넷 연결을 확인하고 다시 들어온다.</p>}
      {!round ? !failed && <Loading /> : round.length === 0 ? <p className="note">이 목록에는 단어가 없다. 다른 과목을 고른다.</p>
        : choice.way === 'mind'
          ? <Mind key={`${turn}${choice.side}`} round={round} side={choice.side} more={() => void more()} onOpen={(ids) => ids.forEach((id) => known.current.add(id))} />
          : <Write key={`${turn}${choice.side}`} round={round} side={choice.side} more={() => void more()} onDone={done} />}
    </>
  )
}

export function Cover({ track, picked }: { track: Track | undefined; picked: Picked }) {
  const saved = useLiveQuery(async () => ({ cover: (await db.settings.get('cover'))?.value as Partial<Choice> | undefined, last: (await db.settings.get('wordTrack'))?.value as Track | undefined }), [])
  const [mine, setMine] = useState<{ choice: Choice; picked: Picked } | null>(null)
  if (!saved) return <Loading />
  const now = mine ?? { choice: { ...START, from: saved.last ?? 'talk', ...saved.cover, ...(track ? { from: track } : {}) }, picked }
  const set = (next: Partial<Choice>, keepList = false) => {
    const choice = { ...now.choice, ...next }
    setMine({ choice, picked: keepList ? now.picked : { filter: 'all', topic: null } })
    void setSetting('cover', choice)
  }
  return (
    <div className="stack cover-page" data-track={now.choice.from === 'all' ? 'teps' : now.choice.from}>
      <Bar to={now.choice.from === 'all' ? '#/words' : `#/words/${now.choice.from}`} title="가리고 맞히기" />
      <Table key={`${now.choice.from}${now.choice.order}${now.picked.filter}`} choice={now.choice} picked={now.picked} set={set} />
    </div>
  )
}
