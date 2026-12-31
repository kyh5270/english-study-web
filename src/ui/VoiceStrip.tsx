import type { DayVoice } from '../data/db'
import { yearDays } from '../domain/day'

const BARS = 3
export function VoiceStrip({ voices, today }: { voices: readonly DayVoice[]; today: string }) {
  const days = yearDays(Number(today.slice(0, 4)))
  const byDay = new Map(voices.map((v) => [v.day, v]))
  const filled = days.filter((d) => byDay.has(d)).length
  const width = days.length * BARS
  const now = days.indexOf(today) * BARS + BARS / 2
  return (
    <figure className="strip stack tight">
      <figcaption className="row between"><strong>{today.slice(0, 4)}년에 말한 날</strong><span className="muted small">{filled ? `${filled}일 녹음했다` : '말하기를 녹음하면 오늘 자리에 파형이 새겨진다'}</span></figcaption>
      <svg viewBox={`0 0 ${width} 100`} preserveAspectRatio="none" role="img" aria-label={`${today.slice(0, 4)}년 녹음 기록. ${filled}일 녹음함.`}>
        <rect className="flat" x="0" y="49" width={width} height="2" />
        {days.map((day, i) => {
          const p = byDay.get(day)?.peaks
          if (!p?.length) return null
          const size = p.length / BARS
          return Array.from({ length: BARS }, (_, b) => {
            const h = Math.max(6, Math.max(...p.slice(Math.floor(b * size), Math.floor((b + 1) * size))) * 92)
            return <rect className="voice" key={`${day}${b}`} x={i * BARS + b + 0.1} y={50 - h / 2} width="0.8" height={h} />
          })
        })}
        <line className="now" x1={now} x2={now} y1="0" y2="100" />
      </svg>
      <div className="months" aria-hidden="true">{Array.from({ length: 12 }, (_, m) => <span key={m}>{(m % 3 === 0 || m === 11) && `${m + 1}월`}</span>)}</div>
    </figure>
  )
}
