import { wordDiff } from './diff'
import type { Spot } from './readalong'

/** 기계가 받아 적은 낱말과 그 낱말이 들린 때(초) */
export interface HeardWord { text: string; start: number; end: number }
/** 2초 넘게 이어진 쉼만 센다. 문장 사이의 짧은 쉼은 자연스럽다. */
export const LONG_REST = 2
export const restBefore = (words: readonly HeardWord[], i: number): number => {
  const rest = (words[i]?.start ?? 0) - (words[i - 1]?.end ?? Infinity)
  return rest >= LONG_REST ? rest : 0
}
export const heardText = (words: readonly HeardWord[]): string => words.map((w) => w.text).join(' ')
export const heardFacts = (words: readonly HeardWord[]) => ({
  count: words.filter((w) => key(w.text)).length,
  seconds: Math.round((words.at(-1)?.end ?? 0) - (words[0]?.start ?? 0)),
  rests: words.filter((_, i) => restBefore(words, i) > 0).length,
})
/** 지금 들리는 낱말의 차례. 말하지 않는 동안에는 바로 앞 낱말을 가리키지 않는다. */
export const wordAt = (words: readonly HeardWord[], seconds: number): number => words.findIndex((w) => seconds >= w.start - 0.05 && seconds < w.end + 0.1)

