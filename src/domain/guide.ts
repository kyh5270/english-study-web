import { z } from 'zod'
import type { Line } from './voice'

const text = z.string().trim().min(1)
const short = (n: number) => text.max(n)

/** 카드마다 그림이 다르다. shape는 그림 안의 자리나 모양을 뜻한다. */
export const VIEWS = {
  words: [], pair: [], says: [], swap: [], chain: [],
  time: ['past', 'since', 'before', 'by', 'now', 'next'],
  road: ['on', 'turn', 'result', 'same'],
  tone: ['list', 'up', 'down', 'or'],
  place: ['left', 'middle', 'right', 'back', 'front'],
} as const
export type View = keyof typeof VIEWS

const item = z.strictObject({ en: short(110), ko: short(70), form: short(110).optional(), shape: z.string().optional(), ex: short(170).optional(), exKo: short(110).optional(), say: short(170).optional() })
  .refine((i) => Boolean(i.ex) === Boolean(i.exKo), '예문과 해석은 함께 쓴다')
const card = z.strictObject({ title: short(26), lead: short(60), view: z.enum(Object.keys(VIEWS) as [View, ...View[]]), heads: z.tuple([short(16), short(16)]).optional(), items: z.array(item).min(3).max(6) })
  .refine((c) => c.view !== 'pair' || c.heads !== undefined, 'pair에는 heads가 있어야 한다')
  .refine((c) => !['pair', 'swap', 'time'].includes(c.view) || c.items.every((i) => i.form), 'pair, swap, time은 form이 있어야 한다')
  .refine((c) => VIEWS[c.view].length === 0 ? c.items.every((i) => !i.shape) : c.items.every((i) => (VIEWS[c.view] as readonly string[]).includes(i.shape ?? '')), 'shape가 그림과 맞지 않는다')
  .refine((c) => ['says', 'tone', 'place', 'time'].includes(c.view) || c.items.every((i) => i.ex), '예문이 있어야 한다')
export const GUIDE_PHOTOS = ['guide-post-office', 'guide-bike-repair', 'guide-music-store'] as const
export type GuidePhoto = (typeof GUIDE_PHOTOS)[number]
const worked = z.strictObject({
  title: short(30),
  text: text.max(1500),
  question: text.optional(),
  /** 사진이 있으면 question은 사진을 볼 수 없을 때 읽는 설명이 된다. */
  photo: z.enum(GUIDE_PHOTOS).optional(),
  options: z.array(text).length(4).optional(),
  answer: z.number().int().min(0).max(3).optional(),
  walk: z.array(z.strictObject({ do: short(24), say: short(140) })).min(2).max(6),
  wrong: z.array(z.strictObject({ at: z.number().int().min(0).max(3), tag: short(8), why: short(90) })).optional(),
}).refine((w) => (w.options === undefined) === (w.answer === undefined), '보기와 정답은 함께 쓴다')
  .refine((w) => !w.options || (w.wrong?.length === 3 && !w.wrong.some((x) => x.at === w.answer) && new Set(w.wrong.map((x) => x.at)).size === 3), '오답 세 개를 모두 설명한다')
const check = z.strictObject({ q: short(260), options: z.array(short(120)).min(2).max(4), answer: z.number().int().min(0).max(3), why: short(130) })
  .refine((c) => c.answer < c.options.length && new Set(c.options).size === c.options.length, '정답 번호나 보기가 잘못됨')

export const lesson = z.strictObject({
  id: z.string().regex(/^(teps|grammar|vocab|speak)-[a-z0-9]+$/),
  title: short(20),
  summary: short(70),
  steps: z.array(z.strictObject({ do: short(26), seconds: z.number().int().min(1).max(60).nullable(), how: short(130) })).min(3).max(6),
  worked: z.array(worked).min(2).max(4),
  traps: z.array(z.strictObject({ name: short(26), bad: short(150), good: short(150), why: short(120) })).min(4).max(8),
  cards: z.array(card).min(6).max(24),
  checks: z.array(check).min(10).max(20),
})
export type Lesson = z.infer<typeof lesson>
export type Card = z.infer<typeof card>
export type Worked = z.infer<typeof worked>

export type Item = Card['items'][number]

