import { useState } from 'react'
import { Listen } from './parts'
import { checkDevice, type Check } from './hooks/device'

export function DeviceCheck() {
  const [checks, setChecks] = useState<Check[] | null>(null)
  const run = () => void checkDevice().then(setChecks)
  return (
    <section className="panel stack">
      <h2>이 기기 점검</h2>
      <p className="muted">아이폰과 아이패드는 브라우저마다 되는 기능이 다르다. 쓸 브라우저에서 한 번씩 확인한다.</p>
      <button type="button" className="btn" onClick={run}>{checks ? '다시 점검' : '점검하기'}</button>
      <div className="row"><Listen lines={[{ text: 'Hello. If you can hear this, the sound is working.' }]} label="영어 소리 들어 보기" /></div>
      <p className="muted small">소리가 안 들리면 무음 모드를 끄고 음량을 올린 뒤 다시 누른다. 블루투스 이어폰이 연결돼 있는지도 본다.</p>
      {checks && <ul className="stack tight" role="status">{checks.map((c) => <li key={c.name}><strong>{c.name}: {c.ok ? '된다' : '안 된다'}</strong>{!c.ok && <p className="muted small">{c.help}</p>}</li>)}</ul>}
    </section>
  )
}
