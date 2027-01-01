import Dexie, { type EntityTable, type Table } from 'dexie'
import type { Attempt } from '../domain/progress'
import type { ReviewCard } from '../domain/srs'
import type { TepsUnit } from '../domain/content'
import type { Goal } from '../domain/planner'
import type { Mark } from '../domain/activity'
import type { MyWord } from '../domain/words'
import type { Gone } from '../domain/merge'

export interface DayVoice { day: string; seconds: number; peaks: number[] }
export interface Recording { id?: number; at: number; unitId: string; question: number; seconds: number; blob: Blob; peaks?: number[]; /** 기기가 매긴 점수 */ mark?: { total: number; max: number }; /** 채점 화면에서 다시 말한 답 */ again?: true; /** 답하기 시작한 때. 같은 문항의 다른 시도와 섞이지 않게 한다. */ run?: number }
export interface Draft { taskId: string; first: string; revised: string; done: boolean; at: number }
export interface Session { id: string; data: unknown; at: number }
export interface Setting { key: 'goal' | 'theme' | 'lastBackup' | 'newWords' | 'wordTrack' | 'slashes' | 'accent' | 'speed' | 'voice' | 'listen' | 'cues' | 'cover' | 'coverSeen' | 'studyArea' | 'guide' | 'unlocked'; value: unknown; at?: number }
export interface Star { id: string; at: number }
/** 기록 저장소 연결. 키가 백업 파일에 섞이지 않게 설정과 다른 표에 둔다. */
export interface Link { id: 'main'; token: string; owner: string; syncedAt: number | null; problem: Problem | null }
export type Problem = 'offline' | 'key' | 'repo' | 'public' | 'readonly' | 'newer' | 'server'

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
  gone!: EntityTable<Gone, 'id'>
  link!: EntityTable<Link, 'id'>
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
    this.version(4).stores({ gone: 'id', link: 'id' })
  }
}
/** 지운 행의 이름. 다른 기기에서 되살아나지 않게 지운 시각과 함께 남긴다. */
export const goneId = {
  stars: (r: Pick<Star, 'id'>) => `star|${r.id}`,
  myWords: (r: Pick<MyWord, 'track' | 'id'>) => `word|${r.track}|${r.id}`,
  marks: (r: Pick<Mark, 'day' | 'activity'>) => `mark|${r.day}|${r.activity}`,
}
export const db = new StudyDb()
export const DEFAULT_GOAL: Goal = { minutes: 40, speakingDate: null, tepsDate: null }
