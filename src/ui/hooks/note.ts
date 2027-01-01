import { useState } from 'react'
import { addToLast, saveNote, type AnswerNote, type Said } from '../../data/store'

/** 채점을 저장한 때. 저장하는 사이에 끝난 받아쓰기도 저장한 답에 더하도록 누른 순간에 닫는다. */
export class Closing { at: number | null = null; close(at: number | null) { this.at = at } }
class Holder {
  note: AnswerNote
  constructor(note: AnswerNote) { this.note = note }
  set(note: AnswerNote) { this.note = note }
}
/** 받아쓴 글, 고친 글, AI 답을 들고 있다가 바뀔 때마다 기기에 적는다. 받아쓰는 동안 고친 글이 옛 값으로 덮이지 않게 늘 마지막 값에서 바꾼다. */
export function useNote(unitId: string, question: number, initial: AnswerNote, closing: Closing) {
  const [note, setNote] = useState(initial)
  const [holder] = useState(() => new Holder(initial))
  const latest = () => holder.note
  /** 채점을 저장하기 전에는 적어 두기만 하고, 저장한 뒤에는 그 답의 기록을 고친다. */
  const keep = async (): Promise<void> => {
    if (closing.at === null) await saveNote(`${unitId}:${question}`, holder.note)
    else await addToLast(unitId, question, holder.note, closing.at)
  }
  const change = (next: (n: AnswerNote) => AnswerNote) => {
    holder.set(next(holder.note))
    setNote(holder.note)
    void keep().catch(() => undefined)
  }
  const edit = (turn: 'first' | 'second', patch: Partial<Said>) => change((n) => ({ ...n, [turn]: { ...n[turn], ...patch } }))
  return { note, latest, change, edit, keep }
}
