import type { SpeakingUnit, TalkScene, TepsUnit, WordEntry, WritingTask } from './content'
import type { Track } from './progress'
import type { ReviewCard } from './srs'

export interface Example { before: string; hit: string; after: string }
export interface Word { id: string; en: string; ko: string; kind: 'word' | 'idiom'; example: Example | null; mine: boolean; entry?: WordEntry; ipa?: string; exampleKo?: string; cuts?: readonly number[]; exampleCuts?: readonly number[] }
export interface MyWord { id: string; track: Track; en: string; ko: string; at: number }

const HANGUL = /[가-힣]/
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** 문장 부호와 대소문자가 달라도 같은 말이면 같은 카드를 쓴다. 영역이 겹쳐도 한 번만 외운다. */
export const wordKey = (en: string): string => en.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()
export const sentenceOf = (e: Example): string => e.before + e.hit + e.after
export const wordId = (en: string): string => `word:${wordKey(en)}`
export const isWordCard = (card: Pick<ReviewCard, 'id'>): boolean => card.id.startsWith('word:')
export const kindOf = (en: string): Word['kind'] => (/\s/.test(en.trim()) ? 'idiom' : 'word')

/** 첫 단어만 활용형을 허용한다. 뒤 단어까지 풀면 다른 표현이 섞인다. */
function finder(en: string): RegExp {
  const [first = '', ...rest] = en.replace(/[.?!…]+$/, '').trim().split(/\s+/)
  const forms = /^[a-z]{3,}$/i.test(first)
    ? `(?:${escape(first)}(?:s|es|d|ed|ing)?|${escape(first.replace(/[ey]$/i, ''))}(?:ing|ed|es|ies|ied))`
    : escape(first)
  return new RegExp(`(?<![A-Za-z'])${[forms, ...rest.map(escape)].join('\\s+')}(?![A-Za-z])`, 'i')
}
const BREAK = /(?<=[.?!]["”’']?)(?<!\b(?:Mr|Mrs|Ms|Dr|Prof|St|No|vs)\.)(?<![ap]\.m\.(?=\s+[a-z]))\s+/
const sentences = (text: string) => text.split('\n').flatMap((l) => l.replace(/^[A-Z]:\s*/, '').split(BREAK)).map((s) => s.trim())
/** 제목이나 선택지 조각은 예문으로 쓰지 않는다. */
const isWhole = (s: string) => /^["“‘'A-Z0-9]/.test(s) && /[.?!]["”’']?$/.test(s) && s.split(' ').length > 2

export function findExample(en: string, texts: readonly string[]): Example | null {
  const pattern = finder(en)
  for (const s of texts.flatMap(sentences)) {
    const found = s.length <= 220 && isWhole(s) && !HANGUL.test(s) && !s.includes('__') ? pattern.exec(s) : null
    if (found && found[0].length < s.length - 1) return { before: s.slice(0, found.index), hit: found[0], after: s.slice(found.index + found[0].length) }
  }
  return null
}

const fill = (text: string, option: string) => option.split(' / ').reduce((t, part) => t.replace(/_{2,}/, part), text)
/** 오답 선택지는 틀린 영어일 수 있어 예문으로 쓰지 않는다. */
function tepsTexts(u: TepsUnit): string[] {
  const right = u.questions.map((q) => q.options[q.answer]!)
  const main = [u.passage ?? '', ...(u.script ?? []).map((l) => l.text), ...u.questions.map((q) => q.prompt)]
  return [...main.map((t) => fill(t, right[0]!)), ...right]
}
function speakingTexts(u: SpeakingUnit): string[] {
  if (u.part === 'read') return [u.text]
  if (u.part === 'picture' || u.part === 'opinion') return [u.sample]
  return u.questions.flatMap((q) => [q.sample, q.question])
}
export interface WordSource { texts: string[]; items: readonly { en: string; ko: string }[] }
export const fromTeps = (u: TepsUnit): WordSource => ({ texts: tepsTexts(u), items: u.vocab })
export const fromSpeaking = (u: SpeakingUnit): WordSource => ({ texts: speakingTexts(u), items: u.expressions })
export const fromTalk = (u: TalkScene): WordSource => ({ texts: u.turns.flatMap((t) => (t.who === 'me' ? [t.sample, t.simpler] : [t.en])), items: u.expressions })
export const fromWriting = (u: WritingTask): WordSource => ({ texts: [u.sample], items: u.expressions })

const hash = (s: string) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
const inOrder = (words: Word[]) => words.sort((a, b) => Number(!a.example) - Number(!b.example) || hash(a.id) - hash(b.id))
/** 숫자가 든 표현은 그 문항에서만 쓸모가 있어 뺀다. 예문이 있는 것부터, 늘 같은 순서로 섞어 비슷한 단어가 붙지 않게 한다. */
export function collectWords(sources: readonly WordSource[]): Word[] {
  const out = new Map<string, Word>()
  for (const { texts, items } of sources)
    for (const { en, ko } of items) {
      const id = wordId(en)
      if (/\d/.test(en) || out.get(id)?.example) continue
      out.set(id, { id, en, ko, kind: kindOf(en), example: findExample(en, texts), mine: false })
    }
  return inOrder([...out.values()])
}
/** 단어장 검수 결과. 문항의 어휘는 그대로 두고 단어장에서만 빼거나 고친다. 예문의 표제어 자리는 중괄호로 감싼다. */
export interface WordEdits { drop: Readonly<Record<string, string>>; fix: Readonly<Record<string, { en?: string; ko?: string; ex?: string; exKo?: string }>> }
const marked = (ex: string): Example | null => {
  const [, before, hit, after] = /^(.*)\{(.+)\}(.*)$/.exec(ex) ?? []
  return hit ? { before: before!, hit, after: after! } : null
}
export function withEdits(words: readonly Word[], edits: WordEdits): Word[] {
  const drop = new Set(Object.keys(edits.drop).map(wordId))
  const fix = new Map(Object.entries(edits.fix).map(([en, f]) => [wordId(en), f]))
  return inOrder(words.flatMap((w) => {
    if (drop.has(w.id)) return []
    const f = fix.get(w.id)
    if (!f) return [w]
    const en = f.en ?? w.en
    return [{ ...w, id: wordId(en), en, kind: kindOf(en), ko: f.ko ?? w.ko, ...(f.ex ? { example: marked(f.ex) } : {}), ...(f.exKo ? { exampleKo: f.exKo } : {}) }]
  }))
}
/** 단어장에서 이름이 바뀌거나 빠진 단어의 옛 카드가 갈 곳. 다른 과목 단어장에 그대로 있으면 옮기지 않는다. */
export function movedWords(edits: readonly WordEdits[], left: ReadonlySet<string>): Map<string, string | null> {
  const out = new Map<string, string | null>()
  for (const e of edits) {
    for (const en of Object.keys(e.drop)) if (!left.has(wordId(en)) && !out.has(wordId(en))) out.set(wordId(en), null)
    for (const [en, f] of Object.entries(e.fix)) if (f.en && !left.has(wordId(en))) out.set(wordId(en), wordId(f.en))
  }
  return out
}
/** 뜻풀이를 갖춘 단어를 같은 순서 규칙으로 섞는다. 같은 단어가 문항에도 있으면 뜻풀이를 갖춘 쪽을 쓴다. */
export function withEntries(words: readonly Word[], entries: readonly WordEntry[]): Word[] {
  const full = entries.map((e): Word => ({ id: wordId(e.en), en: e.en, ko: e.ko, kind: 'word', example: findExample(e.en, [e.ex]), mine: false, entry: e }))
  const taken = new Set(full.map((w) => w.id))
  return inOrder([...full, ...words.filter((w) => !taken.has(w.id))])
}
const pickKnown = (w: Word | undefined) => w && { example: w.example, ...(w.ipa ? { ipa: w.ipa } : {}), ...(w.exampleKo ? { exampleKo: w.exampleKo } : {}), ...(w.cuts ? { cuts: w.cuts } : {}), ...(w.exampleCuts ? { exampleCuts: w.exampleCuts } : {}) }
/** ` / `로 끊은 문장을 원래 문장과 끊는 자리(원래 문장에서 빈칸의 위치)로 바꾼다. */
export function readPauses(marked: readonly string[]): Map<string, number[]> {
  return new Map(marked.map((m) => {
    const parts = m.split(' / ')
    return [parts.join(' '), parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join(' ').length)]
  }))
}
/** 발음기호와 예문 해석을 붙인다. 해석은 영어 문장 자체로 찾으므로 예문이 바뀌면 엉뚱한 해석이 붙지 않는다. */
export function withHelp(words: readonly Word[], ipa: Readonly<Record<string, string>>, ko: Readonly<Record<string, string>>, pauses: ReadonlyMap<string, readonly number[]>): Word[] {
  return words.map((w) => {
    const sound = ipa[w.en.toLowerCase()]
    const meaning = w.exampleKo ?? w.entry?.exKo ?? (w.example ? ko[sentenceOf(w.example)] : undefined)
    const cuts = pauses.get(w.en)
    const exampleCuts = w.example ? pauses.get(sentenceOf(w.example)) : undefined
    return { ...w, ...(sound ? { ipa: sound } : {}), ...(meaning ? { exampleKo: meaning } : {}), ...(cuts ? { cuts } : {}), ...(exampleCuts ? { exampleCuts } : {}) }
  })
}
/** 실제 영어에서 자주 쓰이는 말부터 배우게 한다. 같은 묶음 안에서는 원래 섞은 순서를 지킨다. 숙어는 가장 드문 낱말을 기준으로 잰 값이다. */
export function byUse(words: readonly Word[], bands: readonly (readonly string[])[]): Word[] {
  const band = new Map<string, number>(bands.flatMap((keys, i) => keys.map((k) => [`word:${k}`, i] as const)))
  return words.toSorted((a, b) => (band.get(a.id) ?? bands.length) - (band.get(b.id) ?? bands.length))
}
export function withMine(words: readonly Word[], mine: readonly MyWord[]): Word[] {
  const own = mine.map((m) => ({ id: m.id, en: m.en, ko: m.ko, kind: kindOf(m.en), example: null, ...pickKnown(words.find((w) => w.id === m.id)), mine: true }))
  const taken = new Set(own.map((w) => w.id))
  return [...own, ...words.filter((w) => !taken.has(w.id))]
}

export type Step = 'learn' | 'meaning' | 'listen' | 'context' | 'spell' | 'say'
export interface Quiz { word: Word; step: Step }

/** 처음에는 뜻 고르기, 다음에는 듣기, 그 뒤로는 영역에서 실제로 쓰는 방식으로 떠올린다. */
export function stepFor(track: Track, reps: number, hasVoice: boolean): Step {
  if (reps === 0) return 'learn'
  if (reps === 1) return hasVoice ? 'listen' : 'meaning'
  return track === 'teps' ? 'context' : track === 'writing' ? 'spell' : 'say'
}
export function buildSession(track: Track, words: readonly Word[], cards: ReadonlyMap<string, ReviewCard>, options: { now: number; fresh: number; starred: ReadonlySet<string>; hasVoice: boolean }): Quiz[] {
  const due = words.filter((w) => (cards.get(w.id)?.due ?? Infinity) <= options.now).sort((a, b) => cards.get(a.id)!.due - cards.get(b.id)!.due).slice(0, 60)
  const unseen = words.filter((w) => !cards.has(w.id))
  const first = (w: Word) => Number(w.mine || options.starred.has(w.id))
  const fresh = [...unseen].sort((a, b) => first(b) - first(a)).slice(0, Math.max(0, options.fresh))
  return [...due.map((word) => ({ word, step: stepFor(track, cards.get(word.id)!.state.reps, options.hasVoice) })), ...fresh.map((word) => ({ word, step: 'learn' as const }))]
}
/** 방금 배운 것과 틀린 것은 세 문제 뒤에 다시 묻는다. */
export function advance(queue: readonly Quiz[], again: boolean): Quiz[] {
  const [head, ...rest] = queue
  if (!head || !again) return rest
  return [...rest.slice(0, 3), { word: head.word, step: 'meaning' as const }, ...rest.slice(3)]
}

const tokens = (ko: string) => new Set(ko.split(/[^가-힣A-Za-z]+/).filter((t) => t.length > 1))
/** 뜻이 겹치는 단어는 정답이 둘이 될 수 있어 오답 후보에서 뺀다. 자리와 보기를 외워 맞히지 않게 물을 때마다(salt) 섞는다. */
export function choices(word: Word, pool: readonly Word[], salt = ''): Word[] {
  const mine = tokens(word.ko)
  const wrong: Word[] = []
  const start = hash(word.id + salt) % Math.max(1, pool.length)
  for (const kind of [true, false])
    for (let i = 0; i < pool.length && wrong.length < 3; i++) {
      const w = pool[(start + i) % pool.length]!
      if ((w.kind === word.kind) !== kind || w.id === word.id || wrong.some((x) => x.ko === w.ko || x.id === w.id)) continue
      if (w.ko === word.ko || [...tokens(w.ko)].some((t) => mine.has(t))) continue
      wrong.push(w)
    }
  const out = [...wrong]
  out.splice(hash(`${word.id}?${salt}`) % (wrong.length + 1), 0, word)
  return out
}
/** `~ing`처럼 자리만 나타내는 표시는 쓰지 않아도 맞다. */
const spoken = (en: string) => wordKey(en.replace(/(?:~|(?<=\s)-)\S*/g, ' '))
export const spelledRight = (word: Word, typed: string): boolean => spoken(typed) === spoken(word.en)
export const spellHint = (en: string): string => en.replace(/(?<!(?:~|\s-)[A-Za-z]*)[A-Za-z']+/g, (w) => w[0]! + '_'.repeat(w.length - 1))

const KNOWN_DAYS = 21
/** 다음 복습까지 3주 넘게 벌어진 단어를 외운 것으로 센다. */
export const isKnown = (card: ReviewCard | undefined) => (card?.state.scheduled_days ?? 0) >= KNOWN_DAYS
