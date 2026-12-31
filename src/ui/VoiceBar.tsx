import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import { setSetting } from '../data/store'
import { SPEEDS, type Accent } from '../domain/voice'
import { Segments } from './parts'

const ACCENTS: readonly (readonly [Accent, string])[] = [['us', '미국'], ['gb', '영국']]
/** 앱 전체의 영어 목소리와 빠르기를 고른다. 실전 모의시험의 빠르기는 바뀌지 않는다. */
export function VoiceBar() {
  const now = useLiveQuery(async () => ({ accent: (await db.settings.get('accent'))?.value === 'gb' ? 'gb' as const : 'us' as const, speed: Number((await db.settings.get('speed'))?.value ?? 1) }), [])
  return (
    <div className="row voice-bar">
      <Segments<Accent> label="영어 발음" value={now?.accent ?? 'us'} options={ACCENTS} onChange={(v) => void setSetting('accent', v)} />
      <label>속도<select value={now?.speed ?? 1} onChange={(e) => void setSetting('speed', Number(e.target.value))}>{SPEEDS.map((s) => <option key={s} value={s}>{s.toFixed(1)}배</option>)}</select></label>
    </div>
  )
}
