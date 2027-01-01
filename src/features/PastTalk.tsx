import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import type { TalkScene } from '../domain/content'
import { dateText } from '../domain/day'
import { takeOfTurn, talkPast, type TalkPast } from '../domain/past'
import type { Attempt } from '../domain/progress'
import { useKept } from '../ui/hooks/kept'
import { Bar, Loading, Meter } from '../ui/kit'
import { Nothing, Rows } from '../ui/PastList'
import { Playback, Segments } from '../ui/parts'

const AREAS = [['all', '전체'], ['daily', '일상'], ['travel', '여행'], ['work', '회사']] as const
const NAME = { daily: '일상', travel: '여행', work: '회사' } as const
type Area = (typeof AREAS)[number][0]
const timesText = (p: TalkPast) => (p.times > 1 ? `, ${p.times}번 했다` : '')
const mine = (scene: TalkScene) => scene.turns.flatMap((t, question) => (t.who === 'me' ? [{ question, cue: t.cue }] : []))
const fluent = (scene: TalkScene, p: TalkPast) => mine(scene).filter((t) => p.turns.get(t.question)?.score === 1).length
/** 바로 나오지 않은 문장. 아직 말하지 않은 문장은 세지 않는다. */
export const stuckTurns = (scene: TalkScene, attempts: readonly Attempt[]): number[] => {
  const past = talkPast(attempts.filter((a) => a.unitId === scene.id))[0]
  return mine(scene).map((t) => t.question).filter((q) => (past?.turns.get(q)?.score ?? 1) < 1)
}

export function PastTalk({ scenes, attempts }: { scenes: readonly TalkScene[]; attempts: readonly Attempt[] }) {
  const [area, setArea] = useKept<Area>('talk:area', 'all')
  const [order, setOrder] = useKept<'new' | 'low'>('talk:order', 'new')
  const all = talkPast(attempts).flatMap((p) => { const scene = scenes.find((s) => s.id === p.key); return scene ? [{ ...p, scene, right: fluent(scene, p), total: mine(scene).length }] : [] })
  const list = all.filter((p) => area === 'all' || p.scene.category === area)
  if (order === 'low') list.sort((a, b) => a.right / a.total - b.right / b.total)
  return (
    <div className="stack wide">
      <Bar to="#/talk" title="했던 상황" />
      {all.length === 0 ? <Nothing href="#/talk" go="하러 가기">아직 해 본 상황이 없다. 한 문장이라도 말하고 채점하면 여기에 모인다.</Nothing> : <>
        <p className="muted">눌러서 지난 답을 보고 다시 말한다.</p>
        <div className="row"><Segments label="상황" value={area} options={AREAS} onChange={setArea} /></div>
        <div className="row between"><p className="muted small">{list.length}개</p><Segments label="순서" value={order} options={[['new', '최근 것'], ['low', '많이 막힌 것']]} onChange={setOrder} /></div>
        {list.length === 0 && <p className="note">이 영역은 아직 해 보지 않았다.</p>}
        <Rows name={`talk:${area}:${order}`} key={`${area}:${order}`} items={list}>{(p) => <a className="tile" href={`#/talk/again/${p.key}`}><span><strong>{p.scene.title}</strong><span className="muted small">{NAME[p.scene.category]}, {dateText(p.at)}{timesText(p)}</span></span><span className="mark"><strong className="num">{p.right} / {p.total}</strong><span className="muted small">바로 나온 문장</span></span></a>}</Rows>
      </>}
    </div>
  )
}

const LEVEL = (score: number) => (score === 1 ? '바로 나왔다' : score > 0 ? '더듬었다' : '막혔다')
export function PastScene({ scene, attempts }: { scene: TalkScene; attempts: readonly Attempt[] }) {
  const past = talkPast(attempts.filter((a) => a.unitId === scene.id))[0]
  const takes = useLiveQuery(() => db.recordings.where('unitId').equals(scene.id).toArray(), [scene.id])
  if (!takes) return <Loading />
  const stuck = stuckTurns(scene, attempts)
  return (
    <div className="stack reader">
      <Bar to="#/talk/again" title={scene.title} />
      <p className="muted">{scene.situation}</p>
      <a className="btn main big" href={`#/talk/again/${scene.id}/go`}>다시 말하기</a>
      {stuck.length > 0 && <a className="btn" href={`#/talk/again/${scene.id}/stuck`}>바로 안 나온 {stuck.length}문장만 다시 말하기</a>}
      {past && (
        <section className="panel stack">
          <div className="row between"><h2>지난번에 한 말</h2><p className="muted small">{dateText(past.at)}{timesText(past)}</p></div>
          <ol className="stack past-answers">{mine(scene).map(({ question, cue }, i) => {
            const turn = past.turns.get(question)
            const take = turn && takeOfTurn(takes, question, turn)
            return (
              <li key={question} className="stack tight">
                <p><strong>{cue}</strong></p>
                {turn ? <>
                  <p className="row between"><span className="muted small">{dateText(turn.at)}, 내 채점</span><strong>{LEVEL(turn.score)}</strong></p>
                  <Meter value={turn.score} />
                  {take ? <Playback blob={take.blob} peaks={take.peaks} seconds={take.seconds} label={`${i + 1}번째 말`} /> : <p className="muted small">이 기기에는 녹음이 없다.</p>}
                </> : <p className="muted small">아직 말하지 않았다.</p>}
              </li>
            )
          })}</ol>
        </section>
      )}
      <p className="muted small">예시는 다시 말한 뒤에 나온다. 녹음은 이 기기에만 있다.</p>
    </div>
  )
}
