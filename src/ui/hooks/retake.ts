import { useState } from 'react'
import { saveRecording } from '../../data/store'
import { useExamScreen } from './device'
import { useRecorder, type Take } from './recorder'
import { beep, Player, unlockAudio } from './speech'
import { useCountdown, useOnMount } from './timing'

export interface Retake extends Take { id: number | undefined; saved: boolean }
class Lock { busy = false; gone = false; take() { if (this.busy) return false; this.busy = true; return true } free() { this.busy = false } leave() { this.gone = true } back() { this.gone = false } }
/** 채점 화면에서 같은 문항에 한 번 더 답한다. 시험과 같은 시간만큼 녹음한다. */
export function useRetake(unitId: string, question: number, seconds: number, run: number, onDone: (take: Retake) => void) {
  const recorder = useRecorder()
  const [lock] = useState(() => new Lock())
  const [deadline, setDeadline] = useState<number | null>(null)
  const [empty, setEmpty] = useState(false)
  useOnMount((signal) => { lock.back(); signal.addEventListener('abort', () => lock.leave()) })
  const left = useExamScreen(deadline !== null)
  const start = async () => {
    if (!lock.take()) return
    unlockAudio()
    Player.speaking?.stop()
    document.querySelectorAll('audio').forEach((a) => a.pause())
    setEmpty(false)
    if (await recorder.open() && !lock.gone) {
      beep()
      if (recorder.start()) setDeadline(Date.now() + seconds * 1000)
    }
    lock.free()
  }
  const finish = async () => {
    if (!lock.take()) return
    setDeadline(null)
    beep(false)
    const take = await recorder.stop()
    recorder.close()
    lock.free()
    if (lock.gone) return
    if (!take) { setEmpty(true); return }
    const saved = await saveRecording({ unitId, question, ...take, again: true, run }).then((id) => ({ id, saved: true }), () => ({ id: undefined, saved: false }))
    onDone({ ...take, ...saved })
  }
  const remaining = useCountdown(deadline, seconds * 1000, () => void finish())
  return { remaining, running: deadline !== null, blocked: recorder.state === 'blocked', empty, left, level: recorder.level, start, finish }
}
