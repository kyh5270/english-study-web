import type { ReactNode } from 'react'
import { marks, plain, type Card, type Item } from '../domain/guide'

export const Marked = ({ text }: { text: string }) => <>{marks(text).map((m, i) => (m.as ? <mark key={i} className={`hl ${m.as}`}>{m.text}</mark> : <span key={i}>{m.text}</span>))}</>

const LINE = { past: [70, 70], since: [50, 196], before: [40, 40], by: [50, 270], now: [200, 200], next: [280, 280] } as const
type When = keyof typeof LINE
/** 가운데 세로줄이 지금이다. 이어지는 일은 막대로, 한때의 일은 점으로 그린다. */
function TimeLine({ when }: { when: When }) {
  const [a, b] = LINE[when]
  return (
    <svg className="time-line" viewBox="0 0 320 26" aria-hidden="true">
      <path className="axis" d="M4 13H316" /><path className="present" d="M200 2V24" />
      {a === b ? <circle className="dot" cx={a} cy="13" r="8" /> : <path className="span" d={`M${a} 13H${b}`} />}
      {when === 'before' && <circle className="mark" cx="120" cy="13" r="7" />}
      {when === 'by' && <circle className="mark" cx="288" cy="13" r="7" />}
    </svg>
  )
}
const ROAD = { on: 'M12 35H104', turn: 'M12 18H92a17 17 0 0 1 0 34H38', result: 'M12 18H64V52H104', same: 'M34 26H96M34 46H96' } as const
const ROAD_NAME = { on: '계속 간다', turn: '되돌아간다', result: '결과가 나온다', same: '같은 말이다' } as const
const HEAD = { on: 'M100 21L122 35L100 49z', turn: 'M42 38L20 52L42 66z', result: 'M100 38L122 52L100 66z', same: '' } as const
const Road = ({ way }: { way: keyof typeof ROAD }) => <svg className={`road ${way}`} viewBox="0 0 130 70" aria-hidden="true"><path className="way" d={ROAD[way]} /><path className="head" d={HEAD[way]} /></svg>
const TONE = { list: 'M6 40Q34 40 52 14M74 40Q102 40 120 14M146 16Q190 18 226 46', up: 'M6 40H150Q196 40 226 10', down: 'M6 16H150Q196 16 226 48', or: 'M6 40Q60 40 98 12M124 16Q180 18 226 48' } as const
const TONE_NAME = { list: '올리다가 마지막에 내린다', up: '끝을 올린다', down: '끝을 내린다', or: '앞은 올리고 뒤는 내린다' } as const
const PLACE_NAME = { back: '뒤쪽', left: '왼쪽', middle: '가운데', right: '오른쪽', front: '앞쪽' } as const

/** 그림마다 가리고 맞힐 쪽이 다르다. */
type Side = 'en' | 'form' | 'ko' | 'both'
const HIDES: Record<Card['view'], Side> = { words: 'en', pair: 'both', says: 'ko', swap: 'form', chain: 'en', time: 'form', road: 'en', tone: 'ko', place: 'en' }

interface FigureProps { card: Card; picked: number; shut: (i: number) => boolean; onPick: (i: number) => void }
/** 줄을 누르면 예문이 나온다. 가렸을 때는 먼저 답이 열린다. */
export function Figure({ card, picked, shut, onPick }: FigureProps) {
  const hide = HIDES[card.view]
  const cover = (i: number, side: 'en' | 'form' | 'ko', body: ReactNode, className = '') => {
    const closed = shut(i) && (hide === side || (hide === 'both' && side !== 'ko'))
    return <span className={`${className} cell${closed ? ' closed' : ''}`} lang={side === 'ko' ? undefined : 'en'}>{closed ? <span className="sr" lang="ko">가려 둔 답</span> : body}</span>
  }
  const row = (item: Item, i: number, body: ReactNode, className = '') => <li key={`${item.en}${i}`} className={className || undefined}><button type="button" className="fig-row" aria-pressed={picked === i} onClick={() => onPick(i)}>{body}</button></li>
  const { view, items } = card
  const en = (item: Item, i: number, className = '') => cover(i, 'en', <Marked text={item.en} />, `en ${className}`)
  const ko = (item: Item, i: number, className = '') => cover(i, 'ko', item.ko, className)
  const form = (item: Item, i: number, className = '') => cover(i, 'form', item.form, `en ${className}`)
  if (view === 'pair') return (
    <div className="fig pair">
      <div className="fig-heads" aria-hidden="true"><span className="hl y">{card.heads![0]}</span><span className="hl g">{card.heads![1]}</span></div>
      <ul>{items.map((item, i) => row(item, i, <>{en(item, i, 'hl y')}{ko(item, i, 'mean')}{form(item, i, 'hl g')}</>))}</ul>
    </div>
  )
  if (view === 'road') return <ul className="fig roads">{items.map((item, i) => row(item, i, <><Road way={item.shape as keyof typeof ROAD} /><span className="small muted">{ROAD_NAME[item.shape as keyof typeof ROAD]}</span>{en(item, i)}{ko(item, i, 'mean')}</>))}</ul>
  if (view === 'time') return <div className="fig times"><p className="axis-names small muted" aria-hidden="true"><span>과거</span><span>지금</span><span>미래</span></p><ul>{items.map((item, i) => row(item, i, <><span className="when">{en(item, i)}{form(item, i, 'answer')}</span><TimeLine when={item.shape as When} />{ko(item, i, 'mean')}</>))}</ul></div>
  if (view === 'says') return <ul className="fig says">{items.map((item, i) => row(item, i, <>{en(item, i, 'bubble')}{ko(item, i, 'bubble real')}</>))}</ul>
  if (view === 'swap') return <ul className="fig swaps">{items.map((item, i) => row(item, i, <>{en(item, i, 'from')}{form(item, i, 'to')}{ko(item, i, 'mean')}</>))}</ul>
  if (view === 'chain') return <ol className="fig chain">{items.map((item, i) => row(item, i, <><b>{item.ko}</b>{en(item, i)}</>))}</ol>
  if (view === 'tone') return <ul className="fig tones">{items.map((item, i) => row(item, i, <><svg viewBox="0 0 232 54" aria-hidden="true"><path d={TONE[item.shape as keyof typeof TONE]} /></svg>{en(item, i)}{ko(item, i, 'mean')}<span className="sr">{TONE_NAME[item.shape as keyof typeof TONE]}</span></>))}</ul>
  if (view === 'place') return <ul className="fig places">{items.map((item, i) => row(item, i, <><span className="small">{PLACE_NAME[item.shape as keyof typeof PLACE_NAME]}</span>{en(item, i)}{ko(item, i, 'mean')}</>, item.shape))}</ul>
  return <ul className="fig words">{items.map((item, i) => row(item, i, <>{en(item, i)}{ko(item, i, 'mean')}</>))}</ul>
}
export const titleOf = (item: Item) => plain(item.en)
