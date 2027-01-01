import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs'

export type CardSource = 'teps' | 'talk' | 'writing' | 'speaking' | 'feedback'
export interface ReviewCard {
  id: string
  source: CardSource
  front: string
  back: string
  note: string
  due: number
  state: Card
}
const scheduler = fsrs({ request_retention: 0.9, enable_fuzz: false, maximum_interval: 365 })

export function newCard(input: Pick<ReviewCard, 'id' | 'source' | 'front' | 'back' | 'note'>, now: Date): ReviewCard {
  const state = createEmptyCard(now)
  return { ...input, state, due: state.due.getTime() }
}
export function review(card: ReviewCard, grade: Grade, now: Date): ReviewCard {
  const { card: state } = scheduler.next(card.state, now, grade)
  return { ...card, state, due: state.due.getTime() }
}
const again = fsrs({ request_retention: 0.9, enable_fuzz: false, maximum_interval: 365, learning_steps: ['10m'], relearning_steps: ['10m'] })
const later = fsrs({ request_retention: 0.9, enable_fuzz: false, maximum_interval: 365, learning_steps: [], relearning_steps: [] })
/** 복습함은 모른 것만 오늘 다시 묻는다. 떠올린 카드는 어려웠어도 내일 이후로 보내 오늘 몫이 끝나게 한다. */
export function recall(card: ReviewCard, grade: Grade, now: Date): ReviewCard {
  const { card: state } = (grade === Rating.Again ? again : later).next({ ...card.state, learning_steps: 0 }, now, grade)
  return { ...card, state, due: state.due.getTime() }
}
export function intervalLabel(card: ReviewCard, grade: Grade, now: Date): string {
  const minutes = Math.round((recall(card, grade, now).due - now.getTime()) / 60_000)
  if (minutes < 60) return `${Math.max(1, minutes)}분 뒤`
  if (minutes < 1440) return `${Math.round(minutes / 60)}시간 뒤`
  const days = Math.round(minutes / 1440)
  return days < 60 ? `${days}일 뒤` : `${Math.round(days / 30)}개월 뒤`
}
