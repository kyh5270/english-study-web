import { useState } from 'react'
import { addCards } from '../data/store'
import { feedbackPrompt, parseFeedback, type Feedback } from '../domain/feedback'

interface Props { kind: string; task: string; answer: string; criteria: string; scope: string; open?: boolean }

export function FeedbackBox({ kind, task, answer, criteria, scope, open = false }: Props) {
  const prompt = feedbackPrompt({ kind, task, answer, criteria })
  const [raw, setRaw] = useState('')
  const [copied, setCopied] = useState<'no' | 'yes' | 'manual'>('no')
  const [error, setError] = useState('')
  const [result, setResult] = useState<Feedback | null>(null)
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
    await addCards(parsed.value.corrections.map((c) => ({ id: `feedback:${scope}:${c.original}`, source: 'feedback' as const, front: `고쳐 쓰기: ${c.original}`, back: c.better, note: c.why })))
    setResult(parsed.value)
  }
  if (result)
    return (
      <section className="stack panel">
        <h2>AI 피드백</h2>
        <p>{result.summary}</p>
        <ul className="stack">
          {result.corrections.map((c) => <li key={c.original}><p className="en" lang="en"><del>{c.original}</del> <ins>{c.better}</ins></p><p className="muted small">{c.why}</p></li>)}
        </ul>
        <h3>수정본</h3>
        <p className="en pre" lang="en">{result.upgraded}</p>
        <p><strong>다음 연습:</strong> {result.next}</p>
        <p className="small muted">고친 표현 {result.corrections.length}개를 복습함에 담았다.</p>
      </section>
    )
  return (
    <details open={open}>
      <summary>ChatGPT나 Claude에게 피드백 받기</summary>
      <div className="stack">
        <p className="muted">요청문을 복사해 쓰던 AI에 붙여 넣고, 돌아온 답을 아래에 붙인다. 앱이 직접 보내는 내용은 없다.</p>
        <button type="button" className="btn" style={{ justifySelf: 'start' }} disabled={!answer.trim()} onClick={() => void copy()}>{copied === 'yes' ? '복사됨' : '요청문 복사'}</button>
        {copied === 'manual' && <label className="field">직접 복사하기<textarea className="short" readOnly value={prompt} /></label>}
        <label className="field">AI 답변 붙여 넣기<textarea className="short" value={raw} onChange={(e) => setRaw(e.target.value)} /></label>
        {error && <p className="note bad" role="alert">{error}</p>}
        <button type="button" className="btn main" style={{ justifySelf: 'start' }} disabled={!raw.trim()} onClick={() => void read()}>답변 읽기</button>
      </div>
    </details>
  )
}