export interface LessonGroup { label: string; ids: readonly string[] }
export const LESSONS: Record<'teps' | 'speaking', readonly LessonGroup[]> = {
  teps: [
    { label: '청해', ids: ['teps-l1', 'teps-l2', 'teps-l3', 'teps-l4', 'teps-l5'] },
    { label: '어휘', ids: ['teps-v1', 'teps-v2', 'vocab-phrasala', 'vocab-phrasalb', 'vocab-idiom', 'vocab-state', 'vocab-colloca', 'vocab-collocb', 'vocab-verb', 'vocab-adj', 'vocab-noun', 'vocab-people', 'vocab-judge'] },
    { label: '문법', ids: ['teps-g1', 'teps-g2', 'teps-g3'] },
    { label: '문법 항목', ids: ['grammar-tense', 'grammar-verbal', 'grammar-subjunctive', 'grammar-modal', 'grammar-voice', 'grammar-agreement', 'grammar-relative', 'grammar-conjunction', 'grammar-preposition', 'grammar-noun', 'grammar-order'] },
    { label: '독해', ids: ['teps-r1', 'teps-r2', 'teps-r3', 'teps-r4'] },
  ],
  speaking: [{ label: '문항별 풀이', ids: ['speak-read', 'speak-picture', 'speak-respond', 'speak-info', 'speak-opinion'] }],
}
export const LESSON_TITLE: Record<string, string> = {
  'teps-l1': '한 문장 듣고 응답', 'teps-l2': '대화 이어 말하기', 'teps-l3': '대화 이해', 'teps-l4': '담화 이해', 'teps-l5': '긴 담화', 'teps-v1': '대화 어휘', 'teps-v2': '문장 어휘',
  'teps-g1': '대화 문법', 'teps-g2': '문장 문법', 'teps-g3': '오류 찾기', 'teps-r1': '빈칸', 'teps-r2': '흐름', 'teps-r3': '짧은 지문', 'teps-r4': '긴 지문',
  'vocab-phrasala': '구동사 감각 1', 'vocab-phrasalb': '구동사 감각 2', 'vocab-idiom': '관용구', 'vocab-state': '전치사로 시작하는 상태', 'vocab-colloca': '동사와 명사 짝 1', 'vocab-collocb': '동사와 명사 짝 2', 'vocab-verb': '글에 나오는 동사', 'vocab-adj': '글에 나오는 형용사', 'vocab-noun': '명사와 닮은 낱말', 'vocab-people': '사람 사이와 여론', 'vocab-judge': '평가와 관계',
  'grammar-tense': '시제', 'grammar-verbal': '준동사', 'grammar-subjunctive': '가정법', 'grammar-modal': '조동사', 'grammar-voice': '태', 'grammar-agreement': '수 일치', 'grammar-relative': '관계사', 'grammar-conjunction': '접속사', 'grammar-preposition': '전치사', 'grammar-noun': '관사·명사', 'grammar-order': '어순·도치',
  'speak-read': '문장 읽기', 'speak-picture': '사진 묘사', 'speak-respond': '질문 응답', 'speak-info': '정보 활용', 'speak-opinion': '의견 제시',
}
export const trackOf = (id: string): 'teps' | 'speaking' => (id.startsWith('speak-') ? 'speaking' : 'teps')

export interface Mark { text: string; as: 'y' | 'g' | 'p' | null }
/** {{y|먼저 볼 곳}}, {{g|답의 근거}}, {{p|오답을 지우는 근거}} */
export function marks(text: string): Mark[] {
  const out: Mark[] = []
  let at = 0
  for (const m of text.matchAll(/\{\{([ygp])\|([^{}]+)\}\}/g)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index), as: null })
    out.push({ text: m[2]!, as: m[1] as 'y' | 'g' | 'p' })
    at = m.index + m[0].length
  }
  if (at < text.length) out.push({ text: text.slice(at), as: null })
  return out
}
export const plain = (text: string) => marks(text).map((m) => m.text).join('')

/** 항목에서 들려줄 말. 보이는 글과 읽을 글이 다르면 say를, 예문이 있으면 예문을, 없으면 표현 자체를 읽는다. */
export const itemLine = (i: Item): Line => ({ text: i.say ?? i.ex ?? plain(i.en) })
/** 예제를 소리로 들려줄 때의 말. 대화는 사람마다 목소리를 나누고, 끊어 읽는 빗금은 뺀다. */
export function workedLines(id: string, w: Worked): Line[] {
  if (/^teps-l/.test(id)) return plain(w.text).split('\n').filter(Boolean).map((l) => { const m = /^([MW]): (.*)$/.exec(l); return m ? { who: m[1] as 'M' | 'W', text: m[2]! } : { who: 'N', text: l } })
  return id.startsWith('speak-') ? [{ text: plain(w.text).replace(/\s*\/\s*/g, ' ').replace(/\s+/g, ' ').trim() }] : []
}
export const lessonLines = (l: Lesson): Line[] => [...l.cards.flatMap((c) => c.items.map(itemLine)), ...l.worked.flatMap((w) => workedLines(l.id, w))]

export interface GuideDone { cards: number; best: number }
export type GuideProgress = Record<string, GuideDone>
/** 카드는 가장 멀리 본 곳, 확인 문제는 가장 잘한 결과를 남긴다. */
export const progressed = (before: GuideProgress, id: string, next: Partial<GuideDone>): GuideProgress => {
  const old = before[id] ?? { cards: 0, best: 0 }
  return { ...before, [id]: { cards: Math.max(old.cards, next.cards ?? 0), best: Math.max(old.best, next.best ?? 0) } }
}
/** 두 기기의 공부법 기록을 단원별로 합친다. 어느 쪽에서 합쳐도 글자까지 같도록 단원 이름순으로 적는다. */
export const joinProgress = (a: GuideProgress, b: GuideProgress): GuideProgress => {
  const all = Object.entries(b).reduce((sum, [id, done]) => progressed(sum, id, done), a)
  return Object.fromEntries(Object.keys(all).sort().map((id) => [id, { cards: all[id]!.cards, best: all[id]!.best }]))
}
