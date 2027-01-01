import { focusHere } from './hooks/focus'
import { useState, type ReactNode } from 'react'
import { BookmarkSimpleIcon, CheckCircleIcon, PauseIcon, PlayIcon, RepeatIcon, SpeakerHighIcon, StopIcon, TrashIcon } from '@phosphor-icons/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import { addCards } from '../data/store'
import type { Spot } from '../domain/readalong'
import type { CardSource } from '../domain/srs'
import { Deck, usePlayhead } from './hooks/hear'
import { useObjectUrl } from './hooks/timing'
import { useDeviceVoice, useSay, type Line } from './hooks/speech'
import { Bars, VOICE } from './kit'

export function Listen({ lines, label = '듣기' }: { lines: readonly Line[]; label?: string }) {
  return <ListenButton say={useSay()} lines={lines} label={label} />
}
/** 읽는 낱말에 형광 표시를 할 글과 듣기 버튼을 원하는 자리에 놓는다. */
export function ReadAlong({ line, label = '듣기', children }: { line: Line; label?: string; children: (lit: Spot | null, button: ReactNode) => ReactNode }) {
  const say = useSay(true)
  return children(say.spot, <ListenButton say={say} lines={[line]} label={label} />)
}
/** 녹음이 아직 없는 말에만 붙는 표시. */
export function DeviceVoice({ lines }: { lines: readonly Line[] }) {
  return useDeviceVoice(lines) ? <span className="device-voice">기기 음성</span> : null
}
/** 한 번 듣기와, 멈출 때까지 같은 말을 되풀이하는 단추 */
export function ListenButton({ say: { state, looping, play, loop, stop }, lines, label }: { say: ReturnType<typeof useSay>; lines: readonly Line[]; label: string }) {
  const on = state === 'playing'
  return (
    <span className="listen-pair">
      <button type="button" className="btn quiet" onClick={() => (on ? stop() : void play(lines))}>
        {on ? <StopIcon size={20} weight="fill" aria-hidden="true" /> : <SpeakerHighIcon size={20} weight="fill" aria-hidden="true" />}{on ? '멈추기' : state === 'cut' ? '끊겼다. 다시 듣기' : state === 'unavailable' ? '소리가 안 난다. 다시 듣기' : label}<DeviceVoice lines={lines} />
      </button>
      <button type="button" className="btn quiet icon" aria-label={`${label.replace(/\s*(다시 )?(듣기|들어).*$/, '')} 계속 반복`.trim()} title="계속 반복" aria-pressed={on && looping} onClick={() => (on && looping ? stop() : void loop(lines))}><RepeatIcon size={20} weight="bold" aria-hidden="true" /></button>
    </span>
  )
}

const clockText = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
/** 내 목소리 파형을 눌러 원하는 곳부터 듣는다. 길이는 녹음 때 잰 값을 쓴다(파일에는 길이가 없을 수 있다). */
export interface Tape { at: number; playing: boolean; deck: Deck }
export function Playback({ blob, label, peaks, seconds, children }: { blob: Blob; label: string; peaks?: readonly number[] | undefined; seconds: number; children?: (tape: Tape) => ReactNode }) {
  const url = useObjectUrl(blob)
  const [deck] = useState(() => new Deck())
  const [playing, setPlaying] = useState(false)
  const [at, setAt] = useState(0)
  usePlayhead(deck, playing && children !== undefined, setAt)
  if (!url) return null
  const bars = peaks?.length ? peaks : VOICE
  return (<>
    <div className="player">
      <audio ref={(el) => deck.attach(el)} src={url} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setAt(0)} onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} />
      <button type="button" aria-label={`${label} ${playing ? '멈추기' : '재생'}`} onClick={() => void deck.toggle().catch(() => setPlaying(false))}>{playing ? <PauseIcon size={22} weight="fill" /> : <PlayIcon size={22} weight="fill" />}</button>
      <span className="track"><Bars values={bars} on={Math.round((at / seconds) * bars.length)} /><input type="range" min={0} max={seconds} step={0.1} value={Math.min(at, seconds)} aria-label={`${label} 재생 위치`} onChange={(e) => { const t = Number(e.target.value); deck.seek(t); setAt(t) }} /></span>
      <span className="num small">{clockText(playing || at > 0 ? at : seconds)}</span>
    </div>
    {children?.({ at, playing, deck })}
  </>)
}

