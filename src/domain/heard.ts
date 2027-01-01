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
const key = (w: string) => w.toLowerCase().replace(/[^a-z0-9]/g, '')
const letters = (ws: readonly string[]) => ws.join('').replace(/([a-z])\1/g, '$1')
const NUMBER = /\d|^(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|(thir|four|fif|six|seven|eigh|nine)teen|(twen|thir|for|fif|six|seven|eigh|nine)ty|hundred|thousand|million|first|second|third|\w+th|percent|dollars?|oclock|am|pm)$/
/** 띄어쓰기, 겹친 글자, 숫자 표기만 다르면 같은 말로 본다. */
const alike = (a: readonly string[], b: readonly string[]) => letters(a) === letters(b) || ((/\d/.test(a.join('')) || /\d/.test(b.join(''))) && [...a, ...b].every((w) => NUMBER.test(w)))

export function mismatches(script: string, words: readonly HeardWord[]): Mismatch[] {
  const want = [...script.matchAll(/\S+/g)].map((m) => ({ start: m.index, end: m.index + m[0].length, key: key(m[0]) })).filter((w) => w.key)
  const got = words.map((w, i) => ({ i, key: key(w.text) })).filter((w) => w.key)
  const out: Mismatch[] = []
  let [a, b, a0, b0] = [0, 0, 0, 0]
  const close = () => {
    const [miss, extra] = [want.slice(a0, a), got.slice(b0, b)]
    if (miss.length + extra.length > 0 && !alike(miss.map((w) => w.key), extra.map((w) => w.key))) {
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
