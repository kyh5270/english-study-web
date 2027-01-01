import { wordPast, type WordPast } from '../domain/past'
import type { Track } from '../domain/progress'
import type { ReviewCard } from '../domain/srs'
import { byUse, collectWords, fromSpeaking, fromTalk, fromTeps, fromWriting, isWordCard, movedWords, withEdits, withEntries, withHelp, withMine, wordId, wordKey, type Word } from '../domain/words'
import { loadBands, loadExampleKo, loadIpa, loadPauses, loadSpeaking, loadTalk, loadTepsAll, loadWordEdits, loadWordEntries, loadWriting } from './content'
import { db, goneId } from './db'

const load: Record<Track, () => Promise<Word[]>> = {
  speaking: async () => withEdits(collectWords((await loadSpeaking()).map(fromSpeaking)), (await loadWordEdits()).speaking),
  talk: async () => withEntries(withEdits(collectWords((await loadTalk()).map(fromTalk)), (await loadWordEdits()).talk), await loadWordEntries.talk()),
  writing: async () => withEntries(withEdits(collectWords((await loadWriting()).map(fromWriting)), (await loadWordEdits()).writing), await loadWordEntries.writing()),
  teps: async () => {
    const all = await loadTepsAll()
    return withEdits(collectWords([...all.language, ...all.listening, ...all.reading].map(fromTeps)), (await loadWordEdits()).teps)
  },
}
const cache = new Map<Track, Promise<Word[]>>()
export function loadWords(track: Track): Promise<Word[]> {
  const found = cache.get(track) ?? Promise.all([load[track](), loadIpa(), loadExampleKo[track](), loadPauses(), loadBands()]).then(([words, ipa, ko, pauses, bands]) => byUse(withHelp(words, ipa, ko, pauses), bands))
  cache.set(track, found)
  found.catch(() => cache.delete(track))
  return found
}
const lastSeen = (c: ReviewCard) => c.state.last_review?.getTime() ?? 0
/** 단어장 검수로 이름이 바뀐 단어는 복습 이력과 별표를 옮기고, 빠진 단어의 카드는 지운다. 그대로 두면 단어장에 없는 단어가 계속 밀린 것으로 보인다. */
export async function settleWords(): Promise<void> {
  if (!(await db.cards.filter(isWordCard).count()) && !(await db.stars.count())) return
  const tracks = ['talk', 'writing', 'speaking', 'teps'] as const
  const [edits, lists] = await Promise.all([loadWordEdits(), Promise.all(tracks.map(loadWords))])
  const now = new Map(lists.flat().map((w) => [w.id, w]))
  const inTrack = new Map(tracks.map((t, i) => [t, new Set(lists[i]!.map((w) => w.id))]))
  const moved = movedWords(tracks.map((t) => edits[t]), new Set(now.keys()))
  await db.transaction('rw', db.cards, db.myWords, db.stars, db.gone, async () => {
    const own = await db.myWords.toArray()
    const mine = new Set(own.map((w) => w.id))
    const gone = new Map((await db.gone.toArray()).map((g) => [g.id, g.at]))
    const old = [...moved.keys()].filter((id) => !mine.has(id))
    for (const card of await db.cards.where('id').anyOf(old).toArray()) {
      const word = now.get(moved.get(card.id) ?? '')
      const there = word && (await db.cards.get(word.id))
      if (word && (!there || lastSeen(there) < lastSeen(card))) await db.cards.put({ ...card, id: word.id, front: word.ko, back: word.en })
      await db.cards.delete(card.id)
    }
    for (const star of await db.stars.where('id').anyOf(old).toArray()) {
      const to = moved.get(star.id)
      if (to && !(await db.stars.get(to)) && (gone.get(goneId.stars({ id: to })) ?? -1) < star.at) await db.stars.put({ id: to, at: star.at })
      await db.stars.delete(star.id)
      await db.gone.put({ id: goneId.stars(star), at: Math.max(star.at, gone.get(goneId.stars(star)) ?? 0) })
    }
    for (const card of await db.cards.filter(isWordCard).toArray()) {
      const { id, source } = card
      if (source === 'feedback' || inTrack.get(source)?.has(id) || own.some((w) => w.id === id && w.track === source)) continue
      const home = tracks.find((t) => inTrack.get(t)!.has(id)) ?? own.find((w) => w.id === id)?.track
      if (home) await db.cards.put({ ...card, source: home })
      else if (gone.has(goneId.myWords({ track: source, id }))) await db.cards.delete(id)
    }
  })
}
export async function toggleStar(id: string, now = Date.now()): Promise<void> {
  await db.transaction('rw', db.stars, db.gone, async () => {
    if (await db.stars.get(id)) {
      await db.stars.delete(id)
      await db.gone.put({ id: goneId.stars({ id }), at: now })
    }
    else await db.stars.add({ id, at: now })
  })
}
export async function addMyWord(track: Track, en: string, ko: string, now = Date.now()): Promise<'saved' | 'invalid'> {
  if (!/[a-z]/.test(wordKey(en)) || !ko.trim()) return 'invalid'
  await db.myWords.put({ id: wordId(en), track, en: en.trim(), ko: ko.trim(), at: now })
  return 'saved'
}
/** 다른 영역에서 같은 단어를 외우고 있을 수 있어 여기서는 복습 이력과 별표를 남긴다. 어느 단어장에도 없는 카드는 settleWords가 지운다. */
export const removeMyWord = (track: Track, id: string, now = Date.now()) => db.transaction('rw', db.myWords, db.gone, async () => {
  await db.myWords.delete([track, id])
  await db.gone.put({ id: goneId.myWords({ track, id }), at: now })
})

export interface PastWord extends WordPast { word: Word }
/** 한 번이라도 물어본 단어. 복습 카드처럼 기록도 단어 하나로 보므로, 여러 과목에 있는 단어는 어디서 했든 같은 결과다. */
export async function loadPastWords(area: Track | 'all'): Promise<PastWord[]> {
  const tracks = ['talk', 'writing', 'speaking', 'teps'] as const
  const attempts = await db.attempts.where('[track+part]').anyOf(tracks.map((t) => [t, 'word'])).toArray()
  if (!attempts.length) return []
  const [edits, own, lists] = await Promise.all([loadWordEdits(), db.myWords.toArray(), Promise.all(tracks.map(loadWords))])
  const books = tracks.map((track, i) => ({ track, words: new Map(withMine(lists[i]!, own.filter((m) => m.track === track)).map((w) => [w.id, w])) }))
  const moved = movedWords(tracks.map((t) => edits[t]), new Set(books.flatMap((b) => [...b.words.keys()])))
  const open = area === 'all' ? books : books.filter((b) => b.track === area)
  return wordPast(attempts.map((a) => ({ ...a, unitId: moved.get(a.unitId) ?? a.unitId }))).flatMap((p) => {
    const book = open.find((b) => b.track === p.track && b.words.has(p.key)) ?? open.find((b) => b.words.has(p.key))
    return book ? [{ ...p, track: book.track, word: book.words.get(p.key)! }] : []
  })
}
