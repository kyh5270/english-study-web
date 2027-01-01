import Dexie from 'dexie'
import { TEPS_PART } from '../domain/exam-spec'
import type { ReviewCard } from '../domain/srs'
import { listeningLines, toItems } from '../domain/teps'
import { promptText, sampleText } from '../domain/timeline'
import type { Line } from '../domain/voice'
import { loadSpeaking, loadTalk, loadTeps } from './content'
import { db } from './db'

export interface CardFace { id: string; front: string; back: string; note: string; sound: Line[] | null }
const REF = /^(teps|speaking|talk):(.+):(\d+)$/
export const simpler = (text: string) => `더 쉽게: ${text}`
/** 회화와 토스 카드의 답은 지금 예시로 바꾼다(고치기 전 예시에는 녹음이 없다). 듣기 문항은 소리로, 말하기 문항은 표나 상황과 함께 다시 묻는다. 문항에서 바로 찾으므로 예전에 만든 카드에도 적용된다. */
export async function cardFace(card: ReviewCard): Promise<CardFace> {
  const plain = { id: card.id, front: card.front, back: card.back, note: card.note, sound: null }
  const [, source, unitId, n] = REF.exec(card.id) ?? []
  const question = Number(n)
  try {
    if (source === 'speaking') {
      const unit = (await Dexie.waitFor(loadSpeaking())).find((u) => u.id === unitId)
      return unit ? { ...plain, front: promptText(unit, question), back: sampleText(unit, question) || card.back } : plain
    }
    if (source === 'talk') {
      const turn = (await Dexie.waitFor(loadTalk())).find((s) => s.id === unitId)?.turns[question]
      return turn?.who === 'me' ? { ...plain, back: turn.sample, note: simpler(turn.simpler) } : plain
    }
    if (source !== 'teps') return plain
    const own = await db.extra.get(unitId!)
    const unit = own ?? (/^l\d/i.test(unitId!) ? (await Dexie.waitFor(loadTeps.listening())).find((u) => u.id === unitId) : undefined)
    if (!unit || !(unit.part in TEPS_PART) || !unit.part.startsWith('L')) return plain
    const item = toItems([unit])[question]
    return item ? { ...plain, sound: listeningLines({ ...item, question }, true, true) } : plain
  } catch {
    return plain
  }
}
