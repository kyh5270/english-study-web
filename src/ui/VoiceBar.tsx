import { useId, useState, type ReactNode } from 'react'
import { CaretDownIcon } from '@phosphor-icons/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import { setSetting } from '../data/store'
import { SPEEDS, type Accent, type Line, type Voice } from '../domain/voice'
import { Segments } from './parts'

const ACCENTS: readonly (readonly [Accent, string])[] = [['us', '미국'], ['gb', '영국']]
const VOICES: readonly (readonly [Voice, string])[] = [['W', '여성'], ['M', '남성']]
const RATES = SPEEDS.map((s) => [s as number, s.toFixed(1)] as const)
const useVoice = () => useLiveQuery(async () => ({ voice: (await db.settings.get('voice'))?.value === 'M' ? 'M' as const : 'W' as const, accent: (await db.settings.get('accent'))?.value === 'gb' ? 'gb' as const : 'us' as const, speed: Number((await db.settings.get('speed'))?.value ?? 1) }), []) ?? { voice: 'W' as const, accent: 'us' as const, speed: 1 }

/** 배역이 정해진 말은 목소리를 고를 수 없다. 한 사람만 말하면 그 목소리를 보여 준다. */
function fixedVoice(lines: readonly Line[]): Voice | 'cast' | null {
  if (!lines.length || lines.some((l) => !l.who)) return null
  const own = new Set(lines.map((l) => l.who))
  return own.size === 1 && (own.has('W') || own.has('M')) ? (own.has('W') ? 'W' : 'M') : 'cast'
}

/** 앱 전체의 영어 목소리와 빠르기를 고른다. 실전 모의시험의 빠르기는 바뀌지 않는다. */
export function VoiceSettings({ id, fixed = null }: { id?: string; fixed?: Voice | 'cast' | null }) {
  const { voice, accent, speed } = useVoice()
  return (
    <div className="voice-set" id={id}>
      <span className="small muted" aria-hidden="true">발음</span><Segments<Accent> label="영어 발음" value={accent} options={ACCENTS} onChange={(v) => void setSetting('accent', v)} />
      <span className="small muted" aria-hidden="true">목소리</span><Segments<Voice> label="목소리" locked={fixed !== null} value={fixed === 'cast' ? undefined : fixed ?? voice} options={VOICES} onChange={(v) => void setSetting('voice', v)} />
      <span className="small muted" aria-hidden="true">속도</span><Segments label="듣기 속도" value={speed} options={RATES} onChange={(v) => void setSetting('speed', v)} />
      {fixed && <p className="small muted whole">이 듣기는 시험처럼 목소리가 정해져 있어 바꿀 수 없다.</p>}
    </div>
  )
}
/** 듣기 버튼과 한 줄에 놓는다. 지금 설정만 보이다가 누르면 바로 아래에 펼쳐진다. */
export function VoiceBar({ lines = [], children }: { lines?: readonly Line[]; children?: ReactNode }) {
  const fixed = fixedVoice(lines)
  const [open, setOpen] = useState(false)
  const { voice, accent, speed } = useVoice()
  const id = useId()
  return (
    <div className="voice-bar">
      <div className="row">
        {children}
        <button type="button" className="voice-now" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}><span className="sr">소리 설정, </span>{accent === 'gb' ? '영국' : '미국'} {fixed === 'cast' ? '정해진 목소리' : (fixed ?? voice) === 'M' ? '남성' : '여성'} <span className="num">{speed.toFixed(1)}배</span><CaretDownIcon size={14} weight="bold" aria-hidden="true" /></button>
      </div>
      {open && <VoiceSettings id={id} fixed={fixed} />}
    </div>
  )
}
