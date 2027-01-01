import { useState, type CSSProperties } from 'react'
import { SlidersHorizontalIcon } from '@phosphor-icons/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import { removeOldRecordings, removeRecording } from '../data/store'
import { dayKey, yearDays } from '../domain/day'
import { SPEAKING } from '../domain/exam-spec'
import { minutesByDay, partStats, rawRate, weakFirst, type Attempt } from '../domain/progress'
import { isKnown, isWordCard } from '../domain/words'
import { Loading, Meter } from '../ui/kit'
import { focusLost } from '../ui/hooks/focus'
import { Mine, Playback, Segments } from '../ui/parts'
import { VoiceStrip } from '../ui/VoiceStrip'
import { FirstMock } from './Today'

const percent = (n: number | null) => (n === null ? '' : `${Math.round(n * 100)}%`)
const FEW = 4
const dateText = (at: number) => new Date(at).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })
/** 문항 번호 대신 무엇을 말한 녹음인지 보여 준다. */
const recordingName = (unitId: string) => Object.entries(SPEAKING).find(([part]) => unitId.startsWith(`${part}-`))?.[1].label ?? '회화'

function group<T>(list: readonly T[], by: (item: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>()
  for (const item of list) out.set(by(item), [...(out.get(by(item)) ?? []), item])
  return out
}
interface MockRun { key: string; at: number; name: string; count: number; right: number; rate: number }
/** 같은 모의시험은 처음과 최근 두 번만 견준다. */
function mockPairs(attempts: readonly Attempt[]): { name: string; first: MockRun; last: MockRun }[] {
  const runs = group(attempts.filter((a) => a.mode === 'mock'), (a) => `${a.track}|${a.mock}|${a.at}`)
  const list = [...runs].map(([key, own]): MockRun => ({ key, at: own[0]!.at, name: `${own[0]!.track === 'teps' ? 'TEPS' : '토익 스피킹'} 모의 ${own[0]!.mock}`, count: own.length, right: own.filter((a) => a.score === 1).length, rate: rawRate(own) ?? 0 })).sort((a, b) => a.at - b.at)
  return [...group(list, (r) => r.name)].map(([name, own]) => ({ name, first: own[0]!, last: own.at(-1)! })).sort((a, b) => b.last.at - a.last.at)
}
function MockLine({ run, first, name }: { run: MockRun; first: boolean; name: string }) {
  return <li className={first ? 'row between muted' : 'row between'}><span>{name}{first && ' 처음'}<br /><span className="muted small">{dateText(run.at)}, {run.count}문항</span></span><strong className="big-num">{name.startsWith('TEPS') ? run.right : percent(run.rate)}</strong></li>
}

function Year({ attempts, known, today }: { attempts: readonly Attempt[]; known: number; today: string }) {
  const year = today.slice(0, 4)
  const minutes = new Map([...minutesByDay(attempts)].filter(([day]) => day.startsWith(year)))
  const days = yearDays(Number(year))
  const weeks = Array.from({ length: Math.ceil(days.length / 7) }, (_, w) => days.slice(w * 7, w * 7 + 7).reduce((n, d) => n + (minutes.get(d) ?? 0), 0))
  const most = Math.max(1, ...weeks)
  const total = [...minutes.values()].reduce((a, b) => a + b, 0)
  const now = Math.floor(days.indexOf(today) / 7)
  return (
    <section className="panel stack" aria-label={`${year}년 공부`}>
      <dl className="totals">
        <div><dd className="big-num">{total < 60 ? Math.round(total) : Math.round(total / 60)}</dd><dt>{total < 60 ? '분' : '시간'}</dt></div>
        <div><dd className="big-num">{minutes.size}</dd><dt>일 공부</dt></div>
        <div><dd className="big-num">{known}</dd><dt>개 외움</dt></div>
      </dl>
      <div className="wave year" role="img" aria-label={`${year}년 주별 공부 시간`}>{weeks.map((n, i) => <i key={i} className={n > 0 ? 'on' : i === now ? 'at' : ''} style={{ '--v': n > 0 ? 0.12 + 0.88 * (n / most) : 0.06 } as CSSProperties} />)}</div>
      <div className="months" aria-hidden="true">{Array.from({ length: 12 }, (_, m) => <span key={m}>{(m % 3 === 0 || m === 11) && `${m + 1}월`}</span>)}</div>
    </section>
  )
}

function Weak({ attempts }: { attempts: readonly Attempt[] }) {
  const [track, setTrack] = useState<'teps' | 'speaking'>('teps')
  const [all, setAll] = useState(false)
  const parts = weakFirst(partStats(attempts).filter((s) => s.track === track))
  const shown = all ? parts : parts.slice(0, FEW)
  const rate = (part: string) => rawRate(attempts.filter((a) => a.track === track && a.part === part).sort((a, b) => a.at - b.at).slice(-40))
  return (
    <section className="panel stack" data-track={track} aria-labelledby="weak">
      <div className="row between"><h2 id="weak">약한 파트부터</h2><Segments label="시험" value={track} options={[['teps', '텝스'], ['speaking', '토스']]} onChange={(t) => { setTrack(t); setAll(false) }} /></div>
      <ul className="weak">
        {shown.map((s, i) => { const r = rate(s.part); return (
          <li key={s.part}>
            <span><strong>{s.label}</strong><span className="muted small">{s.count ? `최근 ${s.count}문항` : '아직 안 풀었다'}{s.slow > 0.5 && ', 권하는 속도보다 느림'}</span></span>
            <strong className="num">{percent(r)}</strong>
            <a className={i === 0 ? 'btn main' : 'btn'} href={`#/${track}/drill/${s.part}`} aria-label={`${s.label} 연습`}>연습</a>
            <Meter value={r ?? 0} />
          </li>
        ) })}
      </ul>
      {!all && parts.length > FEW && <button type="button" className="btn quiet" onClick={() => setAll(true)}>나머지 {parts.length - FEW}개 파트 보기</button>}
      <p className="muted small">{track === 'teps' ? '정답률이다.' : '스스로 채점한 평균이다.'} 공식 점수로 환산하지 않는다.</p>
    </section>
  )
}

const OLD = 30
export default function Records() {
  const [asking, setAsking] = useState(false)
  const [openedAt] = useState(() => Date.now())
  const [message, setMessage] = useState('')
  const [few, setFew] = useState(3)
  const data = useLiveQuery(async () => {
    const [attempts, voices, recordings, words] = await Promise.all([db.attempts.toArray(), db.voices.toArray(), db.recordings.orderBy('at').reverse().toArray(), db.cards.filter(isWordCard).toArray()])
    return { attempts, voices, recordings, known: words.filter(isKnown).length }
  }, [])
  if (!data) return <Loading />
  const { attempts, voices, recordings, known } = data
  const today = dayKey(new Date())
  const mocks = mockPairs(attempts)
  const old = recordings.filter((r) => r.at < openedAt - OLD * 86_400_000).length
  const size = recordings.reduce((s, r) => s + r.blob.size, 0) / 1_048_576
  return (
    <div className="stack">
      <div className="row between"><h1>기록</h1><a className="btn" href="#/settings"><SlidersHorizontalIcon size={20} weight="bold" aria-hidden="true" />설정</a></div>
      {mocks.length === 0 && <FirstMock />}
      <Year attempts={attempts} known={known} today={today} />
      <div className="cols">
        <Weak attempts={attempts} />
        <div className="stack">
          {mocks.length > 0 && (
            <section className="panel stack">
              <h2>모의시험</h2>
              <ul className="stack">{mocks.flatMap((m) => [<MockLine key={m.last.key} run={m.last} name={m.name} first={false} />, ...(m.first.key === m.last.key ? [] : [<MockLine key={m.first.key} run={m.first} name={m.name} first />])])}</ul>
              <p className="muted small">TEPS는 맞힌 문항 수, 말하기는 스스로 채점한 평균이다. 공식 점수가 아니다.</p>
            </section>
          )}
          <section className="panel stack">
            <h2>내 녹음</h2>
            <VoiceStrip voices={voices} today={today} />
            {recordings.slice(0, few).map((r) => <Mine key={r.id} name={`${recordingName(r.unitId)} 녹음`} title={<p><strong>{recordingName(r.unitId)}</strong> <span className="small muted">{dateText(r.at)}</span></p>} onErase={async () => { await removeRecording(r.id); setMessage('녹음을 지웠다.') }}><Playback blob={r.blob} peaks={r.peaks} seconds={r.seconds} label={`${recordingName(r.unitId)} 녹음`} /></Mine>)}
            {recordings.length > few && <button type="button" className="btn quiet" onClick={() => setFew(few + 10)}>{recordings.length - few}개 더 보기</button>}
            <p className="muted small">녹음은 이 기기에만 저장된다.{recordings.length > 0 && ` 지금 ${recordings.length}개, ${size.toFixed(1)}MB다.`}</p>
            {old > 0 && !asking && <button type="button" className="btn" onClick={() => setAsking(true)}>30일 지난 녹음 {old}개 지우기</button>}
            {asking && <div className="note stack tight" role="alert"><p>녹음 {old}개를 지운다. 백업에도 없어 되돌릴 수 없다.</p><div className="row"><button type="button" className="btn" onClick={() => { setAsking(false); void removeOldRecordings(OLD).then((n) => setMessage(`녹음 ${n}개를 지웠다.`)) }}>지우기</button><button type="button" className="btn quiet" onClick={() => setAsking(false)}>취소</button></div></div>}
            {message && <p key={recordings.length} ref={focusLost} tabIndex={-1} role="status">{message}</p>}
          </section>
        </div>
      </div>
    </div>
  )
}
