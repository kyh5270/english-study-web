import { z } from 'zod'

const text = z.string().trim().min(1)
const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
const expression = z.strictObject({ en: text, ko: text })

export const TEPS_PARTS = ['L1', 'L2', 'L3', 'L4', 'L5', 'V1', 'V2', 'G1', 'G2', 'G3', 'R1', 'R2', 'R3', 'R4'] as const
export type TepsPart = (typeof TEPS_PARTS)[number]

export const tepsQuestion = z
  .strictObject({
    prompt: text,
    options: z.array(text).length(4),
    answer: z.number().int().min(0).max(3),
    explain: text,
    tag: text,
  })
  .refine((q) => new Set(q.options.map((o) => o.toLowerCase())).size === 4, '선택지가 중복됨')

export const tepsUnit = z.strictObject({
  id,
  part: z.enum(TEPS_PARTS),
  /** 0은 사용자가 더한 문항이라 모의시험에 나오지 않는다. */
  set: z.number().int().min(0).max(4),
  script: z.array(z.strictObject({ who: z.enum(['M', 'W', 'N']), text })).optional(),
  passage: text.optional(),
  questions: z.array(tepsQuestion).min(1).max(2),
  vocab: z.array(expression).max(4),
})
export type TepsUnit = z.infer<typeof tepsUnit>
export type TepsQuestion = z.infer<typeof tepsQuestion>

export const SCENES = [
  'cafe', 'park', 'meeting', 'market', 'bus-stop', 'library', 'kitchen',
  'airport', 'construction', 'classroom', 'beach', 'crossing', 'garden', 'clothing-store',
  'hair-salon', 'laundromat', 'platform', 'museum', 'bike-shop', 'harbor', 'flower-shop', 'street-music', 'pharmacy', 'bookstore',
  'gym', 'farm', 'copy-room', 'playground', 'picnic', 'moving-day', 'painting', 'restaurant', 'camping', 'snow-day',
] as const
export type SceneId = (typeof SCENES)[number]

const spokenBase = { id, mock: z.number().int().min(1).max(8).nullable(), title: text, expressions: z.array(expression).min(2).max(5) }
const answered = z.strictObject({ question: text, sample: text })

export const speakingUnit = z.discriminatedUnion('part', [
  z.strictObject({ ...spokenBase, part: z.literal('read'), text, focus: z.array(text).min(1) }),
  z.strictObject({ ...spokenBase, part: z.literal('picture'), scene: z.enum(SCENES), points: z.array(text).min(3), sample: text }),
  z.strictObject({ ...spokenBase, part: z.literal('respond'), intro: text, questions: z.array(answered).length(3) }),
  z.strictObject({
    ...spokenBase,
    part: z.literal('info'),
    intro: text,
    table: z.strictObject({ heading: text, details: z.array(text), columns: z.array(text).min(2).max(4), rows: z.array(z.array(z.string())).min(4), notes: z.array(text) }),
    questions: z.array(answered).length(3),
  }),
  z.strictObject({ ...spokenBase, part: z.literal('opinion'), question: text, outline: z.array(text).min(3), sample: text }),
])
export type SpeakingUnit = z.infer<typeof speakingUnit>
export type SpeakingPart = SpeakingUnit['part']

export const talkScene = z.strictObject({
  id,
  category: z.enum(['daily', 'travel', 'work']),
  title: text,
  situation: text,
  goal: text,
  turns: z.array(z.discriminatedUnion('who', [
    z.strictObject({ who: z.literal('partner'), en: text, ko: text }),
    z.strictObject({ who: z.literal('me'), cue: text, sample: text, simpler: text }),
  ])).min(6).max(10),
  expressions: z.array(expression).min(4).max(6),
})
export type TalkScene = z.infer<typeof talkScene>

export const writingTask = z.strictObject({
  id,
  category: z.enum(['daily', 'email', 'report', 'opinion']),
  title: text,
  brief: text,
  requirements: z.array(text).min(3).max(5),
  minWords: z.number().int().min(40).max(200),
  sample: text,
  expressions: z.array(expression).min(3).max(6),
  watch: z.array(text).min(2).max(4),
})
export type WritingTask = z.infer<typeof writingTask>

const TOPICS = { talk: ['daily', 'travel', 'work', 'feeling'], writing: ['daily', 'email', 'report', 'opinion'] } as const
export const WORD_TOPIC = { daily: '일상', travel: '여행', work: '회사', feeling: '감정과 의견', email: '메일', report: '보고', opinion: '의견' } as const
export type WordTopic = keyof typeof WORD_TOPIC
const wordEntry = <const T extends readonly [string, ...string[]]>(topics: T) => z.strictObject({
  en: z.string().regex(/^[a-z]+(-[a-z]+)*$/),
  pos: z.enum(['명사', '동사', '형용사', '부사', '전치사', '접속사']),
  topic: z.enum(topics),
  ko: text,
  ex: text,
  exKo: text,
  with: z.array(expression).length(2),
  mix: expression.optional(),
})
export const talkWord = wordEntry(TOPICS.talk)
export const writingWord = wordEntry(TOPICS.writing)
export type WordEntry = z.infer<typeof talkWord> | z.infer<typeof writingWord>
