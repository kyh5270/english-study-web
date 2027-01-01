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
it('줄임말과 숫자 표기는 값이 같을 때만 같은 말로 본다', () => {
  for (const [script, heard] of [['If you are new', "If you're new"], ['Call at four fifteen.', 'Call at 4:15.'], ['Room two eighteen', 'Room 218'], ['It is twenty-five dollars.', "It's $25."], ['at nine o’clock sharp', 'at 9 sharp'], ['until twelve today', 'until 12:00 today'], ['about one thousand five hundred people', 'about 1,500 people'], ['one hundred and fifty seats', '150 seats'], ['May twenty-first', 'May 21st'], ['line oh five', 'line 05'], ['a hundred books', '100 books'], ['the café opens', 'the cafe opens'], ['the town center', 'the town centre'], ['open nine to six daily', 'open 9-6 daily'], ['save thirty percent today', 'save 30% today'], ['only five dollars each', 'only $5.00 each'], ['just four fifty each, four dollars', 'just four fifty each, $4'], ['about one point five miles', 'about 1.5 miles'], ['at ten a.m. sharp', 'at 10am sharp']] as const)
    expect(found(script, heard), script).toEqual([])
  for (const [script, heard, want, got] of [['in thirty minutes', 'in 13 minutes', 'thirty', '13'], ['at four fifteen today', 'at 4:50 today', 'four fifteen', '4:50'], ['Gate Twelve', 'Gate 20', 'Twelve', '20'], ['the first floor', 'the 4th floor', 'first', '4th'], ['fifteen years', '50 years', 'fifteen', '50'], ['save thirty percent today', 'save $30 today', 'thirty percent', '$30'], ['fifteen million people', '1.5 million people', 'fifteen', '1.5'], ['twenty-five dollars', '$2.5', 'twenty-five dollars', '$2.5'], ['thirty-five miles', '3.5 miles', 'thirty-five', '3.5'], ['I have two', 'I have 2 with', 'two', '2 with'], ['We meet soon', 'We met son', 'meet soon', 'met son'], ['for dessert', 'for desert', 'dessert', 'desert']] as const)
    expect(found(script, heard), script).toEqual([[want, got]])
})
it('긴 숫자 나열도 바로 끝난다', () => {
  const began = performance.now()
  expect(found('one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty', '1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 99').length).toBeGreaterThan(0)
  expect(performance.now() - began).toBeLessThan(1000)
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
