import { expect, it } from 'vitest'
import { spotAt, spotOfChar, wordTimes } from '../src/domain/readalong'

const text = 'I looked everywhere, and eventually found my keys.'
const words = wordTimes(text)
const read = (s: { start: number; end: number } | null) => s && text.slice(s.start, s.end)

it('녹음을 따라 첫 낱말부터 끝 낱말까지 차례로 짚는다', () => {
  const seen = Array.from({ length: 300 }, (_, i) => read(spotAt(words, i / 100, 3))).filter((w) => w !== null)
  expect([...new Set(seen)]).toEqual(text.split(' '))
  expect(seen[0]).toBe('I')
  expect(read(spotAt(words, 0, 3))).toBeNull()
  expect(read(spotAt(words, 1, NaN))).toBeNull()
})
it('기기 음성이 알려 주는 글자 자리를 화면 글의 낱말로 바꾼다', () => {
  expect(read(spotOfChar(words, text, 0))).toBe('I')
  expect(read(spotOfChar(words, text, text.indexOf('eventually')))).toBe('eventually')
})
