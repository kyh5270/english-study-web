import Dexie, { type EntityTable, type Table } from 'dexie'
import type { Attempt } from '../domain/progress'
import type { ReviewCard } from '../domain/srs'
import type { TepsUnit } from '../domain/content'
import type { Goal } from '../domain/planner'
import type { Mark } from '../domain/activity'
import type { MyWord } from '../domain/words'

export interface DayVoice { day: string; seconds: number; peaks: number[] }
export interface Recording { id?: number; at: number; unitId: string; question: number; seconds: number; blob: Blob; peaks?: number[] }
export interface Draft { taskId: string; first: string; revised: string; done: boolean; at: number }
export interface Session { id: string; data: unknown; at: number }
export interface Setting { key: 'goal' | 'theme' | 'lastBackup' | 'newWords' | 'wordTrack' | 'slashes' | 'accent' | 'speed' | 'voice' | 'listen' | 'unlocked'; value: unknown }
export interface Star { id: string; at: number }

export class StudyDb extends Dexie {
  attempts!: EntityTable<Attempt, 'id'>
  cards!: EntityTable<ReviewCard, 'id'>
  voices!: EntityTable<DayVoice, 'day'>
  recordings!: EntityTable<Recording, 'id'>
  drafts!: EntityTable<Draft, 'taskId'>
  sessions!: EntityTable<Session, 'id'>
  extra!: EntityTable<TepsUnit, 'id'>
  settings!: EntityTable<Setting, 'key'>
  myWords!: Table<MyWord, [MyWord['track'], string]>
  stars!: EntityTable<Star, 'id'>
  marks!: Table<Mark, [string, Mark['activity']]>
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
    this.version(2).stores({ myWords: '[track+id], track', stars: 'id' })
    this.version(3).stores({ marks: '[day+activity], day' })
  }
}
export const db = new StudyDb()
export const DEFAULT_GOAL: Goal = { minutes: 40, speakingDate: null, tepsDate: null }
