import { createEmptyCard, fsrs, type Card, type Grade } from 'ts-fsrs'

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
export function intervalLabel(card: ReviewCard, grade: Grade, now: Date): string {
  const minutes = Math.round((review(card, grade, now).due - now.getTime()) / 60_000)
  if (minutes < 60) return `${Math.max(1, minutes)}분`
  if (minutes < 1440) return `${Math.round(minutes / 60)}시간`
  const days = Math.round(minutes / 1440)
  return days < 60 ? `${days}일` : `${Math.round(days / 30)}개월`
}
