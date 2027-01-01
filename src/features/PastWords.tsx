import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import { loadWords } from '../data/words'
import { dateText } from '../domain/day'
import { wordPast, type WordPast } from '../domain/past'
import type { Track } from '../domain/progress'
import { withMine, type Word } from '../domain/words'
import { useKept } from '../ui/hooks/kept'
import { useMinute } from '../ui/hooks/timing'
import { Bar, Loading, WORD_AREAS } from '../ui/kit'
import { AgainDoor, Nothing, Rows } from '../ui/PastList'
import { Segments } from '../ui/parts'
import { status, WordBody } from './Words'
import { WordStudy } from './WordStudy'

export type Area = Track | 'all'
interface Item extends WordPast { word: Word }
const TRACKS = WORD_AREAS.map((a) => a.track)
const inArea = (area: Area) => (area === 'all' ? TRACKS : [area])
/** 지금 단어장에 있는 단어 가운데 한 번이라도 물어본 것 */
async function loadPast(area: Area): Promise<Item[]> {
  const tracks = inArea(area)
  const [lists, mine, attempts] = await Promise.all([Promise.all(tracks.map(loadWords)), db.myWords.where('track').anyOf(tracks).toArray(), db.attempts.where('[track+part]').anyOf(tracks.map((t) => [t, 'word'])).toArray()])
  const words = new Map(tracks.flatMap((t, i) => withMine(lists[i]!, mine.filter((m) => m.track === t)).map((w) => [`${t}|${w.id}`, w] as const)))
  return wordPast(attempts).flatMap((p) => { const word = words.get(`${p.track}|${p.key}`); return word ? [{ ...p, word }] : [] })
}
const ROUND = 10
const DAYS = 7
const askedText = (p: { asked: number; right: number }) => `${p.asked}번 물어 ${p.right}번 맞혔다`

export function PastWordsDoor({ track }: { track: Track }) {
  const past = useLiveQuery(() => loadPast(track), [track])
  const wrong = past?.filter((p) => !p.ok).length ?? 0
  return <AgainDoor href={`#/words/${track}/again`} title="했던 단어 다시 하기">{past?.length ? `${past.length}개를 했고, ${wrong ? `틀린 단어가 ${wrong}개 있다` : '틀린 단어는 없다'}` : '날짜별로 또는 틀린 것만 한 번 더'}</AgainDoor>
}

function List({ area }: { area: Area }) {
  const [order, setOrder] = useKept<'day' | 'low'>('words:order', 'day')
  const [days, setDays] = useKept(`words:days:${area}`, DAYS)
  const past = useLiveQuery(() => loadPast(area), [area])
  const here = `#/words/${area}/again`
  const row = (p: Item) => <a className="tile" href={`${here}/word/${encodeURIComponent(p.key)}`}><span><strong className="en" lang="en">{p.word.en}</strong><span className="gloss muted">{p.word.ko}</span><span className="muted small">{askedText(p)}</span></span><strong className={p.ok ? 'muted' : 'missed'}>{p.ok ? '맞음' : '틀림'}</strong></a>
  const wrong = past?.filter((p) => !p.ok).length ?? 0
  const byDay = past ? [...new Set(past.map((p) => p.day))] : []
  return (
    <div className="stack wide">
      <Bar to={area === 'all' ? '#/words' : `#/words/${area}`} title="했던 단어" />
      <div className="row"><Segments<Area> label="영역" value={area} options={[['all', '전체'], ...WORD_AREAS.map((a) => [a.track, a.short] as const)]} onChange={(v) => window.location.replace(`#/words/${v}/again`)} /></div>
      {!past ? <Loading /> : past.length === 0 ? <Nothing href={area === 'all' ? '#/words' : `#/words/${area}`} go="외우러 가기">아직 물어본 단어가 없다. 단어를 배우고 한 번 맞혀 보면 여기에 모인다.</Nothing> : <>
        {wrong > 0 && <a className="door-card" href={`${here}/wrong`}><strong>틀린 단어만 다시 하기</strong><span>{wrong}개{wrong > ROUND && `, 한 번에 ${ROUND}개씩`}</span></a>}
        <div className="row between"><p className="muted small">{past.length}개, {past.length - wrong}개 맞음</p><Segments label="순서" value={order} options={[['day', '날짜별'], ['low', '많이 틀린 것']]} onChange={setOrder} /></div>
        {wrong > 0 && <p className="muted small">틀린 단어는 이어서 두 번 맞히면 맞음으로 바뀐다.</p>}
        {order === 'low' ? <Rows name={`words:${area}:low`} items={[...past].sort((a, b) => (b.asked - b.right) - (a.asked - a.right) || a.right - b.right)}>{row}</Rows> : <>
          {byDay.slice(0, days).map((day) => {
            const own = past.filter((p) => p.day === day)
            return <section key={day} className="stack tight"><div className="row between"><h2>{dateText(own[0]!.at)}</h2><a className="btn" href={`${here}/day/${day}`} aria-label={`${dateText(own[0]!.at)}에 한 단어 ${own.length}개 다시 하기`}>{own.length}개 다시 하기</a></div><Rows name={`words:${area}:${day}`} items={own}>{row}</Rows></section>
          })}
          {byDay.length > days && <button type="button" className="btn" style={{ justifySelf: 'center' }} onClick={() => setDays(days + DAYS)}>더 예전 날짜 보기</button>}
        </>}
      </>}
    </div>
  )
}

