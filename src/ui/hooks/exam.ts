import { useState } from 'react'
import { saveRecording } from '../../data/store'
import type { Step } from '../../domain/timeline'
import { questionText } from '../../domain/timeline'
import { useRecorder, type Take } from './recorder'
import { beep, pause, say } from './speech'
import { useCountdown, useOnMount } from './timing'

export type Stage = 'starting' | 'hearing' | 'running' | 'saving'
interface Position { index: number; stage: Stage; deadline: number | null; heard: boolean }

class Life { signal: AbortSignal = AbortSignal.abort(); busy = false; set(signal: AbortSignal) { this.signal = signal } lock() { if (this.busy) return false; this.busy = true; return true } free() { this.busy = false } }

const SPOKEN = new Set(['respond', 'info'])
/** 말하기 시험의 단계 진행, 녹음, 저장을 맡는다. */
export function useSpeakingRun(steps: readonly Step[], recorder: ReturnType<typeof useRecorder>, run: number, onTake: () => void, onDone: (takes: Map<string, Take>) => void) {
  const [life] = useState(() => new Life())
  const [position, setPosition] = useState<Position>({ index: 0, stage: 'starting', deadline: null, heard: true })
  const [takes, setTakes] = useState<Map<string, Take>>(new Map())
  const [unsaved, setUnsaved] = useState(false)

  const enter = async (index: number) => {
    const step = steps[index]!
    let heard = true
    if (step.kind !== 'answer') void recorder.revive()
    if (step.kind === 'prep' && SPOKEN.has(step.unit.part)) {
      setPosition({ index, stage: 'hearing', deadline: null, heard })
      const line = [{ who: 'W' as const, text: questionText(step.unit, step.question) }]
      heard = (await say(step.unit.part === 'info' && step.question === 2 ? [...line, ...line] : line, life.signal)) === 'done'
      if (!heard) {
        setPosition({ index, stage: 'hearing', deadline: null, heard })
        await pause(4000, life.signal)
      }
    }
    if (life.signal.aborted) return
    if (step.kind === 'answer') {
      beep()
      recorder.start()
    }
    setPosition((p) => ({ index, stage: 'running', deadline: Date.now() + step.seconds * 1000, heard: step.kind === 'prep' ? heard : p.heard }))
  }
  const next = async () => {
    if (!life.lock()) return
    const step = steps[position.index]!
    let all = takes
    setPosition((p) => ({ ...p, stage: 'saving', deadline: null }))
    if (step.kind === 'answer') {
      beep(false)
      const take = await recorder.stop()
      if (take) {
        all = new Map(takes).set(`${step.unit.id}:${step.question}`, take)
        setTakes(all)
        try {
          await saveRecording({ unitId: step.unit.id, question: step.question, ...take, run })
          onTake()
        } catch {
          setUnsaved(true)
        }
      }
    }
    life.free()
    if (life.signal.aborted) return
    if (position.index + 1 < steps.length) await enter(position.index + 1)
    else {
      recorder.close()
      onDone(all)
    }
  }
  useOnMount((signal) => {
    life.set(signal)
    void enter(0)
  })
  const remaining = useCountdown(position.deadline, steps[position.index]!.seconds * 1000, () => void next())
  return { step: steps[position.index]!, stage: position.stage, heard: position.heard, remaining, unsaved, next }
}
