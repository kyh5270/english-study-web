import type { Track } from '../domain/progress'
import { collectWords, fromSpeaking, fromTalk, fromTeps, fromWriting, wordId, wordKey, type Word } from '../domain/words'
import { loadSpeaking, loadTalk, loadTepsAll, loadWriting } from './content'
import { db } from './db'

const load: Record<Track, () => Promise<Word[]>> = {
  speaking: async () => collectWords((await loadSpeaking()).map(fromSpeaking)),
  talk: async () => collectWords((await loadTalk()).map(fromTalk)),
  writing: async () => collectWords((await loadWriting()).map(fromWriting)),
  teps: async () => {
    const all = await loadTepsAll()
    return collectWords([...all.language, ...all.listening, ...all.reading].map(fromTeps))
  },
}
const cache = new Map<Track, Promise<Word[]>>()
export function loadWords(track: Track): Promise<Word[]> {
  const found = cache.get(track) ?? load[track]()
  cache.set(track, found)
  return found
}
export async function toggleStar(id: string, now = Date.now()): Promise<void> {
  await db.transaction('rw', db.stars, async () => {
    if (await db.stars.get(id)) await db.stars.delete(id)
    else await db.stars.add({ id, at: now })
  })
}
export async function addMyWord(track: Track, en: string, ko: string, now = Date.now()): Promise<'saved' | 'invalid'> {
  if (!/[a-z]/.test(wordKey(en)) || !ko.trim()) return 'invalid'
  await db.myWords.put({ id: wordId(en), track, en: en.trim(), ko: ko.trim(), at: now })
  return 'saved'
}
/** 다른 영역에서 같은 단어를 외우고 있을 수 있어 복습 이력과 별표는 남긴다. */
export const removeMyWord = (track: Track, id: string) => db.myWords.delete([track, id])
