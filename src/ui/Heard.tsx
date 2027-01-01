import { useState } from 'react'
import { StopIcon } from '@phosphor-icons/react'
import { EAR_MB } from '../data/hear'
import { heardFacts, heardText, mismatches, restBefore, wordAt, type HeardWord, type Mismatch } from '../domain/heard'
import { focusLost } from './hooks/focus'
import { useCompare, useHear } from './hooks/hear'
import { Meter } from './kit'
import type { Tape } from './parts'

interface Props { blob: Blob; tape: Tape; script: string | null; onFix: (said: string) => void; onWords: (words: HeardWord[]) => void; /** 지난번에 옮겨 둔 글 */ known?: readonly HeardWord[] }
const FAIL = {
  network: '받아쓰는 파일을 다 받지 못했다. 인터넷 연결을 확인하고 다시 누른다.',
  sound: '이 녹음을 읽지 못했다. 위에서 재생되는지 먼저 확인한다.',
  engine: '이 기기에서 글로 옮기지 못했다. 다른 앱을 닫고 다시 누르거나, 채점한 뒤 직접 적는다.',
}

/** 내 녹음을 기기 안에서 글로 옮겨 보여 준다. 지문 읽기에서는 지문과 견준다. */
export function Heard({ blob, onWords, known, ...rest }: Props) {
  const hearing = useHear(blob, onWords, known)
  const { at } = hearing.state
  return <><p className="sr" role="status">{at === 'load' ? '받아쓰는 파일을 내려받는 중' : at === 'hear' ? '글로 옮기는 중' : at === 'done' ? '글로 옮겼다' : ''}</p><Body {...rest} {...hearing} /></>
}
function Body({ tape, script, onFix, state, ready, start, cancel }: Omit<Props, 'blob' | 'onWords' | 'known'> & ReturnType<typeof useHear>) {
  if (state.at === 'done') return script === null ? <Said words={state.words} tape={tape} onFix={onFix} old={state.old} /> : <Compared script={script} words={state.words} tape={tape} old={state.old} />
  if (state.at === 'load')
    return (
      <div className="heard stack tight">
        <h3 ref={focusLost} tabIndex={-1}>받아쓰는 파일을 내려받는 중</h3>
        <Meter value={state.share} />
        <p className="num small">{EAR_MB}MB 중 {Math.round(state.share * EAR_MB)}MB</p>
        <p className="muted small">기다리는 동안 녹음을 먼저 들어 본다. 다 받으면 바로 글로 옮긴다.</p>
        <div className="row"><button type="button" className="btn" onClick={cancel}>그만 받기</button></div>
      </div>
    )
  return (
    <div className="heard stack tight">
      {state.at === 'fail' && <p className="note bad" role="alert">{FAIL[state.why]}</p>}
      <button type="button" ref={state.at === 'fail' || (state.at === 'idle' && state.back) ? focusLost : null} className="btn main" disabled={state.at === 'hear'} onClick={() => void start()}>{state.at === 'hear' ? '글로 옮기는 중' : '내 답변 글로 보기'}</button>
      {state.at === 'hear' && <button type="button" className="btn" onClick={cancel}>그만하기</button>}
      {!ready && <p className="muted small">목소리는 이 기기 안에서만 처리한다. 처음 한 번 {EAR_MB}MB를 내려받고, 그다음부터는 인터넷 없이도 된다.</p>}
    </div>
  )
}

