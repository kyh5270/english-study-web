import { useState } from 'react'
import { ArrowRightIcon, HeadphonesIcon, PlusIcon, StarIcon, TrashIcon } from '@phosphor-icons/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import { setSetting } from '../data/store'
import { addMyWord, loadWords, removeMyWord, toggleStar } from '../data/words'
import { dayKey, daysBetween } from '../domain/day'
import { WORD_TOPIC, type WordTopic } from '../domain/content'
import type { Track } from '../domain/progress'
import type { ReviewCard } from '../domain/srs'
import { withMine, wordKey, type Word } from '../domain/words'
import { useMinute, useOnMount } from '../ui/hooks/timing'
import { Back, Loading, WORD_AREAS } from '../ui/kit'
import { Listen, ReadAlong, Segments } from '../ui/parts'
import { VoiceBar } from '../ui/VoiceBar'
import { Slashed, SlashToggle, useSlashes } from '../ui/Slashed'
import { WordStudy } from './WordStudy'

type Filter = 'all' | 'word' | 'idiom' | 'weak' | 'star' | 'mine'
const FILTERS: readonly (readonly [Filter, string])[] = [['all', '전체'], ['word', '단어'], ['idiom', '숙어'], ['weak', '모르는 것'], ['star', '별표'], ['mine', '내 단어']]
const PAGE = 30
const KNOWN_DAYS = 21

const isKnown = (card: ReviewCard | undefined) => (card?.state.scheduled_days ?? 0) >= KNOWN_DAYS
function status(card: ReviewCard | undefined, now: number): string {
  if (!card) return '새 단어'
  if (isKnown(card)) return '외움'
  const left = daysBetween(dayKey(new Date(now)), dayKey(new Date(card.due)))
  return left <= 0 ? '복습 오늘' : left === 1 ? '복습 내일' : `복습 ${left}일 뒤`
}

const Extra = ({ title, items }: { title: string; items: readonly { en: string; ko: string }[] }) => (
  <div className="stack tight"><p className="small muted">{title}</p><ul>{items.map((i) => <li key={i.en}><strong className="en" lang="en">{i.en}</strong> <span className="muted">{i.ko}</span></li>)}</ul></div>
)

export function WordBody({ word, starred }: { word: Word; starred: boolean }) {
  const slashes = useSlashes()
  const cuts = slashes ? (word.cuts ?? []) : []
  const marks = slashes ? (word.exampleCuts ?? []) : []
  return (
    <>
      <p className="row between"><span className="chip">{word.entry?.pos ?? (word.kind === 'word' ? '단어' : '숙어·표현')}</span>{(word.cuts ?? word.exampleCuts) && <SlashToggle on={slashes} />}</p>
      <p className={word.en.length > 18 ? 'term long en' : 'term en'} lang="en"><Slashed text={word.en} cuts={cuts} /></p>
      {word.ipa && <p className="ipa"><span className="small">미국식</span> <span lang="en-fonipa">[{word.ipa}]</span></p>}
      <p className="mean">{word.ko}</p>
      <VoiceBar><Listen key={word.id} lines={[{ text: word.en }]} label="발음 듣기" /><button type="button" className="btn quiet icon" aria-label="별표" aria-pressed={starred} onClick={() => void toggleStar(word.id)}><StarIcon size={20} weight={starred ? 'fill' : 'bold'} aria-hidden="true" /></button></VoiceBar>
      {word.example && <ReadAlong key={`${word.id}-s`} line={{ text: word.example.before + word.example.hit + word.example.after, cuts: marks }} label="예문 듣기">{(lit, button) => word.example && <div className="stack tight"><p className="small muted">예문</p><p className="en" lang="en"><Slashed text={word.example.before} cuts={marks} lit={lit} /><mark><Slashed text={word.example.hit} cuts={marks} from={word.example.before.length} lit={lit} /></mark><Slashed text={word.example.after} cuts={marks} from={word.example.before.length + word.example.hit.length} lit={lit} /></p>{word.exampleKo && <p className="muted">{word.exampleKo}</p>}<div>{button}</div></div>}</ReadAlong>}
      {word.entry && <Extra title="함께 쓰는 말" items={word.entry.with} />}
      {word.entry?.mix && <Extra title="헷갈리는 말" items={[word.entry.mix]} />}
    </>
  )
}

