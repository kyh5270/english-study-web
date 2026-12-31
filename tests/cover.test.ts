import { describe, expect, it } from 'vitest'
import { answerRight, addSeen, byNeed, counts, meaningRight, nextRound, seenOn, shuffled, wrongWords, type CoverWord } from '../src/domain/cover'
import { newCard, type ReviewCard } from '../src/domain/srs'
import type { Word } from '../src/domain/words'

const word = (en: string, more: Partial<Word> = {}): Word => ({ id: `word:${en}`, en, ko: '뜻', kind: 'word', example: null, mine: false, ...more })
const row = (en: string, more?: Partial<Word>): CoverWord => ({ word: word(en, more), track: 'teps' })
const card = (en: string, due: number, days = 0): ReviewCard => { const c = newCard({ id: `word:${en}`, source: 'teps', front: en, back: '', note: '' }, new Date(0)); return { ...c, due, state: { ...c.state, scheduled_days: days } } }
const names = (list: readonly CoverWord[]) => list.map((x) => x.word.en)

describe('가리고 맞히기 단어 고르기', () => {
  it('오래 밀린 복습, 외우는 중, 직접 고른 것, 새 단어, 외운 것 순으로 낸다', () => {
    const list = ['new', 'known', 'star', 'learning', 'late', 'later'].map((en) => row(en)).concat(row('mine', { mine: true }))
    const cards = new Map([card('known', 900, 60), card('learning', 200), card('late', 90), card('later', 10)].map((c) => [c.id, c]))
    expect(names(byNeed(list, cards, new Set(['word:star']), 100))).toEqual(['later', 'late', 'learning', 'star', 'mine', 'new', 'known'])
  })
  it('섞어도 빠지거나 겹치지 않는다', () => {
    const list = Array.from({ length: 50 }, (_, i) => i)
    const mixed = shuffled(list, () => 0.3)
    expect(mixed).not.toEqual(list)
    expect([...mixed].sort((a, b) => a - b)).toEqual(list)
  })
  it('오늘 본 것은 빼고, 모두 봤으면 처음부터 다시 낸다', () => {
    const list = [row('a'), row('b')]
    const one = addSeen(seenOn('2027-01-01', undefined), ['word:a', 'word:z'])
    expect(names(nextRound(list, one).rest)).toEqual(['b'])
    const again = nextRound(list, addSeen(one, ['word:b']))
    expect(names(again.rest)).toEqual(['a', 'b'])
    expect(again.seen).toEqual({ day: '2027-01-01', round: ['word:z'], known: ['word:a', 'word:z', 'word:b'], missed: [] })
    const wrong = addSeen(one, ['word:b'], ['word:b'])
    expect([counts(wrong, 'word:a', true), counts(wrong, 'word:a', false), counts(wrong, 'word:b', false), counts(wrong, 'word:c', true)]).toEqual([false, true, false, true])
    expect(seenOn('2027-01-02', again.seen).known, '날이 바뀌면 다시 센다').toEqual([])
  })
})

describe('직접 쓴 답 확인', () => {
  it('뜻은 여러 개 가운데 하나만 맞아도 되고, 물결표와 괄호와 띄어쓰기는 따지지 않는다', () => {
    for (const typed of ['갑작스럽게', '촉박하게', '촉박하게, 갑작스럽게']) expect(meaningRight('갑작스럽게, 촉박하게', typed)).toBe(true)
    expect(meaningRight('~을 조건으로', '조건으로')).toBe(true)
    expect(meaningRight('(손상에서) 건져 내다', '건져내다')).toBe(true)
    expect(meaningRight('마지못해 하는', '하는')).toBe(false)
    expect(meaningRight('뜻', '')).toBe(false)
  })
  it('영어는 철자를 본다', () => {
    expect(answerRight(word('look into'), 'en', 'Look into')).toBe(true)
    expect(answerRight(word('look into'), 'en', 'look in to')).toBe(false)
  })
  it('어긋난 낱말만 짚는다', () => {
    expect(wrongWords('have second thoughts', 'have second toughts').map((w) => w.wrong)).toEqual([false, false, true])
    expect(wrongWords('on and on', 'on on on').map((w) => w.wrong)).toEqual([false, false, true])
  })
})
