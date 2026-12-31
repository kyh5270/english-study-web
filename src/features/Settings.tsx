import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { exportBackup, importBackup } from '../data/backup'
import { db, DEFAULT_GOAL } from '../data/db'
import { setSetting } from '../data/store'
import { dayKey } from '../domain/day'
import type { Goal } from '../domain/planner'
import { DeviceCheck } from '../ui/DeviceCheck'
import { cue } from '../ui/hooks/cue'
import { saveFile } from '../ui/hooks/device'
import { Back, Loading } from '../ui/kit'
import { Segments } from '../ui/parts'
import { SyncBox } from '../ui/SyncBox'
import { VoiceSettings } from '../ui/VoiceBar'

/** 자주 바꾸지 않는 것을 기록 화면에서 떼어 모아 둔다. */
export default function Settings() {
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<string | null>(null)
  const data = useLiveQuery(async () => {
    const [goal, theme, cues, lastBackup] = await Promise.all([db.settings.get('goal'), db.settings.get('theme'), db.settings.get('cues'), db.settings.get('lastBackup')])
    return { goal: (goal?.value as Goal | undefined) ?? DEFAULT_GOAL, theme: (theme?.value as string | undefined) ?? 'auto', cues: cues?.value !== false, lastBackup: lastBackup?.value as number | undefined }
  }, [])
  if (!data) return <Loading />
  const { goal, theme, cues, lastBackup } = data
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
  return (
    <div className="stack wide">
      <div className="stack tight"><Back to="#/records">기록</Back><h1>설정</h1></div>
      <div className="settings">
        <div className="stack">
          <section className="panel stack">
            <h2>영어 발음과 속도</h2><VoiceSettings />
          </section>
          <section className="panel stack">
            <h2>화면과 소리</h2>
            <Segments label="화면 밝기" value={theme} options={[['auto', '기기 설정'], ['light', '밝게'], ['dark', '어둡게']]} onChange={(v) => void setSetting('theme', v)} />
            <Segments label="맞고 틀릴 때 소리" value={cues ? 1 : 0} options={[[1, '정답 소리 켜기'], [0, '끄기']]} onChange={(v) => { void setSetting('cues', v === 1); if (v === 1) cue(true, true) }} />
          </section>
          <section className="panel stack">
            <h2>시험일</h2>
            <label className="field">토익 스피킹<input type="date" value={goal.speakingDate ?? ''} onChange={(e) => void setSetting('goal', { ...goal, speakingDate: e.target.value || null })} /></label>
            <label className="field">TEPS<input type="date" value={goal.tepsDate ?? ''} onChange={(e) => void setSetting('goal', { ...goal, tepsDate: e.target.value || null })} /></label>
          </section>
          <DeviceCheck />
          <p className="small muted">버전 {import.meta.env.VITE_APP_VERSION}</p>
        </div>
        <div className="stack">
          <SyncBox />
          <section className="panel stack">
            <h2>백업</h2>
            <p className="muted">사파리, 크롬, 브레이브와 홈 화면 앱은 기록을 서로 따로 보관한다. 저장소에 연결하지 않고 옮길 때는 백업을 저장한 뒤 옮길 곳에서 불러온다. {lastBackup ? `마지막 백업은 ${dayKey(new Date(lastBackup))}이다.` : '아직 백업하지 않았다.'} 녹음 파일은 백업에 들어가지 않는다.</p>
            <button type="button" className="btn main" onClick={() => void download()}>백업 저장</button>
            <label className="field">백업 불러오기<input type="file" accept="application/json" onChange={(e) => { const input = e.target; void input.files?.[0]?.text().then((t) => { setPending(t); input.value = '' }) }} /></label>
            {pending !== null && <div className="note stack tight" role="alert"><p>이 기기의 기록을 지우고 파일의 기록으로 바꾼다. 연결한 저장소가 있으면 저장소의 기록이 다시 합쳐진다.</p><div className="row"><button type="button" className="btn" onClick={() => void restore()}>바꾸기</button><button type="button" className="btn quiet" onClick={() => setPending(null)}>취소</button></div></div>}
            {message && <p role="status">{message}</p>}
          </section>
        </div>
      </div>
    </div>
  )
}
