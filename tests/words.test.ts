import { expect, it } from 'vitest'
import { loadWords } from '../src/data/words'
import { advance, buildSession, choices, findExample, spelledRight, spellHint, stepFor, wordId, type Word } from '../src/domain/words'
import { newCard } from '../src/domain/srs'

const word = (en: string, ko: string): Word => ({ id: wordId(en), en, ko, kind: 'word', example: null, mine: false })

it('예문은 활용형까지 찾고, 다른 단어의 일부는 찾지 않는다', () => {
  expect(findExample('ratify', ['They met. The senate ratified the treaty.'])).toEqual({ before: 'The senate ', hit: 'ratified', after: ' the treaty.' })
  expect(findExample('take care of', ['She takes care of two dogs.'])?.hit).toBe('takes care of')
  expect(findExample('port', ['A large portion was lost.'])).toBeNull()
})
it('표기가 달라도 같은 카드를 쓰고, 철자는 문장 부호를 따지지 않는다', () => {
  expect(wordId('That’s a shame.')).toBe(wordId("that's a shame"))
  expect(spelledRight(word('We are due.', ''), 'we are  due')).toBe(true)
  expect(spelledRight(word('due', ''), 'do')).toBe(false)
  expect(spelledRight(word('look forward to ~ing', ''), 'look forward to')).toBe(true)
  expect(spellHint('low-income')).toBe('l__-i_____')
  expect(spellHint('avoid ~ing')).toBe('a____ ~ing')
  expect(spellHint("It's due.")).toBe('I___ d__.')
})
it('복습을 먼저, 내 단어와 별표를 새 단어의 앞에 둔다', () => {
  const list = [word('a', '가'), word('b', '나'), word('c', '다')]
  const card = { ...newCard({ id: wordId('c'), source: 'teps', front: '', back: '', note: '' }, new Date(0)), due: 5 }
  card.state = { ...card.state, reps: 2 }
  const queue = buildSession('teps', list, new Map([[card.id, card]]), { now: 10, fresh: 1, starred: new Set([wordId('b')]), hasVoice: true })
  expect(queue.map((q) => [q.word.en, q.step])).toEqual([['c', 'context'], ['b', 'learn']])
  expect(advance(queue, true).map((q) => [q.word.en, q.step])).toEqual([['b', 'learn'], ['c', 'meaning']])
  expect([stepFor('writing', 1, true), stepFor('writing', 2, true), stepFor('talk', 3, true), stepFor('talk', 1, false)]).toEqual(['listen', 'spell', 'say', 'meaning'])
})
it.each(['talk', 'writing', 'speaking', 'teps'] as const)('%s 단어마다 뜻이 겹치지 않는 보기 네 개를 만든다', async (track) => {
  const words = await loadWords(track)
  expect(words.length).toBeGreaterThan(300)
  expect(new Set(words.map((w) => w.id)).size).toBe(words.length)
  for (const w of words) {
    const list = choices(w, words)
    expect(list).toHaveLength(4)
    expect(list.filter((x) => x.id === w.id)).toHaveLength(1)
    expect(new Set(list.map((x) => x.ko)).size).toBe(4)
  }
  const places = new Set(Array.from({ length: 20 }, (_, i) => choices(words[0]!, words, String(i)).findIndex((x) => x.id === words[0]!.id)))
  expect(places.size).toBe(4)
})

it.each(['talk', 'writing', 'speaking', 'teps'] as const)('%s: 모든 예문에 해석이, 모든 단어와 숙어에 발음기호가 있다', async (track) => {
  const words = await loadWords(track)
  expect(words.filter((w) => w.example && !/[가-힣]/.test(w.exampleKo ?? '')).map((w) => w.example)).toEqual([])
  expect(words.filter((w) => !w.ipa).map((w) => w.en)).toEqual([])
  expect(words.filter((w) => w.ipa && /[^a-zæɑɪʊʌəɜɔðθŋʃʒɡː ˈˌ…]/.test(w.ipa)).map((w) => `${w.en} ${w.ipa}`)).toEqual([])
  expect(words.filter((w) => w.example && /\b(?:Mr|Mrs|Ms|Dr)\.$/.test(w.example.before + w.example.hit + w.example.after)).map((w) => w.en)).toEqual([])
})
