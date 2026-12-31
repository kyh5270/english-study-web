import { useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, DEFAULT_GOAL } from '../../data/db'
import { planDayOf, startDay, waitingCards } from '../../data/store'
import { dayKey } from '../../domain/day'
import { minutesLeft, planDay, planProgress, type Goal } from '../../domain/planner'
import { useMinute } from './timing'

const DAILY_WORDS = 12
/** 오늘 계획과 진행 */
export function usePlan() {
  const minute = useMinute()
  return useLiveQuery(async () => {
    const now = new Date()
    const today = dayKey(now)
    const [saved, daily, attempts, waiting, planned] = await Promise.all([db.settings.get('goal'), db.settings.get('newWords'), db.attempts.toArray(), waitingCards(now), planDayOf(today)])
    const goal = (saved?.value as Goal | undefined) ?? DEFAULT_GOAL
    const words = (daily?.value as number | undefined) ?? DAILY_WORDS
    const mine = attempts.filter((a) => a.day === today)
    const plan = planDay(goal, attempts, Math.max(waiting, planned), today, words)
    const steps = planProgress(plan, attempts, today, { cards: waiting, words: words - mine.filter((a) => a.tag === '새 단어').length })
    return { today, goal, attempts, steps, left: minutesLeft(steps), next: steps.find((i) => !i.done) }
  }, [minute])
}

/** 앱을 열거나 날이 바뀌면 그날의 계획을 정해 둔다. */
export function useDayStart() {
  const today = dayKey(new Date(useMinute() * 60_000))
  useEffect(() => { if (today) void startDay(new Date()) }, [today])
}
