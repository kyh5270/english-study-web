import type { SpeakingUnit, TalkScene, TepsUnit, WordEntry, WritingTask } from '../domain/content'
import type { TepsSectionId } from '../domain/exam-spec'

const once = <T,>(load: () => Promise<{ default: unknown }[]>) => {
  let cache: Promise<T[]> | null = null
  return () => (cache ??= load().then((files) => files.flatMap((f) => f.default as T[])))
}
export const loadSpeaking = once<SpeakingUnit>(() => Promise.all([
  import('../../content/speaking/read.json'), import('../../content/speaking/picture.json'), import('../../content/speaking/respond.json'),
  import('../../content/speaking/info.json'), import('../../content/speaking/bank.json'), import('../../content/speaking/opinion.json'),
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
export const loadTeps: Record<TepsSectionId, () => Promise<TepsUnit[]>> = {
  listening: once<TepsUnit>(() => Promise.all([import('../../content/teps/listening-1.json'), import('../../content/teps/listening-2.json'), import('../../content/teps/bank-listening.json')])),
  language: once<TepsUnit>(() => Promise.all([
    import('../../content/teps/vocab-1.json'), import('../../content/teps/vocab-2.json'), import('../../content/teps/grammar-1.json'), import('../../content/teps/grammar-2.json'), import('../../content/teps/bank-language.json'),
  ])),
  reading: once<TepsUnit>(() => Promise.all([import('../../content/teps/reading-1.json'), import('../../content/teps/reading-2.json'), import('../../content/teps/bank-reading.json')])),
}

let tepsAll: Promise<Record<TepsSectionId, TepsUnit[]>> | null = null
export const loadTepsAll = () => (tepsAll ??= Promise.all([loadTeps.listening(), loadTeps.language(), loadTeps.reading()]).then(([listening, language, reading]) => ({ listening, language, reading })))
