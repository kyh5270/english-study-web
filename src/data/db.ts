import Dexie, { type EntityTable } from 'dexie'
import type { Attempt } from '../domain/progress'
import type { ReviewCard } from '../domain/srs'
import type { TepsUnit } from '../domain/content'
import type { Goal } from '../domain/planner'

export interface DayVoice { day: string; seconds: number; peaks: number[] }
export interface Recording { id?: number; at: number; unitId: string; question: number; seconds: number; blob: Blob; peaks?: number[] }
export interface Draft { taskId: string; first: string; revised: string; done: boolean; at: number }
export interface Session { id: string; data: unknown; at: number }
export interface Setting { key: 'goal' | 'theme' | 'lastBackup'; value: unknown }

export class StudyDb extends Dexie {
  attempts!: EntityTable<Attempt, 'id'>
  cards!: EntityTable<ReviewCard, 'id'>
  voices!: EntityTable<DayVoice, 'day'>
  recordings!: EntityTable<Recording, 'id'>
  drafts!: EntityTable<Draft, 'taskId'>
  sessions!: EntityTable<Session, 'id'>
  extra!: EntityTable<TepsUnit, 'id'>
  settings!: EntityTable<Setting, 'key'>
  constructor(name = 'english-study') {
    super(name)
    this.version(1).stores({
      attempts: '++id, day, unitId, [track+part]',
      cards: 'id, due',
      voices: 'day',
      recordings: '++id, unitId, at',
      drafts: 'taskId, at',
      sessions: 'id',
      settings: 'key',
      extra: 'id, part',
    })
  }
}
export const db = new StudyDb()
export const DEFAULT_GOAL: Goal = { minutes: 40, speakingDate: null, tepsDate: null }