/** 지문과 다르게 들린 한 곳. spot은 지문의 글자 자리(덧붙인 말이면 null), from과 to는 들린 낱말의 차례(빠뜨린 말이면 같다)다. */
export interface Mismatch { spot: Spot | null; from: number; to: number; start: number; end: number }
const key = (w: string) => w.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '')
const range = (words: string, from: number, step = 1) => words.split(' ').map((w, i) => [w, from + i * step] as const)
const VALUE: ReadonlyMap<string, number> = new Map([
  ...range('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen', 0), ...range('twenty thirty forty fifty sixty seventy eighty ninety', 20, 10),
  ...range('first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth', 1), ...range('twentieth thirtieth', 20, 10), ['oh', 0],
])
const SCALE: ReadonlyMap<string, number> = new Map([['hundred', 100], ['thousand', 1000], ['million', 1_000_000]])
const UNIT: ReadonlyMap<string, string> = new Map([['percent', '%'], ['dollar', '$'], ['dollars', '$'], ['am', 'am'], ['pm', 'pm'], ['oclock', '']])
/** 숫자를 말로 적든 숫자로 적든 같은 글자로 바꾼다. four fifteen과 4:15는 415, thirty percent와 30%는 30%다. 숫자가 아닌 말이 섞이면 null이다. */
export function digits(words: readonly string[]): string | null {
  let out = ''
  const units = new Set<string>()
  let now: number | null = null
  const flush = () => { out += now ?? ''; now = null }
  for (const raw of words) {
    const w = key(raw)
    const [, money, written, tail] = /^(\$?)(\d[\d,.:]*)(st|nd|rd|th|%|am|pm)?$/i.exec(raw.replace(/[.,;:?!]+$/, '')) ?? []
    const unit = UNIT.get(w)
    const scale = SCALE.get(w)
    const value = VALUE.get(w)
    if (written) { flush(); units.add(money ?? '').add(/^(%|am|pm)$/i.test(tail ?? '') ? tail!.toLowerCase() : ''); now = Number(written.replace(/:00$/, '').replace(money ? /\.00$|[,:]|\.(?=\d\d$)/g : /[,:]/g, '')); if (/^0\d/.test(written)) out += '0' }
    else if (scale) { const low: number = (now ?? 1) % 1000; now = scale === 100 ? (now ?? 1) - low + low * 100 : (now ?? 1) * scale }
    else if (value !== undefined) {
      const room: number = now === null || now === 0 ? 0 : now % 1000 === 0 ? 1000 : now % 100 === 0 ? 100 : now % 10 === 0 && now % 100 >= 20 ? 10 : 0
      if (value > 0 && value < room) now = now! + value
      else { flush(); now = value }
    } else if (unit !== undefined) units.add(unit)
    else if (w === 'point' && now !== null) { flush(); out += '.' }
    else if (!(w === 'to' && now !== null) && !(w === 'and' && now !== null && now % 100 === 0) && !(w === 'a' && now === null && words.length > 1)) return null
  }
  flush()
  return out ? out + [...units].sort().join('') : null
}
const FULL: readonly (readonly [RegExp, string])[] = [[/^won['’]t$/, 'willnot'], [/^can['’]t$/, 'cannot'], [/n['’]t$/, 'not'], [/['’]re$/, 'are'], [/['’]ll$/, 'will'], [/['’]ve$/, 'have'], [/^i['’]m$/, 'iam'], [/^(it|that|he|she|there|here|what|who|where)['’]s$/, '$1is'], [/^let['’]s$/, 'letus'], [/^dr\.?$/, 'doctor'], [/^mr\.?$/, 'mister'], [/^ok$/, 'okay'], [/^centre$/, 'center'], [/^theatre$/, 'theater']]
const open = (w: string) => { const low = w.toLowerCase().replace(/[.,;:?!"”]+$/, ''); const [from, to] = FULL.find(([r]) => r.test(low)) ?? [/$/, '']; return key(low.replace(from, to)) }
/** 같은 낱말을 수천 번 견주므로 한 번 편 것은 적어 둔다. */
const opened = new Map<string, string>()
const spread = (w: string): string => {
  const out = opened.get(w) ?? open(w)
  if (opened.size > 5000) opened.clear()
  opened.set(w, out)
  return out
}
/** 줄임말을 펴고 문장 부호를 뺀 낱말들 */
export const said = (text: string): string[] => text.split(/[\s–—-]+/).map(spread).filter(Boolean)
/** 띄어쓰기, 줄임말, ll을 l로 적는 철자, 값이 같은 숫자의 표기만 다르면 같은 말로 본다. 다른 겹글자는 meet과 met처럼 다른 말이 된다. */
const alike = (a: readonly string[], b: readonly string[]) => {
  const [x, y] = [a, b].map((ws) => ws.map(spread).join('').replace(/ll/g, 'l'))
  if (x === y) return true
  const n = [...a, ...b].some((w) => /\d/.test(w)) ? digits(a) : null
  return n !== null && n === digits(b)
}
/** It is twenty-five와 It's $25처럼 줄임말과 숫자가 붙어 있으면 나누어 하나씩 견준다. */
function same(a: readonly string[], b: readonly string[]): boolean {
  const dead = new Set<string>()
  const from = (i: number, j: number): boolean => {
    if (dead.has(`${i},${j}`)) return false
    if (alike(a.slice(i), b.slice(j))) return true
    for (let m = i + 1; m < Math.min(a.length, i + 7); m++) for (let n = j + 1; n < Math.min(b.length, j + 7); n++) if (alike(a.slice(i, m), b.slice(j, n)) && from(m, n)) return true
    dead.add(`${i},${j}`)
    return false
  }
  return from(0, 0)
}
const PART = /[^\s\-–—]+/g

export function mismatches(script: string, words: readonly HeardWord[]): Mismatch[] {
  const want = [...script.matchAll(PART)].map((m) => ({ start: m.index, end: m.index + m[0].length, raw: m[0], key: key(m[0]) })).filter((w) => w.key)
  const got = words.flatMap((w, i) => (w.text.match(PART) ?? []).map((raw) => ({ i, raw, key: key(raw) }))).filter((w) => w.key)
  const out: Mismatch[] = []
  let [a, b, a0, b0] = [0, 0, 0, 0]
  const close = () => {
    const [miss, extra] = [want.slice(a0, a), got.slice(b0, b)]
    if (miss.length + extra.length > 0 && !same(miss.map((w) => w.raw), extra.map((w) => w.raw))) {
      const from = extra[0]?.i ?? got[b]?.i ?? words.length
      const to = extra.length ? extra.at(-1)!.i + 1 : from
      const start = extra.length ? words[from]!.start : words[from - 1]?.end ?? 0
      const end = extra.length ? words[to - 1]!.end : words[from]?.start ?? start + 1
      out.push({ spot: miss.length ? { start: miss[0]!.start, end: miss.at(-1)!.end } : null, from, to, start, end })
    }
  }
  for (const part of wordDiff(want.map((w) => w.key).join(' '), got.map((w) => w.key).join(' '))) {
    const n = part.text.split(' ').length
    if (part.kind === 'same') {
      close()
      a += n
      b += n
      a0 = a
      b0 = b
    } else if (part.kind === 'del') a += n
    else b += n
  }
  close()
  return out
}
