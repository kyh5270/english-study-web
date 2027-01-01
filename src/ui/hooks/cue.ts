import { liveQuery } from 'dexie'
import { db } from '../../data/db'
import { context } from './speech'

let on = true
liveQuery(() => db.settings.get('cues')).subscribe((s) => { on = s?.value !== false })

/** 맞으면 두 음이 올라가고, 틀리면 낮은 음 하나가 난다. 설정에서 끈다. */
export function cue(right: boolean, always = false) {
  const out = on || always ? context() : null
  if (!out) return
  if (out.state !== 'running') void out.resume().catch(() => undefined)
  const notes = right ? [659, 988] : [262]
  notes.forEach((frequency, i) => {
    const at = out.currentTime + i * 0.09
    const osc = out.createOscillator()
    const gain = out.createGain()
    osc.type = 'triangle'
    osc.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.12, at + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.28)
    osc.connect(gain).connect(out.destination)
    osc.start(at)
    osc.stop(at + 0.3)
  })
}