const Silent = () => <p className="heard note">알아들은 말이 없다. 녹음에서 내 목소리가 들리는지 확인한다.</p>
/** 낱말을 누르면 그 자리부터 들린다. 글쇠로는 위의 재생 막대를 쓴다. */
function Words({ words, tape, marked }: { words: readonly HeardWord[]; tape: Tape; marked?: (i: number) => boolean }) {
  const now = tape.playing ? wordAt(words, tape.at) : -1
  return (
    <p className="en said" lang="en">
      {words.map((w, i) => {
        const rest = restBefore(words, i)
        return <span key={i}>{rest > 0 && <span className="rest" lang="ko">약 {Math.round(rest)}초 쉼</span>}{rest > 0 && ' '}<span className={i === now ? 'lit' : marked?.(i) ? 'off' : undefined} onClick={() => void tape.deck.from(Math.max(0, w.start - 0.1)).catch(() => undefined)}>{w.text}</span> </span>
      })}
    </p>
  )
}
function Said({ words, tape, onFix, old }: { words: readonly HeardWord[]; tape: Tape; old: true | undefined; onFix: (said: string) => void }) {
  if (words.length === 0) return <Silent />
  const { count, seconds, rests } = heardFacts(words)
  return (
    <section className="heard stack tight" aria-label="내가 한 말">
      <h3 ref={old ? null : focusLost} tabIndex={-1}>내가 한 말</h3>
      <Words words={words} tape={tape} />
      <p className="muted small">낱말을 누르면 그 자리부터 들린다.</p>
      <dl className="facts"><div><dt>말한 단어</dt><dd>{count}개</dd></div><div><dt>말한 시간</dt><dd>{seconds}초</dd></div><div><dt>2초 넘게 쉼</dt><dd>{rests}번</dd></div></dl>
      <div className="row"><button type="button" className="btn" onClick={() => onFix(heardText(words))}>잘못 적힌 곳 고치기</button></div>
      <p className="muted small">기계가 적은 글이라 틀릴 수 있다. 발음 점수가 아니다.</p>
    </section>
  )
}

const MARGIN = 0.25
const short = (text: string) => {
  const ws = text.replace(/[,.;:?!]+$/, '').split(/\s+/)
  return ws.length > 5 ? `${ws.slice(0, 2).join(' ')} … ${ws.slice(-2).join(' ')}` : ws.join(' ')
}
function Compared({ script, words, tape, old }: { script: string; old: true | undefined; words: readonly HeardWord[]; tape: Tape }) {
  const [found] = useState(() => mismatches(script, words))
  const { now, play, stop } = useCompare()
  if (words.length === 0) return <Silent />
  const spots = found.flatMap((m) => (m.spot ? [m.spot] : []))
  const edges = [0, ...spots.flatMap((s) => [s.start, s.end]), script.length]
  const name = (m: Mismatch) => (m.spot ? short(script.slice(m.spot.start, m.spot.end)) : `덧붙인 말: ${short(heardText(words.slice(m.from, m.to)))}`)
  const hear = (m: Mismatch, i: number) => void play(i, (signal) => tape.deck.range(m.start - MARGIN, m.end + MARGIN, signal), { text: script }, m.spot)
  return (
    <section className="heard stack" aria-label="지문과 견주기">
      <div className="sides">
        <div className="stack tight"><h3>지문</h3><p className="en said" lang="en">{edges.slice(0, -1).map((e, i) => <span key={e + i / 1000} className={i % 2 ? 'off' : undefined}>{script.slice(e, edges[i + 1])}</span>)}</p></div>
        <div className="stack tight"><h3>이렇게 들렸다</h3><Words words={words} tape={tape} marked={(i) => found.some((m) => i >= m.from && i < m.to)} /></div>
      </div>
      <h3 ref={old ? null : focusLost} tabIndex={-1}>{found.length ? `다르게 들린 ${found.length}곳` : '지문과 똑같이 들렸다'}</h3>
      {found.length > 0 && <div className="row">{found.map((m, i) => <button type="button" key={i} className="btn" onClick={() => (now === i ? stop() : hear(m, i))}>{now === i && <StopIcon size={20} weight="fill" aria-hidden="true" />}{name(m)}{m.from === m.to && <small>안 들림</small>}</button>)}</div>}
      <p className="muted small">{found.length > 0 && '누르면 내 목소리와 예시 목소리를 이어서 들려준다. '}기계가 잘못 들었을 수도 있으니 직접 듣고 판단한다. 발음 점수가 아니다.</p>
    </section>
  )
}
