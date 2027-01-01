export interface Spot { start: number; end: number }
interface Word extends Spot { at: number }

/** 녹음 파일 앞뒤에 늘 있는 조용한 틈(초) */
const LEAD = 0.09
const TAIL = 0.15

/** 낱말마다 시작하는 때를 0~1로 어림한다. 글자가 많을수록, 쉼표와 마침표 뒤일수록 길게 잡는다. 받아쓰기로 재면 보통 0.1초 안에서 맞는다. */
export function wordTimes(text: string, cuts: readonly number[] = []): Word[] {
  const found = [...text.matchAll(/\S+/g)]
  let sum = 0
  const starts = found.map((m, i) => {
    const w = m[0]
    const at = sum
    const rest = i === found.length - 1 ? 0 : /[.?!]["”]?$/.test(w) ? 7 : /[,;:]["”]?$/.test(w) || cuts.includes(m.index + w.length) ? 5 : 0
    sum += w.replace(/[^A-Za-z0-9']/g, '').length + 1.5 + rest
    return at
  })
  return found.map((m, i) => ({ start: m.index, end: m.index + m[0].length, at: (starts[i] ?? 0) / sum }))
}
export function spotAt(words: readonly Word[], seconds: number, duration: number): Spot | null {
  const at = (seconds - LEAD) / (duration - LEAD - TAIL)
  if (!(at >= 0 && at <= 1)) return null
  const word = words.findLast((w) => w.at <= at)
  return word ? { start: word.start, end: word.end } : null
}
/** 기기 음성은 실제로 읽는 글에서의 글자 자리를 알려 준다. 몇 번째 낱말인지 세어 화면 글의 자리로 바꾼다. */
export function spotOfChar(words: readonly Word[], said: string, index: number): Spot | null {
  const nth = [...said.slice(0, index).matchAll(/\S+/g)].length
  const word = words[nth]
  return word ? { start: word.start, end: word.end } : null
}
/** 글의 한 부분을 읽는 때를 0~1로 어림한다. */
export function partOf(words: readonly Word[], part: Spot): [number, number] {
  return [words.findLast((w) => w.start <= part.start)?.at ?? 0, words.find((w) => w.start >= part.end)?.at ?? 1]
}
