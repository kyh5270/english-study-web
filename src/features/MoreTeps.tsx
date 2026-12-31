import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import { addUnits } from '../data/store'
import type { TepsPart } from '../domain/content'
import { TEPS_PART } from '../domain/exam-spec'
import { Back } from '../ui/kit'
import { morePrompt, parseMore } from '../domain/more'

export function MoreTeps({ part }: { part: TepsPart }) {
  const [raw, setRaw] = useState('')
  const [copied, setCopied] = useState<'no' | 'yes' | 'manual'>('no')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const mine = useLiveQuery(() => db.extra.where('part').equals(part).count(), [part]) ?? 0
  const tags = useLiveQuery(async () => {
    const wrong = (await db.attempts.where('[track+part]').equals(['teps', part]).toArray()).filter((a) => a.score === 0)
    const counts = new Map<string, number>()
    for (const a of wrong) counts.set(a.tag, (counts.get(a.tag) ?? 0) + 1)
    return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([tag]) => tag)
  }, [part]) ?? []
  const prompt = morePrompt(part, tags)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt)
      setCopied('yes')
    } catch {
      setCopied('manual')
    }
  }
  const add = async () => {
    const result = parseMore(part, raw)
    if (!result.ok) { setMessage({ ok: false, text: result.message }); return }
    const count = await addUnits(result.units)
    setMessage({ ok: true, text: count ? `새 문항 ${count}개를 담았다.` : '이미 있는 문항이다.' })
    setRaw('')
  }
  return (
    <div className="stack reader">
      <Back to="#/teps">TEPS</Back>
      <h1>{TEPS_PART[part].label} 문항 더하기</h1>
      <p>쓰던 ChatGPT나 Claude로 새 문항을 만들어 담는다. 담은 문항은 파트 훈련에서 먼저 나온다.{mine ? ` 지금까지 ${mine}개를 담았다.` : ''}</p>
      <p className="muted">AI가 만든 문항은 정답이 틀릴 수 있다. 형식만 검사하므로 해설이 이상하면 답을 의심한다. 모의시험에는 나오지 않는다.</p>
      <div className="row"><button type="button" className="btn" onClick={() => void copy()}>{copied === 'yes' ? '복사됨' : '요청문 복사'}</button></div>
      {copied === 'manual' && <label className="field">직접 복사하기<textarea className="short" readOnly value={prompt} /></label>}
      <label className="field">AI 답변 붙여 넣기<textarea value={raw} onChange={(e) => setRaw(e.target.value)} /></label>
      {message && <p className={message.ok ? 'note' : 'note bad'} role={message.ok ? 'status' : 'alert'}>{message.text}</p>}
      <div className="dock"><button type="button" className="btn main" disabled={!raw.trim()} onClick={() => void add()}>문항 검사하고 담기</button>{mine > 0 && <a className="btn" href={`#/teps/drill/${part}`}>풀러 가기</a>}</div>
    </div>
  )
}
