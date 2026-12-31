import { useState } from 'react'
import { PauseIcon, PlayIcon, RepeatOnceIcon, SkipBackIcon, SkipForwardIcon, SlidersHorizontalIcon, XIcon } from '@phosphor-icons/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import { changeSetting } from '../data/store'
import { loadWords } from '../data/words'
import type { Track } from '../domain/progress'
import { sentenceOf, type Word } from '../domain/words'
import { useExamScreen } from '../ui/hooks/device'
import { useListen } from '../ui/hooks/listen'
import { Loading, WORD_AREAS } from '../ui/kit'
import { DeviceVoice, Segments } from '../ui/parts'
import { Slashed, SlashToggle, useSlashes } from '../ui/Slashed'
import { VoiceSettings } from '../ui/VoiceBar'

interface Choice { tracks: Track[]; kind: 'all' | Word['kind']; example: boolean; meaning: boolean }
const TRACKS = WORD_AREAS.map((a) => a.track)
const START: Choice = { tracks: TRACKS, kind: 'all', example: true, meaning: false }

/** 차량 모드는 화면을 가득 채워 큰 글자와 큰 단추만 남긴다. 모드를 바꿔도 듣던 것이 이어진다. */
function Deck({ pool, choice, car, onCar }: { pool: readonly Word[]; choice: Choice; car: boolean; onCar: (car: boolean) => void }) {
  const { word, state, spot, toggle, step, loop, looping, first } = useListen(pool, choice)
  const slashes = useSlashes()
  const playing = state === 'playing'
  useExamScreen(playing)
  if (!word) return <p className="note">고른 조건에 맞는 단어가 없다.</p>
  const cuts = slashes ? word.exampleCuts : undefined
  const at = word.example ? word.example.before.length : 0
  return (
    <div className={car ? 'car' : 'deck'}>
      {car ? <button type="button" className="btn quiet leave-car" onClick={() => onCar(false)}><XIcon size={26} weight="bold" aria-hidden="true" />차량 모드 끝내기</button> : <Segments label="듣는 방식" value="look" options={[['look', '보면서 듣기'], ['car', '차량 모드']]} onChange={(v) => onCar(v === 'car')} />}
      <section className={`panel stack listening${word.en.length > 22 ? ' long' : ''}${!car && choice.example && word.example && sentenceOf(word.example).length > 85 ? ' wordy' : ''}`} aria-label="지금 듣는 말" tabIndex={0}>
        <h2 className="en" lang="en">{word.en}</h2>
        {!car && word.ipa && <p className="ipa" lang="en-fonipa">[{word.ipa}]</p>}
        <p className="mean">{word.ko}</p>
        <DeviceVoice key={word.id} lines={choice.example && word.example ? [{ text: word.en }, { text: sentenceOf(word.example) }] : [{ text: word.en }]} />
        {!car && choice.example && word.example && <div className="stack tight"><p className="en say" lang="en"><Slashed text={word.example.before} cuts={cuts} lit={spot} /><mark><Slashed text={word.example.hit} cuts={cuts} from={at} lit={spot} /></mark><Slashed text={word.example.after} cuts={cuts} from={at + word.example.hit.length} lit={spot} /></p>{word.exampleKo && <p className="muted">{word.exampleKo}</p>}</div>}
      </section>
      <button type="button" className="btn again" aria-pressed={looping} onClick={loop}><RepeatOnceIcon size={22} weight="bold" aria-hidden="true" />이것만 반복</button>
      <div className="player-bar">
        <button type="button" aria-label="이전" disabled={first} onClick={() => step(-1)}><SkipBackIcon size={30} weight="fill" aria-hidden="true" /></button>
        <button type="button" className="go" aria-label={playing ? '멈추기' : '듣기 시작'} onClick={toggle}>{playing ? <PauseIcon size={42} weight="fill" aria-hidden="true" /> : <PlayIcon size={42} weight="fill" aria-hidden="true" />}</button>
        <button type="button" aria-label="다음" onClick={() => step(1)}><SkipForwardIcon size={30} weight="fill" aria-hidden="true" /></button>
      </div>
      {state === 'unavailable' && <p className="note">소리를 내지 못했다. 인터넷 연결을 확인하고 다시 시작한다.</p>}
    </div>
  )
}

export default function Listening() {
  const [open, setOpen] = useState(false)
  const slashes = useSlashes()
  const [car, setCar] = useState(false)
  const data = useLiveQuery(async () => {
    const saved = (await db.settings.get('listen'))?.value as Partial<Choice> | undefined
    const choice = { ...START, ...saved }
    const all = new Map((await Promise.all(choice.tracks.map(loadWords))).flat().map((w) => [w.id, w]))
    return { choice, pool: [...all.values()].filter((w) => choice.kind === 'all' || w.kind === choice.kind) }
  }, [])
  if (!data) return <Loading />
  const { choice, pool } = data
  const change = (next: (now: Choice) => Partial<Choice>) => void changeSetting<Choice>('listen', (saved) => { const now = { ...START, ...saved }; return { ...now, ...next(now) } })
  const set = (next: Partial<Choice>) => change(() => next)
  const flip = (t: Track) => change((now) => { const tracks = TRACKS.filter((x) => (x === t) !== now.tracks.includes(x)); return tracks.length > 0 ? { tracks } : {} })
  return (
    <div className="stack reader center listen-page">
      <div className="bar"><h1 className="title">랜덤 듣기</h1><button type="button" className="btn quiet" aria-label="듣기 설정" aria-expanded={open} onClick={() => setOpen(!open)}><SlidersHorizontalIcon size={22} weight="bold" aria-hidden="true" />설정</button></div>
      {open && (
        <section className="panel stack" aria-label="들을 내용">
          <div className="chips" role="group" aria-label="들을 영역">{WORD_AREAS.map((a) => <button type="button" key={a.track} aria-pressed={choice.tracks.includes(a.track)} onClick={() => flip(a.track)}>{a.short}</button>)}</div>
          <Segments label="단어와 숙어" value={choice.kind} options={[['all', '모두'], ['word', '단어'], ['idiom', '숙어']]} onChange={(kind) => set({ kind })} />
          <Segments label="예문" value={choice.example ? 1 : 0} options={[[1, '예문까지'], [0, '예문 없이']]} onChange={(v) => set({ example: v === 1 })} />
          <Segments label="한국어 뜻" value={choice.meaning ? 1 : 0} options={[[0, '영어만'], [1, '한국어 뜻도 읽기']]} onChange={(v) => set({ meaning: v === 1 })} />
          <VoiceSettings />
          <div><SlashToggle on={slashes} /></div>
          <p className="small muted">모두 {pool.length}개다. 한국어 뜻은 기기 음성으로 읽어서, 화면을 끄면 안 들릴 수 있다. 차의 재생, 이전, 다음 단추와 잠금 화면에서도 조작한다. 운전 중에는 화면을 보지 않는다.</p>
        </section>
      )}
      <Deck key={JSON.stringify(choice)} pool={pool} choice={choice} car={car} onCar={setCar} />
    </div>
  )
}