/** 내 녹음 하나의 제목 줄과 지우기. 지우면 되돌릴 수 없어 한 번 더 묻는다. */
export function Mine({ title, name, onErase, children }: { title: ReactNode; name: string; onErase: () => Promise<unknown>; children: ReactNode }) {
  const [asking, setAsking] = useState(false)
  return (
    <div className="stack tight">
      <div className="row between">{title}{!asking && <button type="button" className="btn quiet" aria-label={`${name} 지우기`} onClick={() => setAsking(true)}><TrashIcon size={18} weight="bold" aria-hidden="true" />지우기</button>}</div>
      {asking && <div className="note stack tight" role="alert"><p>이 녹음을 지운다. 백업에도 없어 되돌릴 수 없다. 이미 저장한 점수와 학습 기록은 남는다.</p><div className="row"><button type="button" className="btn" onClick={() => { setAsking(false); void onErase() }}>지우기</button><button type="button" ref={focusHere} className="btn quiet" onClick={() => setAsking(false)}>취소</button></div></div>}
      {children}
    </div>
  )
}

export function Clock({ ms, total, small = false }: { ms: number; total: number; small?: boolean }) {
  const seconds = Math.ceil(ms / 1000)
  const text = total > 90 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : String(seconds)
  const width = 60 + Math.round((total ? Math.min(1, ms / 1000 / total) : 0) * 90)
  return <span className={small ? 'clock small' : 'clock'} style={{ fontStretch: `${width}%` }} role="timer" aria-label={`남은 시간 ${text}`}>{text}</span>
}

export interface Phrase { en: string; ko: string }
export function Phrases({ items, source, scope }: { items: readonly Phrase[]; source: CardSource; scope: string }) {
  const ids = items.map((e) => `${source}:${scope}:${e.en}`)
  const saved = useLiveQuery(async () => (await db.cards.bulkGet(ids)).filter(Boolean).length, [ids.join('|')]) ?? 0
  if (!items.length) return null
  const all = saved === items.length
  return (
    <section className="stack tight">
      <div className="row between">
        <h3>가져갈 표현</h3>
        <button type="button" className="btn quiet" disabled={all} onClick={() => void addCards(items.map((e, i) => ({ id: ids[i]!, source, front: e.ko, back: e.en, note: '' })))}>
          <BookmarkSimpleIcon size={18} weight={all ? 'fill' : 'bold'} aria-hidden="true" />{all ? '복습함에 있음' : '복습함에 담기'}
        </button>
      </div>
      <dl className="stack tight">
        {items.map((e) => <div key={e.en}><dt className="en" lang="en"><strong>{e.en}</strong></dt><dd className="muted">{e.ko}</dd></div>)}
      </dl>
    </section>
  )
}

/** 답을 확인한 뒤 아래에서 올라오는 판. 맞았는지, 왜 그런지, 다음을 한곳에 둔다. */
export function Verdict({ ok, title, onNext, children }: { ok: boolean; title: string; onNext: () => void; children?: ReactNode }) {
  return (
    <div className={ok ? 'verdict ok' : 'verdict'}>
      <div className="stack tight" role="status"><h2 ref={focusHere} tabIndex={-1}>{ok && <CheckCircleIcon size={28} weight="fill" aria-hidden="true" />}{title}</h2>{children}</div>
      <button type="button" className="btn" onClick={onNext}>다음</button>
    </div>
  )
}

interface ChoiceProps<T> { label: string; value: T | undefined; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }
export function Choice<T extends string | number>({ label, value, options, onChange }: ChoiceProps<T>) {
  return (
    <fieldset>
      <legend className="small muted">{label}</legend>
      <div className="row" style={{ gap: '0.5rem' }}>
        {options.map(([v, text]) => <button type="button" key={String(v)} className="btn" aria-pressed={value === v} onClick={() => onChange(v)}>{text}</button>)}
      </div>
    </fieldset>
  )
}
export function Segments<T extends string | number>({ label, value, options, onChange, locked }: ChoiceProps<T> & { locked?: boolean }) {
  return <div className="seg" role="group" aria-label={label}>{options.map(([v, text]) => <button type="button" key={String(v)} disabled={locked} aria-pressed={value === v} onClick={() => onChange(v)}>{text}</button>)}</div>
}
