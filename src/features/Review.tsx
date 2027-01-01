import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Rating, type Grade } from 'ts-fsrs'
import { cardFace } from '../data/cards'
import { db } from '../data/db'
import { dueCards, gradeCard } from '../data/store'
import { isWordCard } from '../domain/words'
import { intervalLabel, type CardSource, type ReviewCard } from '../domain/srs'
import { useOnce } from '../ui/hooks/once'
import { useKeys, useMinute, useOnMount } from '../ui/hooks/timing'
import { Finish, PlanLeft } from '../ui/Finish'
import { Bar, Loading, Marks } from '../ui/kit'
import { Listen } from '../ui/parts'

const GRADES: readonly (readonly [Grade, string])[] = [[Rating.Again, '모름'], [Rating.Hard, '어려움'], [Rating.Good, '맞음'], [Rating.Easy, '쉬움']]
const SOURCE: Record<CardSource, string> = { teps: 'TEPS', talk: '회화', writing: '작문', speaking: '토익 스피킹', feedback: 'AI 피드백' }

const SHORT = 8
const version = (card: ReviewCard) => `${card.id}:${card.state.reps}`
export default function Review({ path }: { path: string[] }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [scores, setScores] = useState<number[]>([])
  const done = scores.length
  const minute = useMinute()
  const [graded, setGraded] = useState<readonly string[]>([])
  const loadedData = useLiveQuery(async () => ({
    due: await dueCards().sortBy('due'),
    soon: (await dueCards(Date.now() + 600_000).count()) > 0,
    total: await db.cards.filter((c) => !isWordCard(c)).count(),
    next: await db.cards.orderBy('due').filter((c) => !isWordCard(c)).first(),
  }), [done, minute])
  /** 채점하기 전의 카드가 늦게 읽혀 와도 다시 묻지 않는다. 채점할 때마다 reps가 늘어 같은 카드라도 구별된다. */
  const data = loadedData && { ...loadedData, due: loadedData.due.filter((c) => !graded.includes(version(c))) }
  /** 다 마친 화면은 10분 뒤 카드가 돌아와도 스스로 바뀌지 않는다. */
  const [rest, setRest] = useState(false)
  const [limit, setLimit] = useState(path[0] === 'short' ? SHORT : Infinity)
  const short = done >= limit
  const stopped = short || rest
  const card = stopped ? undefined : data?.due[0]
  const open = card !== undefined && openId === card.id
  const shownAt = useRef(0)
  const once = useOnce()
  const loaded = useLiveQuery(async () => (card ? cardFace(card) : null), [card?.id])
  const face = loaded && loaded.id === card?.id ? loaded : null
  useOnMount(() => { shownAt.current = Date.now() })
  const grade = (g: Grade) => once(card ? version(card) : '', async () => {
    if (!card) return
    const seconds = Math.min(90, (Date.now() - shownAt.current) / 1000)
    shownAt.current = Date.now()
    await gradeCard(card, g, seconds)
    const left = await dueCards().count()
    setGraded((list) => [...list, version(card)])
    setOpenId(null)
    setRest(left === 0)
    setScores((s) => [...s, g === Rating.Again ? 0 : 1])
  })
  useKeys((key) => {
    if (!card) return false
    if (!open && (key === ' ' || key === 'Enter')) { setOpenId(card.id); return true }
    const g = GRADES[Number(key) - 1]
    if (open && g) { void grade(g[0]); return true }
    return false
  })
  if (!data) return <Loading />
  if (!card)
    return (
      <Finish scores={scores} title={done ? `${done}장을 복습했다` : '지금 복습할 카드가 없다'} more={stopped && data.due.length > 0 && <button type="button" className="btn" onClick={() => { setRest(false); setLimit(Infinity) }}>{data.due.length}장 이어서 복습</button>}>
        <p className="muted">{stopped && data.due.length > 0 ? (short ? `남은 카드는 ${data.due.length}장이다.` : `다시 볼 때가 된 카드가 ${data.due.length}장 있다.`) : data.next ? `다음 카드는 ${new Date(data.next.due).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}에 나온다.${data.soon && scores.includes(0) ? ' 모른 카드는 10분 뒤에 한 번 더 묻는다.' : ''} 전체 ${data.total}장.` : '틀린 문항과 담아 둔 표현이 여기에 모인다.'} <PlanLeft /></p>
      </Finish>
    )
  const now = new Date()
  const back = <p className="en pre" lang="en"><strong>{face?.back ?? card.back}</strong></p>
  return (
    <div className="stack reader center">
      <Bar to="#/" title="복습"><p className="muted"><span className="num">{data.due.length}</span>장 남음</p></Bar>
      <Marks scores={scores} total={done + Math.min(limit - done, data.due.length)} />
      <div className="panel flash">
        <p className="small muted">{SOURCE[card.source]}</p>
        {face?.sound && <><p>{open ? '들려준 말' : '다시 듣고 답을 고른다.'}</p><div><Listen key={card.id} lines={face.sound} label="문제 듣기" /></div></>}
        {face && (open || !face.sound) && <p className="pre">{face.front}</p>}
        {open && <>{back}{(face?.note ?? card.note) && <p className="muted small pre">{face?.note ?? card.note}</p>}</>}
      </div>
      {open
        ? <>{card.source !== 'teps' && <Listen lines={[{ text: face?.back ?? card.back }]} />}<div className="dock"><div className="grades">{GRADES.map(([g, label], i) => <button type="button" key={label} className="btn" onClick={() => void grade(g)}><span>{i + 1}. {label}</span><span className="small muted">{intervalLabel(card, g, now)}</span></button>)}</div></div></>
        : <div className="dock"><button type="button" className="btn main big" onClick={() => setOpenId(card.id)}>{card.source === 'teps' ? '답 보기' : '말해 본 뒤 답 보기'}</button></div>}
    </div>
  )
}
