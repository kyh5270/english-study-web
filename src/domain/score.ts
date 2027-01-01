import { digits, heardFacts, heardText, mismatches, said, type HeardWord } from './heard'
import { SPEAKING } from './exam-spec'
import type { SpeakingUnit } from './content'
import { sampleText } from './timeline'

/** 점수 한 줄. got은 얻은 점수, why는 그 까닭이다. */
export interface ScoreItem { label: string; got: number; max: number; why: string }
/** 다음에 고칠 것 하나와 그때 쓸 수 있는 문장 */
export interface Tip { text: string; line: string | null }
export interface DeviceScore { items: ScoreItem[]; total: number; max: number; tip: Tip }

/** 시험 시간을 채우는 데 드는 단어 수. 예시 답변에서 쟀고, 짧게 말한 예시도 만점이 되게 낮춰 잡았다. */
const ENOUGH: Record<number, number> = { 15: 24, 30: 50, 60: 110 }
/** where가 있으면 답의 앞이나 끝에서만 찾는다. */
interface Piece { name: string; test: RegExp; tip: string; line: string; where?: 'start' | 'end' }
const OPINION: readonly Piece[] = [
  { name: '입장', test: /\b(i (really |personally |strongly |also |would |still |do |don't |do not |partly |mostly )*(think|believe|agree|disagree|prefer|say|support|feel|choose|want|like|recommend|doubt)|i'd|in my (opinion|view)|from my point of view|as for me|for me|to me|personally|yes|no|my answer|if i had to)\b/i, tip: '첫 문장에서 내 입장을 먼저 말한다.', line: 'I think it is a good idea, and I have two reasons.', where: 'start' },
  { name: '이유', test: /\b(first|firstly|first of all|one reason|main \w+|one (problem|benefit|advantage)|biggest reason|to begin with|to start with|for one thing|because|since|mainly|that's why|so that|the reason)\b/i, tip: '입장 바로 뒤에 첫째 이유를 말한다.', line: 'The main reason is that it saves a lot of time.' },
  { name: '둘째 이유', test: /\b(second|secondly|another|also|in addition|on top of that|besides|next|what's more|moreover|furthermore|plus|the other|finally|as well|too)\b/i, tip: '둘째 이유를 하나 더 붙인다.', line: 'Another reason is that it costs less.' },
  { name: '예', test: /\b(for example|for instance|when i|when my|if i|last (year|month|week|summer|winter|spring|fall)|in my (case|office|company|experience|team|old|last|first|neighborhood|family)|at my|my (own )?(friend|brother|sister|cousin|coworker|colleague|mother|father|parents|boss|manager|team|uncle|aunt|neighbor|wife|husband|company|office|nephew|niece|roommate|old|first|last|former)|once|used to|such as|ago|imagine|let's say|one of my|recently|these days|i (was|had|worked|tried|saw|took|started|learned|went))\b/i, tip: '이유 뒤에 내가 겪은 일을 한 문장 붙인다.', line: 'For example, when I started my job, this helped me a lot.' },
  { name: '마무리', test: /\b(overall|that's why|that is why|for (these|those|both|all these) (two )?reasons|so|in short|therefore|in conclusion|all in all|in general|in the end|to sum up|as a result|all things considered|of course|however|even so|still|but|that said|having said that|should|i (think|believe|prefer|would|agree|support)|i'd)\b/i, tip: '끝에 입장을 한 번 더 말하고 끝낸다.', line: 'Overall, I think it is the better choice.', where: 'end' },
]
const PICTURE: readonly Piece[] = [
  { name: '장소', test: /\b(this (is|looks|picture|photo|image|shows|scene|must|seems|appears)|the (picture|photo|image|scene|setting|place)|(picture|photo) (was|of)|taken (in|at)|i (can )?see (here )?(is )?(a|an|the)|we('re| are) (looking|in|at)|here (is|we)|it looks like|what i see)\b/i, tip: '첫 문장에서 어디인지 말한다.', line: 'This picture was taken in a cafe.' },
  { name: '사람의 행동', test: /\b(is|are|he's|she's|they're|was|were|one|who|and|both|man|woman|people)\s+(\w+\s+){0,2}?\w{2,}ing\b/i, tip: '가운데 사람이 무엇을 하는지 말한다.', line: 'In the middle, a man is talking on the phone.' },
  { name: '위치', test: /\b(in the (middle|center|centre|background|front|foreground|back|corner|distance)|on the (left|right|other side|wall|table|counter|floor|ground|shelf|shelves|desk|top|sand|grass)|on (one|either|both|each|her|his|their) |to the (left|right)|behind|in front of|next to|beside|near|nearby|between|above|under|around|across|at the (back|front|top|bottom|table|counter|end)|against|along|over (the|there|by)|by the|outside|inside|from the)\b/i, tip: '어디에 있는지를 붙여 말한다.', line: 'On the left, there is a small table.' },
  { name: '다른 것 하나 더', test: /\b(there (is|are|'s)|there's|i can (also )?(see|spot|notice)|i (also )?(see|notice)|also|another|other|others|some|a few|several|many|two|three|various|you can see)\b/i, tip: '뒤나 옆에 보이는 것을 하나 더 말한다.', line: 'I can also see some plants in the background.' },
  { name: '느낌', test: /\b(seems?|looks?|looking|probably|maybe|perhaps|must|might|may|could be|appears?|appear to|feels?|i (think|guess|suppose|imagine|believe)|overall|it's (a|quite|very)|atmosphere|mood)\b/i, tip: '마지막에 분위기나 짐작을 한 문장 말한다.', line: 'They seem to be having a good time.' },
]
const MORE = /[.?!]\s+\w+(\W+\w+){3,}|\b(because|so|since|when|whenever|if|after|before|but|and|especially|usually|mostly|sometimes|also|right|while|until|then|which|that|about|around|except|mainly|as|or|unless|although|though|for|with)\b/i
/** 짧은 답은 답하고 한마디 덧붙였는지, 30초 답은 까닭과 덧붙인 말까지 본다. */
const SHORT: readonly Piece[] = [
  { name: '답', test: /\w+(\W+\w+){4,}/, tip: '물은 것에 온전한 문장으로 답한다.', line: 'I usually do it about twice a week.' },
  { name: '덧붙인 말', test: MORE, tip: '답한 뒤 때나 까닭을 한마디 붙인다.', line: 'I usually do it on weekends because I have more time.' },
]
const LONG: readonly Piece[] = [
  { name: '답', test: /\w+(\W+\w+){2,}/, tip: '첫 문장에서 바로 답한다.', line: 'Yes, I think I would.' },
  { name: '까닭', test: /\b(because|since|so|the (main|biggest|best|first|only|real|other) (\w+ )?(reason|part|thing|advantage|problem|point)|that's|that way|reason|it (would|will|saves|helps|makes|'s|is|can)|they (would|save|help|make|can)|which|first|this (would|way))\b/i, tip: '답 바로 뒤에 까닭을 말한다.', line: 'The main reason is that it saves time.' },
  { name: '덧붙인 말', test: /\b(also|however|but|if|for example|for instance|when|on the other hand|another|besides|in addition|as long as|especially|such as|although|though|second|even|then|plus|too|on top of)\b/i, tip: '예나 조건을 한 문장 더 붙인다.', line: 'However, if it cost too much, I would not use it.' },
]

const ratio = (a: number, b: number) => Math.min(1, b ? a / b : 1)
const sentences = (text: string) => text.match(/[^.?!]+[.?!]*/g)?.map((s) => s.trim()).filter(Boolean) ?? []
const total = (items: readonly ScoreItem[]) => ({ total: items.reduce((s, i) => s + i.got, 0), max: items.reduce((s, i) => s + i.max, 0) })

/** 정보 활용에서 꼭 나와야 할 숫자와 이름. 예시 답변에서 뽑아 들린 말과 견준다. */
const PLAIN = new Set('I Sure Actually Yes No There First Then The It You She He They We Please Also Your Her His Two One Both Next After Finally In On At From This That Since Before Our Our Sorry Let Just And But So If Not Lunch Right Second Only According Unfortunately Ms Mr Dr Mrs'.split(' '))
export function facts(sample: string): string[] {
  const out: string[] = []
  let run: string[] = []
  const end = () => { if (run.length) out.push(run.join(' ')); run = [] }
  const words = sample.replace(/\b(Ms|Mr|Dr|Mrs)\./g, '$1').split(/\s+/)
  words.forEach((raw, i) => {
    const w = raw.replace(/[^A-Za-z0-9'’&-]/g, '')
    const first = i === 0 || /[.?!]$/.test(words[i - 1]!)
    const month = /^(January|February|March|April|May|June|July|August|September|October|November|December)$/.test(words[i - 1] ?? '')
    const number = (month || !/^(a|to|and|oh|first|second|one|point|am|pm|dollars?|percent)$/i.test(w)) && digits(w.split('-')) !== null
    const lead = /^one$/i.test(w) && digits((words[i + 1] ?? '').replace(/[.,?!]/g, '').split('-')) !== null && !/^(a|and|to|point)$/i.test(words[i + 1] ?? '')
    const joins = /^and$/i.test(w) && /^hundred$/i.test(run.at(-1) ?? '') && digits((words[i + 1] ?? '').replace(/[.,?!]/g, '').split('-')) !== null
    if (joins) { run.push(w); return }
    const name = /^[A-Z]/.test(w) && !(first && PLAIN.has(w)) && !PLAIN.has(w) && !(first && !/^[A-Z]/.test(words[i + 1] ?? ''))
    if (!number && !name && !lead) { end(); return }
    if (run.length && (number || lead) !== (digits(run[0]!.split('-')) !== null)) end()
    run.push(w)
    if (/[.,?!]$/.test(raw)) end()
  })
  end()
  return [...new Set(out)]
}

function amount(count: number, seconds: number, need: number): ScoreItem {
  const got = Math.round(20 * ratio(count, need))
  return { label: '분량', got, max: 20, why: `${seconds}초 동안 ${count}단어를 말했다.${got < 20 ? ` 이 문제는 ${need}단어쯤이면 넉넉하다.` : ' 충분하다.'}` }
}
function flow(words: readonly HeardWord[], filled: number): ScoreItem {
  const { rests } = heardFacts(words)
  const late = Math.round(words[0]?.start ?? 0)
  const slow = late >= 4
  const clean = Math.max(0, 20 - 3 * (rests + (slow ? 1 : 0)))
  /** 몇 마디만 하면 쉴 일도 없다. 짧은 답에 만점을 주지 않는다. */
  const cap = Math.round(20 * Math.min(1, filled * 1.25))
  const why = [rests ? `2초 넘게 쉰 곳이 ${rests}번이다.` : '2초 넘게 쉰 곳이 없다.', slow ? `첫말까지 ${late}초 걸렸다.` : '', cap < clean ? '말이 짧아 다 매기지 않았다.' : ''].filter(Boolean).join(' ')
  return { label: '흐름', got: Math.min(clean, cap), max: 20, why }
}
function shape(pieces: readonly Piece[], text: string): { item: ScoreItem; missing: Piece[] } {
  const all = text.split(/\s+/)
  const part = (p: Piece) => (p.where === 'start' ? all.slice(0, 30).join(' ') : p.where === 'end' ? (all.length < 60 ? '' : all.slice(-35).join(' ')) : text)
  const has = pieces.filter((p) => p.test.test(part(p)))
  const missing = pieces.filter((p) => !has.includes(p))
  const names = (ps: readonly Piece[]) => ps.map((p) => p.name).join(', ')
  return { missing, item: { label: '짜임', got: Math.round((20 * has.length) / pieces.length), max: 20, why: [has.length ? `찾은 것: ${names(has)}.` : '', missing.length ? `못 찾은 것: ${names(missing)}.` : ''].filter(Boolean).join(' ') } }
}
/** 예시 답변에 같은 몫을 하는 문장이 있으면 그 문장을 보여 준다. 이 문제에 바로 쓸 수 있다. */
const lineFor = (p: Piece, sample: string) => (p.name === '마무리' ? sentences(sample).reverse() : sentences(sample)).find((s) => p.test.test(s) && s.split(' ').length <= 22) ?? p.line

/** 기기 안에서 잰 것만으로 매기는 점수. text는 사람이 잘못 적힌 곳을 고친 글이다. */
export function deviceScore(unit: SpeakingUnit, question: number, words: readonly HeardWord[], text = heardText(words)): DeviceScore {
  const room = SPEAKING[unit.part].answers[question] ?? 30
  const { count, seconds } = heardFacts(words)
  const sample = sampleText(unit, question)
  if (unit.part === 'read') {
    const all = said(unit.text).length
    const off = mismatches(unit.text, words)
    const missed = off.reduce((s, m) => s + (m.spot ? said(unit.text.slice(m.spot.start, m.spot.end)).length : 1), 0)
    const same = Math.max(0, 1 - missed / all)
    const lost = off.at(-1)?.spot
    const reached = lost && lost.end >= unit.text.trimEnd().length && off.at(-1)!.from === off.at(-1)!.to ? said(unit.text.slice(0, lost.start)).length / all : words.length ? 1 : 0
    const items: ScoreItem[] = [
      { label: '지문 그대로', got: Math.round(60 * same), max: 60, why: off.length ? `${all}단어 가운데 ${Math.min(all, missed)}단어가 다르게 들렸다.` : '다르게 들린 곳이 없다.' },
      flow(words, ratio(count, all)),
      { label: '끝까지', got: Math.round(20 * reached), max: 20, why: reached === 1 ? '마지막 문장까지 들렸다.' : '마지막 부분이 들리지 않았다.' },
    ]
    const tip: Tip = reached < 1 ? { text: '조금 서둘러 마지막 문장까지 읽는다.', line: sentences(unit.text).at(-1) ?? null }
      : off.length ? { text: '다르게 들린 곳을 눌러 내 목소리와 예시를 이어 듣고, 그 문장만 세 번 읽는다.', line: null }
      : items[1]!.got < 20 ? { text: '쉼표와 마침표에서만 짧게 쉰다.', line: null }
      : { text: '지문을 잘 읽었다. 다음에는 뜻을 전할 말에 힘을 준다.', line: null }
    return { items, ...total(items), tip }
  }
  const need = Math.min(ENOUGH[room] ?? 50, Math.round(said(sample).length * 0.85))
  const size = amount(count, seconds, need)
  const run = flow(words, ratio(count, need))
  const key = unit.part === 'info' ? facts(sample) : []
  if (key.length) {
    const heard = key.filter((f) => hasFact(f, text))
    const gone = key.filter((f) => !heard.includes(f))
    const items = [size, run, { label: '표의 사실', got: Math.round((20 * heard.length) / key.length), max: 20, why: gone.length ? `들리지 않은 것: ${gone.slice(0, 4).join(', ')}${gone.length > 4 ? ` 말고도 ${gone.length - 4}개` : ''}.` : '필요한 숫자와 이름이 모두 들렸다.' }]
    return { items, ...total(items), tip: gone.length ? { text: '답에 꼭 들어갈 숫자와 이름부터 말한다.', line: sentences(sample).find((s) => s.includes(gone[0]!)) ?? null } : next(size, run) }
  }
  const pieces = unit.part === 'opinion' ? OPINION : unit.part === 'picture' ? PICTURE : unit.part === 'respond' && room >= 30 ? LONG : SHORT
  const { item, missing } = shape(pieces, text)
  const items = [size, run, item]
  return { items, ...total(items), tip: missing[0] ? { text: missing[0].tip, line: lineFor(missing[0], sample) } : next(size, run) }
}
const next = (size: ScoreItem, run: ScoreItem): Tip =>
  size.got < 16 ? { text: '한 문장만 더 말한다. 방금 한 말의 까닭이나 예를 붙인다.', line: null }
  : run.got < 17 ? { text: '막히면 멈추지 말고 이 말로 시간을 번다.', line: 'Let me think about that for a second.' }
  : { text: '잴 수 있는 것은 잘 채웠다. 내용과 문법은 AI 피드백으로 본다.', line: null }
/** 숫자는 표기가 달라도 값이 같으면, 이름은 글자가 같으면 들린 것으로 본다. */
export function hasFact(fact: string, text: string): boolean {
  const want = fact.split(/[\s-]+/)
  const got = text.replace(/(\d)([A-Z])\b/g, '$1 $2').split(/[\s–—-]+/).filter(Boolean)
  return got.some((_, i) => [want.length, want.length - 1, want.length + 1, 1, 2].some((n) => n > 0 && i + n <= got.length && same(want, got.slice(i, i + n))))
}
/** 이름은 한 글자쯤 달리 적혀도 기계가 잘못 들은 것으로 본다. */
const near = (a: string, b: string) => {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  return [[1, 1], [1, 0], [0, 1]].some(([m, n]) => a.slice(i + m!) === b.slice(i + n!)) || (a.length === b.length && a.slice(i + 2) === b.slice(i + 2) && a[i] === b[i + 1] && a[i + 1] === b[i])
}
const letters = (ws: readonly string[]) => said(ws.join(' ')).join('')
const same = (a: readonly string[], b: readonly string[]) => {
  const [x, y] = [letters(a), letters(b)]
  if (x === y || (digits(a) === null && x.length >= 5 && near(x, y))) return true
  const n = digits(a)
  return n !== null && n.replace(/\D/g, '') === digits(b)?.replace(/\D/g, '')
}
/** 고쳐 준 말을 이번 답에서 썼는가. 바뀐 낱말이 모두 들리고 나머지도 거의 같아야 쓴 것으로 본다. */
export function used(original: string, better: string, text: string): boolean {
  const want = said(better)
  const got = said(text)
  if (!want.length) return false
  const before = new Set(said(original))
  const changed = want.filter((w) => !before.has(w))
  if (!changed.length) return ` ${got.join(' ')} `.includes(` ${want.join(' ')} `)
  return got.some((_, i) => {
    const near = got.slice(i, i + want.length + 2)
    return changed.every((w) => near.includes(w)) && want.filter((w) => near.includes(w)).length >= want.length * 0.8
  })
}
