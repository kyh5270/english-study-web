import Dexie from 'dexie'
import { TEPS_PART } from '../domain/exam-spec'
import type { ReviewCard } from '../domain/srs'
import { listeningLines, toItems } from '../domain/teps'
import { promptText } from '../domain/timeline'
import type { Line } from '../domain/voice'
import { loadSpeaking, loadTeps } from './content'
import { db } from './db'

export interface CardFace { id: string; front: string; sound: Line[] | null }
const REF = /^(teps|speaking):(.+):(\d+)$/
/** 듣기 문항은 소리로, 말하기 문항은 표나 상황과 함께 다시 묻는다. 문항에서 바로 찾으므로 예전에 만든 카드에도 적용된다. */
export async function cardFace(card: ReviewCard): Promise<CardFace> {
  const plain = { id: card.id, front: card.front, sound: null }
  const [, source, unitId, n] = REF.exec(card.id) ?? []
  const question = Number(n)
  try {
    if (source === 'speaking') {
      const unit = (await Dexie.waitFor(loadSpeaking())).find((u) => u.id === unitId)
      return unit ? { ...plain, front: promptText(unit, question) } : plain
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
