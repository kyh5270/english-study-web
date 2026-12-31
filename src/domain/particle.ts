/** 받침이 있으면 을, 없으면 를을 붙인다. */
export function eul(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  return `${word}${code >= 0 && code < 11172 && code % 28 > 0 ? '을' : '를'}`
}
