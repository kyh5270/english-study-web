import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Problem } from '../data/db'
import { RECORDS } from '../data/github'
import { connect, disconnect, sync } from '../data/sync'

const NEW_KEY = 'https://github.com/settings/personal-access-tokens/new?name=English+Study&expires_in=366&contents=write'
export const PROBLEM: Record<Problem, string> = {
  offline: '인터넷에 연결되지 않아 아직 맞추지 못했다. 다시 연결되면 저절로 맞춘다.',
  key: '연결 키가 맞지 않거나 기한이 끝났다. 새 키를 만들어 다시 연결한다.',
  repo: `이 키로 ${RECORDS} 저장소를 열 수 없다. 저장소 이름과 키를 만들 때 고른 저장소를 확인한다.`,
  public: `${RECORDS} 저장소가 공개로 되어 있어 기록을 보내지 않았다. GitHub에서 비공개로 바꾼다.`,
  readonly: '키에 저장 권한이 없다. 키의 Contents 권한을 Read and write로 바꾼다.',
  newer: '저장소의 기록을 읽을 수 없어 그대로 두었다. 이 기기의 앱을 새 버전으로 연 뒤 다시 맞춘다.',
  server: 'GitHub가 잠시 응답하지 않는다. 다음에 열 때 다시 맞춘다.',
}

/** 기기마다 연결 키를 한 번 넣으면 비공개 저장소를 거쳐 기록이 합쳐진다. */
export function SyncBox() {
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)
  const state = useLiveQuery(async () => ({ link: await db.link.get('main') }), [])
  if (!state) return null
  const { link } = state
  const wait = async (work: () => Promise<Problem | null>) => {
    setBusy(true)
    setProblem(null)
    try {
      setProblem(await work())
    } finally {
      setBusy(false)
    }
  }
  const start = () => wait(async () => {
    const found = await connect(key)
    if (!found) setKey('')
    return found
  })
  const shown = problem ?? link?.problem ?? null
  const form = (
    <form className="stack tight" onSubmit={(e) => { e.preventDefault(); void start() }}>
      <label className="field">연결 키<input type="password" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="github_pat_" value={key} onChange={(e) => setKey(e.target.value)} /></label>
      <button type="submit" className="btn main" disabled={busy || !key.trim()}>{busy ? '연결하는 중' : '이 기기 연결'}</button>
    </form>
  )
  return (
    <section className="panel stack" aria-label="기기 간 이어 하기">
      <h2>기기 간 이어 하기</h2>
      {link ? (
        <>
          <p className="muted">{link.owner} 계정의 비공개 저장소에 연결했다. {link.syncedAt ? `${new Date(link.syncedAt).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}에 맞췄다.` : ''} 녹음한 목소리는 이 기기에만 남는다.</p>
          {link.problem === 'key' && form}
          <div className="row"><button type="button" className="btn" disabled={busy} onClick={() => void wait(async () => { await sync(); return null })}>{busy ? '맞추는 중' : '지금 맞추기'}</button><button type="button" className="btn quiet" onClick={() => void disconnect()}>연결 끊기</button></div>
        </>
      ) : (
        <>
          <p className="muted">기기마다 한 번 연결하면 기록이 저절로 합쳐진다. 기록은 내 GitHub 계정의 비공개 저장소 {RECORDS}에만 저장한다.</p>
          <p><a href={NEW_KEY} target="_blank" rel="noreferrer">연결 키 만들기</a> <span className="muted">Repository access에서 Only select repositories를 누르고 {RECORDS}를 고른다. 키는 만들 때 한 번만 보이므로 다른 기기에도 이어서 넣는다.</span></p>
          {form}
        </>
      )}
      {shown && <p className="note" role="alert">{PROBLEM[shown]}</p>}
    </section>
  )
}