function AddWord({ track }: { track: Track }) {
  const [en, setEn] = useState('')
  const [ko, setKo] = useState('')
  const [message, setMessage] = useState('')
  const save = async () => {
    const result = await addMyWord(track, en, ko)
    if (result === 'invalid') { setMessage('영어 단어와 뜻을 모두 넣는다.'); return }
    setMessage(`${en.trim()}을(를) 넣었다. 다음 학습에 먼저 나온다.`)
    setEn('')
    setKo('')
  }
  return (
    <details className="panel">
      <summary><PlusIcon size={18} weight="bold" aria-hidden="true" /> 내 단어 넣기</summary>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); void save() }}>
        <label className="field">영어<input lang="en" autoCapitalize="off" autoCorrect="off" value={en} onChange={(e) => setEn(e.target.value)} /></label>
        <label className="field">뜻<input value={ko} onChange={(e) => setKo(e.target.value)} /></label>
        <button type="submit" className="btn">넣기</button>
        {message && <p role="status">{message}</p>}
      </form>
    </details>
  )
}

function Book({ track }: { track: Track }) {
  const [filter, setFilter] = useState<Filter>('all')
  const [topic, setTopic] = useState<WordTopic | null>(null)
  const [search, setSearch] = useState('')
  const [shown, setShown] = useState(PAGE)
  const [openId, setOpenId] = useState<string | null>(null)
  const minute = useMinute()
  const now = minute * 60_000 + 59_999
  useOnMount(() => void setSetting('wordTrack', track))
  const data = useLiveQuery(async () => {
    const [words, mine, cards, stars, attempts, daily] = await Promise.all([
      loadWords(track), db.myWords.where('track').equals(track).reverse().sortBy('at'), db.cards.where('id').startsWith('word:').toArray(), db.stars.toArray(),
      db.attempts.where('day').equals(dayKey(new Date())).toArray(), db.settings.get('newWords'),
    ])
    return { words: withMine(words, mine), cards: new Map(cards.map((c) => [c.id, c])), stars: new Set(stars.map((s) => s.id)), learned: attempts.filter((a) => a.tag === '새 단어').length, daily: (daily?.value as number | undefined) ?? 12 }
  }, [track, minute])
  if (!data) return <Loading />
  const { words, cards, stars } = data
  const due = words.filter((w) => (cards.get(w.id)?.due ?? Infinity) <= now).length
  const fresh = Math.min(Math.max(0, data.daily - data.learned), words.filter((w) => !cards.has(w.id)).length)
  const known = words.filter((w) => isKnown(cards.get(w.id))).length
  const q = search.trim()
  const topics = (Object.keys(WORD_TOPIC) as WordTopic[]).filter((t) => words.some((w) => w.entry?.topic === t))
  const list = words.filter((w) => {
    if (q && !wordKey(w.en).includes(wordKey(q) || '\n') && !w.ko.includes(q)) return false
    if (topic && w.entry?.topic !== topic) return false
    if (filter === 'word' || filter === 'idiom') return w.kind === filter
    if (filter === 'star') return stars.has(w.id)
    if (filter === 'mine') return w.mine
    if (filter === 'weak') { const c = cards.get(w.id); return c !== undefined && !isKnown(c) }
    return true
  })
  const open = list.find((w) => w.id === openId)
  const detail = (w: Word) => <><WordBody word={w} starred={stars.has(w.id)} />{w.mine && <button type="button" className="btn quiet" onClick={() => { setOpenId(null); void removeMyWord(track, w.id) }}><TrashIcon size={18} weight="bold" aria-hidden="true" />내 단어에서 빼기</button>}</>
  const side = open ?? list[0]
  const name = WORD_AREAS.find((a) => a.track === track)!.label
  return (
    <div className="stack">
      <nav className="switch" aria-label="단어 영역">{WORD_AREAS.map((a) => <a key={a.track} data-track={a.track} href={`#/words/${a.track}`} aria-current={a.track === track ? 'page' : undefined}>{a.short}</a>)}</nav>
      <header className="head words">
        <div className="stack tight"><h1>{name}</h1><p>{due + fresh > 0 ? `새 단어 ${fresh}개, 복습 ${due}개. 약 ${Math.max(1, Math.round(fresh * 0.6 + due * 0.2))}분.` : '오늘 분량을 마쳤다. 더 하고 싶으면 이어서 한다.'}</p><p className="small">전체 {words.length}개 중 {known}개 외움</p></div>
        <a className="btn big" href={`#/words/${track}/${due + fresh > 0 ? 'study' : 'more'}`}>{due + fresh > 0 ? '시작하기' : '6개 더 하기'}<ArrowRightIcon size={20} weight="bold" aria-hidden="true" /></a>
      </header>
      <a className="listen-link" href="#/listen"><HeadphonesIcon size={24} weight="fill" aria-hidden="true" /><span><strong>랜덤 듣기</strong><span className="small muted">단어, 숙어, 예문을 쉬지 않고 들려준다</span></span><ArrowRightIcon size={20} weight="bold" aria-hidden="true" /></a>
      <div className="row between"><Segments label="하루 새 단어 수" value={data.daily} options={[[6, '하루 6개'], [12, '12개'], [20, '20개']]} onChange={(v) => void setSetting('newWords', v)} /><p className="muted small">네 영역을 합친 새 단어 수</p></div>
      <div className="wordbook">
        <section className="stack" aria-label="단어장">
          <label className="field"><span className="sr">단어 찾기</span><input type="search" placeholder="영어나 뜻으로 찾기" autoCapitalize="off" value={search} onChange={(e) => { setSearch(e.target.value); setShown(PAGE) }} /></label>
          <div className="chips" role="group" aria-label="골라 보기">{FILTERS.map(([key, label]) => <button type="button" key={key} aria-pressed={filter === key} onClick={() => { setFilter(key); setShown(PAGE); setOpenId(null) }}>{label}</button>)}</div>
          {topics.length > 0 && <div className="chips" role="group" aria-label="주제">{topics.map((t) => <button type="button" key={t} aria-pressed={topic === t} onClick={() => { setTopic(topic === t ? null : t); setShown(PAGE); setOpenId(null) }}>{WORD_TOPIC[t]}</button>)}</div>}
          {list.length === 0 && <p className="muted">{q ? '찾는 단어가 없다. 아래에서 직접 넣을 수 있다.' : filter === 'weak' ? '아직 외우는 중인 단어가 없다.' : filter === 'star' ? '단어에서 별표를 누르면 여기에 모인다.' : '직접 넣은 단어가 여기에 모인다.'}</p>}
          <ul className="entries">
            {list.slice(0, shown).map((w) => (
              <li key={w.id} className={w.id === side?.id ? 'panel on' : 'panel'}>
                <button type="button" aria-expanded={w.id === openId} onClick={() => setOpenId(w.id === openId ? null : w.id)}><span><strong className="en" lang="en">{w.en}</strong><span className="muted">{w.ko}</span></span><span className="muted small">{status(cards.get(w.id), now)}</span></button>
                {w.id === openId && <div className="inline stack">{detail(w)}</div>}
              </li>
            ))}
          </ul>
          {list.length > shown && <button type="button" className="btn" onClick={() => setShown(shown + PAGE)}>{list.length - shown}개 더 보기</button>}
          <AddWord track={track} />
        </section>
        {side && <aside className="panel stack beside" aria-label="고른 단어">{detail(side)}</aside>}
      </div>
    </div>
  )
}

export default function Words({ path }: { path: string[] }) {
  const last = useLiveQuery(async () => ({ track: (await db.settings.get('wordTrack'))?.value as Track | undefined }), [])
  const asked = WORD_AREAS.find((a) => a.track === path[0])?.track
  if (!asked && !last) return <Loading />
  const track = asked ?? last?.track ?? 'talk'
  if (path[1]) return <div className="stack reader center"><Back to={`#/words/${track}`}>단어장</Back><WordStudy track={track} extra={path[1] === 'more' ? 6 : 0} /></div>
  return <Book key={track} track={track} />
}
