import { useState } from 'react'
import { checkDevice, type Check } from './hooks/device'

export function DeviceCheck() {
  const [checks, setChecks] = useState<Check[] | null>(null)
  const run = () => void checkDevice().then(setChecks)
  return (
    <section className="panel stack">
      <h2>이 기기 점검</h2>
      <p className="muted">아이폰과 아이패드는 브라우저마다 되는 기능이 다르다. 쓸 브라우저에서 한 번씩 확인한다.</p>
      <button type="button" className="btn" onClick={run}>{checks ? '다시 점검' : '점검하기'}</button>
      {checks && <ul className="stack tight" role="status">{checks.map((c) => <li key={c.name}><strong>{c.name}: {c.ok ? '된다' : '안 된다'}</strong>{!c.ok && <p className="muted small">{c.help}</p>}</li>)}</ul>}
    </section>
  )
}
