import type { Accent } from '../domain/voice'
import type { Exam } from '../domain/exams'
import type { Lesson } from '../domain/guide'
import type { Track } from '../domain/progress'
import { readPauses, type WordEdits } from '../domain/words'
import type { SpeakingUnit, TalkScene, TepsUnit, WordEntry, WritingTask } from '../domain/content'
import type { TepsSectionId } from '../domain/exam-spec'

/** 연결이 끊겨 받지 못한 내용은 기억하지 않는다. 다음에 열 때 다시 받는다. */
const forget = (clear: () => void) => (e: unknown): never => {
  clear()
  throw e
}
const once = <T,>(load: () => Promise<{ default: unknown }[]>) => {
  let cache: Promise<T[]> | null = null
  return () => (cache ??= load().then((files) => files.flatMap((f) => f.default as T[])).catch(forget(() => { cache = null })))
}
export const loadSpeaking = once<SpeakingUnit>(() => Promise.all([
  import('../../content/speaking/read.json'), import('../../content/speaking/picture.json'), import('../../content/speaking/respond.json'),
  import('../../content/speaking/info.json'), import('../../content/speaking/bank.json'), import('../../content/speaking/opinion.json'),
  import('../../content/speaking/picture-town.json'), import('../../content/speaking/picture-life.json'), import('../../content/speaking/mock-5-8.json'),
]))
export const loadTalk = once<TalkScene>(() => Promise.all([
  import('../../content/talk/daily.json'), import('../../content/talk/travel.json'), import('../../content/talk/work.json'), import('../../content/talk/bank.json'),
]))
export const loadWriting = once<WritingTask>(() => Promise.all([
  import('../../content/writing/daily.json'), import('../../content/writing/email.json'), import('../../content/writing/report.json'), import('../../content/writing/opinion.json'), import('../../content/writing/bank.json'),
]))
export const loadWordEntries = {
  talk: once<WordEntry>(() => Promise.all([import('../../content/words/talk.json')])),
  writing: once<WordEntry>(() => Promise.all([import('../../content/words/writing.json')])),
}
export const loadExams = once<Exam>(() => Promise.all([import('../../content/exams.json')]))
const table = (load: () => Promise<{ default: Record<string, string> }>) => {
  let cache: Promise<Record<string, string>> | null = null
  return () => (cache ??= load().then((f) => f.default).catch(forget(() => { cache = null })))
}
export const loadIpa = table(async () => {
  const [word, phrase] = await Promise.all([import('../../content/words/ipa.json'), import('../../content/words/ipa-phrases.json')])
  return { default: { ...phrase.default, ...word.default } }
})
let edits: Promise<Record<Track, WordEdits>> | null = null
export const loadWordEdits = () => (edits ??= import('../../content/words/edits.json').then((f) => f.default as Record<Track, WordEdits>).catch(forget(() => { edits = null })))
let bands: Promise<string[][]> | null = null
export const loadBands = () => (bands ??= import('../../content/words/bands.json').then((f) => f.default).catch(forget(() => { bands = null })))
export const loadExampleKo = {
  talk: table(() => import('../../content/words/ko-talk.json')), writing: table(() => import('../../content/words/ko-writing.json')),
  speaking: table(() => import('../../content/words/ko-speaking.json')), teps: table(() => import('../../content/words/ko-teps.json')),
}
const voiceSet = (names: string) => new Set(Array.from({ length: names.length / 8 }, (_, i) => names.slice(i * 8, i * 8 + 8)))
/** 음성 파일이 있는 곳. app은 이 앱 안, more는 용량 때문에 따로 둔 음성 저장소다. */
export type VoiceHome = 'app' | 'more'
const voiceHomes = (f: { names: string; more: string }): ReadonlyMap<string, VoiceHome> => new Map([...[...voiceSet(f.names)].map((n) => [n, 'app'] as const), ...[...voiceSet(f.more)].map((n) => [n, 'more'] as const)])
/** 미리 만든 음성 파일이 있는 말과 그 파일이 있는 곳 */
export const loadVoiceNames = async (): Promise<Record<Accent, ReadonlyMap<string, VoiceHome>>> => {
  const [us, gb] = await Promise.all([import('../../content/voice/us.json'), import('../../content/voice/gb.json')])
  return { us: voiceHomes(us.default), gb: voiceHomes(gb.default) }
}
let pauses: Promise<Map<string, number[]>> | null = null
export const loadPauses = () => (pauses ??= import('../../content/words/pauses.json').then((f) => readPauses(f.default)))
export const loadTeps: Record<TepsSectionId, () => Promise<TepsUnit[]>> = {
  listening: once<TepsUnit>(() => Promise.all([import('../../content/teps/listening-1.json'), import('../../content/teps/listening-2.json'), import('../../content/teps/bank-listening.json'), import('../../content/teps/listening-3.json'), import('../../content/teps/listening-4.json')])),
  language: once<TepsUnit>(() => Promise.all([
    import('../../content/teps/vocab-1.json'), import('../../content/teps/vocab-2.json'), import('../../content/teps/grammar-1.json'), import('../../content/teps/grammar-2.json'), import('../../content/teps/bank-language.json'), import('../../content/teps/vocab-3.json'), import('../../content/teps/vocab-4.json'), import('../../content/teps/grammar-3.json'), import('../../content/teps/grammar-4.json'),
  ])),
  reading: once<TepsUnit>(() => Promise.all([import('../../content/teps/reading-1.json'), import('../../content/teps/reading-2.json'), import('../../content/teps/bank-reading.json'), import('../../content/teps/reading-3.json'), import('../../content/teps/reading-4.json')])),
}

let tepsAll: Promise<Record<TepsSectionId, TepsUnit[]>> | null = null
export const loadTepsAll = () => (tepsAll ??= Promise.all([loadTeps.listening(), loadTeps.language(), loadTeps.reading()]).then(([listening, language, reading]) => ({ listening, language, reading })))

const lessonFiles = import.meta.glob<{ default: unknown }>('../../content/guide/*.json')
const lessons = new Map<string, Promise<Lesson | null>>()
export function loadLesson(id: string): Promise<Lesson | null> {
  const file = lessonFiles[`../../content/guide/${id}.json`]
  const kept = lessons.get(id)
  if (kept) return kept
  const next = file ? file().then((f) => f.default as Lesson).catch(forget(() => { lessons.delete(id) })) : Promise.resolve(null)
  lessons.set(id, next)
  return next
}
