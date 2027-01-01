import { useState, type ReactNode } from 'react'
import { saveFixes } from '../data/store'
import { feedbackPrompt, parseFeedback, type Feedback } from '../domain/feedback'
import type { DeviceScore } from '../domain/score'
import { focusLost, goHere } from './hooks/focus'
import { FullScore } from './Score'

interface Props { kind: string; task: string; answer: string; criteria: string; scope: string; open?: boolean; /** 말하기에서만 쓴다. 답하는 시간과 기기가 잰 점수를 넘기면 100점으로 더해 보여 준다. */ speaking?: { seconds: number; device: DeviceScore | null; result: Feedback | null; onRead: (result: Feedback) => void; after: ReactNode } }

export function FeedbackBox({ kind, task, answer, criteria, scope, open = false, speaking }: Props) {
  const prompt = feedbackPrompt({ kind, task, answer, criteria, ...(speaking && { seconds: speaking.seconds }) })
  const [raw, setRaw] = useState('')
  const [copied, setCopied] = useState<'no' | 'yes' | 'manual'>('no')
  const [error, setError] = useState('')
  const [result, setResult] = useState<Feedback | null>(speaking?.result ?? null)
  const [fresh, setFresh] = useState(false)
  /** 새 답을 읽기 전까지는 앞의 답을 지우지 않는다. */
  const [redo, setRedo] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt)
      setCopied('yes')
    } catch {
      setCopied('manual')
    }
  }
  const read = async () => {
    const parsed = parseFeedback(raw)
    if (!parsed.ok) { setError(parsed.message); return }
    setError('')
    await saveFixes(scope, parsed.value.corrections)
    setResult(parsed.value)
    setFresh(true)
    setRedo(false)
    setRaw('')
    speaking?.onRead(parsed.value)
  }
  if (result && !redo)
    return (
      <section className={speaking ? 'stack' : 'stack panel'} aria-label="AI 피드백">
        {speaking && result.scores ? <FullScore fresh={fresh} device={speaking.device} scores={result.scores} /> : speaking ? <h3 ref={fresh ? goHere : null} tabIndex={-1}>AI 피드백</h3> : <h2>AI 피드백</h2>}
        {speaking && !result.scores && <p className="note">AI 답에서 점수를 읽지 못했다. 고칠 말만 보여 준다.</p>}
        <p>{result.summary}</p>
        {speaking && result.corrections.length > 0 && <h3>먼저 고칠 것</h3>}
        <ul className="stack">
          {result.corrections.map((c, i) => <li key={i}><p className="en" lang="en"><del>{c.original}</del> <ins>{c.better}</ins></p><p className="muted small">{c.why}</p></li>)}
        </ul>
        <h3>{speaking ? '내 말을 살린 답' : '수정본'}</h3>
        <p className="en pre" lang="en">{result.upgraded}</p>
        <p><strong>다음 연습:</strong> {result.next}</p>
        {result.corrections.length > 0 && <p className="small muted">고친 표현은 복습함에 있다.</p>}
        {speaking?.after}
        <div className="row"><button type="button" className="btn quiet" onClick={() => { setFresh(true); setRedo(true) }}>AI 답 다시 붙이기</button></div>
      </section>
    )
  return (
    <details open={open}>
      <summary>ChatGPT나 Claude에게 피드백 받기</summary>
      <div className="stack">
        <p ref={focusLost} tabIndex={-1} className="muted">요청문을 복사해 쓰던 AI에 붙여 넣고, 돌아온 답을 아래에 붙인다. 앱이 직접 보내는 내용은 없다.</p>
        <button type="button" className="btn" style={{ justifySelf: 'start' }} disabled={!answer.trim()} onClick={() => void copy()}>{copied === 'yes' ? '복사됨' : '요청문 복사'}</button>
        {copied === 'manual' && <label className="field">직접 복사하기<textarea className="short" readOnly value={prompt} /></label>}
        <label className="field">AI 답변 붙여 넣기<textarea className="short" value={raw} onChange={(e) => setRaw(e.target.value)} /></label>
        {error && <p className="note bad" role="alert">{error}</p>}
        <button type="button" className="btn main" style={{ justifySelf: 'start' }} disabled={!raw.trim()} onClick={() => void read()}>답변 읽기</button>
        {redo && <button type="button" className="btn quiet" style={{ justifySelf: 'start' }} onClick={() => { setError(''); setRedo(false) }}>앞의 답 그대로 두기</button>}
      </div>
    </details>
  )
}
