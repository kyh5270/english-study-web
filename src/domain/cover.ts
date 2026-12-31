import type { Track } from './progress'
import type { ReviewCard } from './srs'
import { isKnown, spelledRight, wordKey, type Word } from './words'

export interface CoverWord { word: Word; track: Track }
export const ROUND = 10
export type Filter = 'all' | 'word' | 'idiom' | 'weak' | 'star' | 'mine'

export function inFilter(word: Word, filter: Filter, card: ReviewCard | undefined, starred: boolean): boolean {
  if (filter === 'word' || filter === 'idiom') return word.kind === filter
  if (filter === 'star') return starred
  if (filter === 'mine') return word.mine
  return filter !== 'weak' || (card !== undefined && !isKnown(card))
}
/** 복습할 때가 된 것, 외우는 중인 것, 직접 고른 것, 새 단어, 아직 복습할 때가 아닌 외운 것 순이다. */
export function byNeed(list: readonly CoverWord[], cards: ReadonlyMap<string, ReviewCard>, stars: ReadonlySet<string>, now: number): CoverWord[] {
  const rank = ({ word }: CoverWord) => {
    const card = cards.get(word.id)
    if (card) return card.due <= now ? 0 : isKnown(card) ? 4 : 1
    return word.mine || stars.has(word.id) ? 2 : 3
  }
  return list.map((x) => ({ x, r: rank(x), due: cards.get(x.word.id)?.due ?? 0 })).sort((a, b) => a.r - b.r || a.due - b.due).map(({ x }) => x)
}
export function shuffled<T>(list: readonly T[], random: () => number = Math.random): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}
/** 오늘 이미 본 단어는 뺀다. 모두 봤으면 처음부터 다시 돈다. */
export function unseen(list: readonly CoverWord[], seen: ReadonlySet<string>): CoverWord[] {
  const rest = list.filter(({ word }) => !seen.has(word.id))
  return rest.length > 0 ? rest : [...list]
}

/** 자리 표시(~)와 그 뒤 조사, 괄호 속 설명, 띄어쓰기와 문장 부호는 달라도 같은 뜻이다. */
const senses = (ko: string) => ko.replace(/\([^)]*\)/g, ' ').split(/[,;/·]/).map((s) => s.replace(/~\s*(?:에게서|에게|에서|으로|을|를|이|가|은|는|에|의|와|과|로)?(?=\s|$)/g, '').replace(/[^가-힣A-Za-z0-9]/g, '').toLowerCase()).filter(Boolean)
export function meaningRight(ko: string, typed: string): boolean {
  const right = senses(ko)
  return senses(typed).some((s) => right.includes(s))
}
export const answerRight = (word: Word, side: 'ko' | 'en', typed: string): boolean => (side === 'en' ? spelledRight(word, typed) : meaningRight(word.ko, typed))
/** 내가 쓴 낱말마다 정답에 있는지 본다. 순서대로 맞춰 보고, 어긋난 낱말만 밑줄을 긋는다. */
export function wrongWords(answer: string, typed: string): { text: string; wrong: boolean }[] {
  const left = wordKey(answer).split(' ')
  return typed.trim().split(/\s+/).map((text) => {
    const at = left.indexOf(wordKey(text))
    if (at >= 0) left.splice(at, 1)
    return { text, wrong: at < 0 }
  })
}