function One({ area, id }: { area: Area; id: string }) {
  const minute = useMinute()
  const data = useLiveQuery(async () => ({ past: (await loadPast(area)).find((p) => p.key === id), card: await db.cards.get(id), starred: (await db.stars.get(id)) !== undefined }), [area, id])
  const here = `#/words/${area}/again`
  if (!data) return <Loading />
  const { past } = data
  if (!past) return <div className="stack reader"><Bar to={here} title="했던 단어" /><p className="note">이 단어의 기록을 찾지 못했다.</p></div>
  return (
    <div className="stack reader">
      <Bar to={here} title="했던 단어" />
      <a className="btn main big" href={`${here}/word/${encodeURIComponent(id)}/go`}>이 단어 다시 맞히기</a>
      <section className="panel stack"><WordBody word={past.word} starred={data.starred} /></section>
      <section className="panel stack">
        <div className="row between"><h2>지난 기록</h2><p className="muted small">{data.card ? status(data.card, minute * 60_000 + 59_999) : ''}</p></div>
        <ul className="stack tight">{past.days.slice(0, 10).map((d) => <li key={d.day} className="row between"><span>{dateText(d.at)}</span><span className={d.right < d.asked ? 'missed' : 'muted'}>{askedText(d)}</span></li>)}</ul>
      </section>
    </div>
  )
}

/** 다시 할 단어는 들어올 때 정한다. 하는 동안 기록이 바뀌어도 문제가 달라지지 않는다. */
function Again({ area, path }: { area: Area; path: string[] }) {
  const [kind, value] = path
  const pick = async () => {
    const past = (await loadPast(area)).reverse()
    const list = kind === 'wrong' ? past.filter((p) => !p.ok).slice(0, ROUND) : kind === 'day' ? past.filter((p) => p.day === value) : past.filter((p) => p.key === decodeURIComponent(value ?? ''))
    return list.map((p) => ({ id: p.key, track: p.track }))
  }
  return <WordStudy track={area === 'all' ? 'talk' : area} extra={0} again={{ pick, back: `#/words/${area}/again` }} />
}

export function PastWords({ area, path }: { area: Area; path: string[] }) {
  if (path[0] === 'wrong' || path[0] === 'day' || (path[0] === 'word' && path[2] === 'go')) return <div className="reader center"><Again area={area} path={path} /></div>
  if (path[0] === 'word' && path[1]) return <One area={area} id={decodeURIComponent(path[1])} />
  return <List area={area} />
}
