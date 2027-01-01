import { useState } from 'react'
import { saveNote, type AnswerNote, type Said } from '../../data/store'

class Holder {
  note: AnswerNote
  constructor(note: AnswerNote) { this.note = note }
  set(note: AnswerNote) { this.note = note }
}
/** 받아쓴 글, 고친 글, AI 답을 들고 있다가 바뀔 때마다 기기에 적는다. 받아쓰는 동안 고친 글이 옛 값으로 덮이지 않게 늘 마지막 값에서 바꾼다. */
export function useNote(key: string, initial: AnswerNote, closed: boolean) {
  const [note, setNote] = useState(initial)
  const [holder] = useState(() => new Holder(initial))
  const latest = () => holder.note
  const change = (next: (n: AnswerNote) => AnswerNote) => {
    holder.set(next(holder.note))
    setNote(holder.note)
    if (!closed) void saveNote(key, holder.note).catch(() => undefined)
  }
  const edit = (turn: 'first' | 'second', patch: Partial<Said>) => change((n) => ({ ...n, [turn]: { ...n[turn], ...patch } }))
  return { note, latest, change, edit }
}
