import { expect, it } from 'vitest'
import { heardFacts, mismatches, restBefore, wordAt, type HeardWord } from '../src/domain/heard'
import { partOf, wordTimes } from '../src/domain/readalong'

const say = (text: string): HeardWord[] => text.split(' ').map((t, i) => ({ text: t, start: i, end: i + 0.8 }))
const found = (script: string, heard: string) => mismatches(script, say(heard)).map((m) => [m.spot && script.slice(m.spot.start, m.spot.end), say(heard).slice(m.from, m.to).map((w) => w.text).join(' ')])

it('지문과 다르게 들린 곳만 집어낸다', () => {
  expect(found('Our garden center sells fresh herbs.', 'Our guard and center sells fresh hubs.')).toEqual([['garden', 'guard and'], ['herbs.', 'hubs.']])
  expect(found('Please visit the help desk.', 'Please visit help desk.')).toEqual([['the', '']])
  expect(found('Please visit us.', 'Please uh visit us.')).toEqual([[null, 'uh']])
  expect(found('Thank you.', 'Thank')).toEqual([['you.', '']])
})
it('빠뜨린 말은 앞뒤 낱말 사이에서 들려준다', () => {
  expect(mismatches('Please visit the help desk.', say('Please visit help desk.'))[0]).toMatchObject({ start: 1.8, end: 2, from: 2, to: 2 })
})
it('띄어쓰기, 문장 부호, 철자와 숫자 표기가 다른 것은 틀렸다고 하지 않는다', () => {
  expect(found('Visit Clear View Optical — save thirty percent, until August tenth!', 'visit ClearView Optical, save 30% until August 10.')).toEqual([])
  expect(found('It was cancelled.', 'It was canceled.')).toEqual([])
})
it('숫자가 아닌 말이 숫자로 들리면 집어낸다', () => {
  expect(found('We went for lunch.', 'We went 4 lunch.')).toEqual([['for', '4']])
})
it('2초 넘게 쉰 곳을 세고, 지금 들리는 낱말을 찾는다', () => {
  const words: HeardWord[] = [{ text: 'I', start: 0.5, end: 0.7 }, { text: 'agree.', start: 0.8, end: 1.2 }, { text: 'First', start: 3.6, end: 4 }]
  expect(words.map((_, i) => restBefore(words, i) > 0)).toEqual([false, false, true])
  expect(heardFacts(words)).toEqual({ count: 3, seconds: 4, rests: 1 })
  expect([wordAt(words, 0.6), wordAt(words, 2.5), wordAt(words, 3.7)]).toEqual([0, -1, 2])
})
it('긴 글의 한 부분이 읽히는 때를 어림한다', () => {
  const text = 'One two three four.'
  const words = wordTimes(text)
  expect(partOf(words, { start: 4, end: 7 })).toEqual([words[1]!.at, words[2]!.at])
  expect(partOf(words, { start: 14, end: 19 })).toEqual([words[3]!.at, 1])
})
