import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { exportBackup, importBackup } from '../data/backup'
import { db, DEFAULT_GOAL } from '../data/db'
import { removeOldRecordings, setSetting } from '../data/store'
import { dayKey } from '../domain/day'
import { partStats, rawRate, type Attempt } from '../domain/progress'
import type { Goal } from '../domain/planner'
import { DeviceCheck } from '../ui/DeviceCheck'
import { SyncBox } from '../ui/SyncBox'
import { saveFile } from '../ui/hooks/device'
import { Loading, Meter } from '../ui/kit'
import { VoiceSettings } from '../ui/VoiceBar'
import { Playback, Segments } from '../ui/parts'
import { VoiceStrip } from '../ui/VoiceStrip'

const percent = (n: number | null) => (n === null ? '' : `${Math.round(n * 100)}%`)

function mockRows(attempts: readonly Attempt[]) {
  const groups = new Map<string, Attempt[]>()
  for (const a of attempts) if (a.mode === 'mock') {
    const key = `${a.track}|${a.mock}|${a.at}`
    groups.set(key, [...(groups.get(key) ?? []), a])
  }
  return [...groups.entries()].map(([key, list]) => ({ key, at: list[0]!.at, day: list[0]!.day, name: `${list[0]!.track === 'teps' ? 'TEPS' : '토익 스피킹'} 모의 ${list[0]!.mock}`, count: list.length, rate: rawRate(list) })).sort((a, b) => b.at - a.at)
}

export default function Records() {
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<string | null>(null)
  const data = useLiveQuery(async () => {
    const [attempts, voices, recordings, goal, theme, lastBackup] = await Promise.all([
      db.attempts.toArray(), db.voices.toArray(), db.recordings.orderBy('at').reverse().toArray(), db.settings.get('goal'), db.settings.get('theme'), db.settings.get('lastBackup'),
    ])
    return { attempts, voices, recordings, goal: (goal?.value as Goal | undefined) ?? DEFAULT_GOAL, theme: (theme?.value as string | undefined) ?? 'auto', lastBackup: lastBackup?.value as number | undefined }
  }, [])
  if (!data) return <Loading />
  const { attempts, voices, recordings, goal, theme, lastBackup } = data
  const stats = partStats(attempts)
  const mocks = mockRows(attempts)
  const size = recordings.reduce((s, r) => s + r.blob.size, 0) / 1_048_576
  const download = async () => {
    if (!(await saveFile(`english-study-${dayKey(new Date())}.json`, await exportBackup()))) return
    await setSetting('lastBackup', Date.now())
    setMessage('백업 파일을 내보냈다. 파일 앱이나 내려받기 폴더에 있는지 확인한다.')
  }
  const restore = async () => {
    if (pending === null) return
    const result = await importBackup(pending)
    setPending(null)
    setMessage(result.ok ? `학습 기록 ${result.attempts}개와 카드 ${result.cards}장을 되살렸다.` : '이 앱의 백업 파일이 아니거나 파일이 손상됐다. 지금 기록은 그대로다.')
  }
  const rate = (s: (typeof stats)[number]) => rawRate(attempts.filter((a) => a.track === s.track && a.part === s.part).slice(-40))
  return (
    <div className="stack wide">
      <div className="stack tight reader"><h1>기록</h1><p className="muted">TEPS는 정답률, 말하기는 자기 채점 평균이다. 공식 점수로 환산하지 않는다.</p></div>
      <div className="panel"><VoiceStrip voices={voices} today={dayKey(new Date())} /></div>
      <div className="cols">
        <div className="stack">
          {(['speaking', 'teps'] as const).map((track) => (
            <section key={track} data-track={track} className="panel stack">
              <h2>{track === 'teps' ? 'TEPS' : '토익 스피킹'} 파트별 최근 40문항</h2>
              <ul className="list">{stats.filter((s) => s.track === track).map((s) => { const r = rate(s); return <li key={s.part}><div className="line"><span>{s.label}{s.slow > 0.5 && <span className="small muted"> 느림</span>}</span><span><span className="small muted">{s.count ? `${s.count}문항` : '기록 없음'}</span> <strong className="num">{percent(r)}</strong></span><Meter value={r ?? 0} /></div></li> })}</ul>
            </section>
          ))}
          <section className="panel stack">
            <h2>모의시험</h2>
            {mocks.length ? <ul className="list">{mocks.map((m) => <li key={m.key}><div className="line"><span>{m.name}<br /><span className="small muted">{m.day}, {m.count}문항</span></span><strong className="num">{percent(m.rate)}</strong></div></li>)}</ul> : <p className="muted">4주마다 같은 모의를 다시 보면 변화를 볼 수 있다.</p>}
          </section>
        </div>
        <aside className="stack">
          <section className="panel stack">
            <h2>시험일</h2>
            <label className="field">토익 스피킹<input type="date" value={goal.speakingDate ?? ''} onChange={(e) => void setSetting('goal', { ...goal, speakingDate: e.target.value || null })} /></label>
            <label className="field">TEPS<input type="date" value={goal.tepsDate ?? ''} onChange={(e) => void setSetting('goal', { ...goal, tepsDate: e.target.value || null })} /></label>
          </section>
          <SyncBox />
          <DeviceCheck />
          <section className="panel stack">
            <h2>백업</h2>
            <p className="muted">사파리, 크롬, 브레이브와 홈 화면 앱은 기록을 서로 따로 보관한다. 저장소에 연결하지 않고 옮길 때는 백업을 저장한 뒤 옮길 곳에서 불러온다. {lastBackup ? `마지막 백업은 ${dayKey(new Date(lastBackup))}이다.` : '아직 백업하지 않았다.'} 녹음 파일은 백업에 들어가지 않는다.</p>
            <button type="button" className="btn main" onClick={() => void download()}>백업 저장</button>
            <label className="field">백업 불러오기<input type="file" accept="application/json" onChange={(e) => { const input = e.target; void input.files?.[0]?.text().then((t) => { setPending(t); input.value = '' }) }} /></label>
            {pending !== null && <div className="note stack tight" role="alert"><p>이 기기의 기록을 지우고 파일의 기록으로 바꾼다. 연결한 저장소가 있으면 저장소의 기록이 다시 합쳐진다.</p><div className="row"><button type="button" className="btn" onClick={() => void restore()}>바꾸기</button><button type="button" className="btn quiet" onClick={() => setPending(null)}>취소</button></div></div>}
            {message && <p role="status">{message}</p>}
          </section>
          <section className="panel stack">
            <h2>영어 발음과 속도</h2><VoiceSettings />
            <h2>화면 밝기</h2><Segments label="화면 밝기" value={theme} options={[['auto', '기기 설정'], ['light', '밝게'], ['dark', '어둡게']]} onChange={(v) => void setSetting('theme', v)} />
          </section>
          <section className="panel stack">
            <h2>녹음</h2>
            <p className="muted">{recordings.length}개, {size.toFixed(1)}MB</p>
            {recordings.slice(0, 5).map((r) => <div key={r.id}><p className="small muted">{new Date(r.at).toLocaleDateString('ko-KR')} {r.unitId}</p><Playback blob={r.blob} peaks={r.peaks} seconds={r.seconds} label={`${r.unitId} 녹음`} /></div>)}
            {recordings.length > 0 && <button type="button" className="btn" onClick={() => void removeOldRecordings(30).then((n) => setMessage(`30일 지난 녹음 ${n}개를 지웠다.`))}>30일 지난 녹음 지우기</button>}
          </section>
        </aside>
      </div>
    </div>
  )
}
