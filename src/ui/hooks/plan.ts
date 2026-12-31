import { useLiveQuery } from 'dexie-react-hooks'
import { db, DEFAULT_GOAL } from '../../data/db'
import { dueCards } from '../../data/store'
import { dayKey } from '../../domain/day'
import { minutesLeft, planDay, planProgress, type Goal } from '../../domain/planner'
import { useMinute } from './timing'

const DAILY_WORDS = 12
/** 오늘 계획과 진행. 오늘 새로 담은 카드는 내일 계획에 넣어, 공부하는 동안 오늘 계획이 바뀌지 않게 한다. */
export function usePlan() {
  const minute = useMinute()
  return useLiveQuery(async () => {
    const now = new Date()
    const today = dayKey(now)
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const [saved, daily, attempts, due] = await Promise.all([db.settings.get('goal'), db.settings.get('newWords'), db.attempts.toArray(), dueCards().toArray()])
    const goal = (saved?.value as Goal | undefined) ?? DEFAULT_GOAL
    const words = (daily?.value as number | undefined) ?? DAILY_WORDS
    const mine = attempts.filter((a) => a.day === today)
    const waiting = due.filter((c) => (c.state.last_review?.getTime() ?? c.due) < start)
    const reviewed = new Set(mine.filter((a) => a.part === 'review').map((a) => a.unitId))
    const plan = planDay(goal, attempts, waiting.length + reviewed.size, today, words)
    const steps = planProgress(plan, attempts, today, { cards: waiting.length, words: words - mine.filter((a) => a.tag === '새 단어').length })
    return { today, goal, attempts, steps, left: minutesLeft(steps), next: steps.find((i) => !i.done) }
  }, [minute])
}
