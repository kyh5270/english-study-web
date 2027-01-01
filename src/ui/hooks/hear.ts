import { useEffect, useEffectEvent, useState } from 'react'
import { hasEar, loadEar } from '../../data/hear'
import type { Job, Reply } from '../../data/hear.worker'
import type { HeardWord } from '../../domain/heard'
import type { Spot } from '../../domain/readalong'
import { Player, sayPart, unlockAudio, type Line } from './speech'

const RATE = 16_000
const LIMIT = 120_000
export type Hearing =
  | { at: 'idle' | 'hear' } | { at: 'load'; share: number } | { at: 'done'; words: HeardWord[] }
  | { at: 'fail'; why: 'network' | 'sound' | 'engine' }

/** 기기가 녹음한 형식 그대로 받아 받아쓰기용 16kHz 한 줄로 바꾼다. */
async function toSound(blob: Blob): Promise<Float32Array<ArrayBuffer>> {
  const decoded = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await blob.arrayBuffer())
  const out = new Float32Array(decoded.length)
  for (let c = 0; c < decoded.numberOfChannels; c++) decoded.getChannelData(c).forEach((v, i) => { out[i]! += v / decoded.numberOfChannels })
  return out
}
function listen(job: Job, signal: AbortSignal): Promise<HeardWord[]> {
  const worker = new Worker(new URL('../../data/hear.worker.ts', import.meta.url), { type: 'module' })
  return new Promise<HeardWord[]>((resolve, reject) => {
    const limit = window.setTimeout(() => reject(new Error('너무 오래 걸린다')), LIMIT)
    const stop = () => reject(new Error('그만둠'))
    signal.addEventListener('abort', stop, { once: true })
    worker.addEventListener('message', (e: MessageEvent<Reply>) => { window.clearTimeout(limit); if ('words' in e.data) resolve(e.data.words); else reject(new Error(e.data.error)) })
    worker.addEventListener('error', () => reject(new Error('엔진이 멈췄다')))
    worker.postMessage(job, [job.files.asr, job.files.vad, job.files.wasm, job.sound.buffer])
  }).finally(() => worker.terminate())
}

class Task {
  control: AbortController | null = null
  begin(): AbortSignal {
    this.stop()
    this.control = new AbortController()
    return this.control.signal
  }
  stop() { this.control?.abort() }
}
/** 내 녹음을 기기 안에서 글로 옮긴다. */
export function useHear(blob: Blob) {
  const [state, setState] = useState<Hearing>({ at: 'idle' })
  const [ready, setReady] = useState(true)
  const [task] = useState(() => new Task())
  useEffect(() => {
    void hasEar().then(setReady)
    return () => task.stop()
  }, [task])
  const start = async () => {
    const signal = task.begin()
    const show = (s: Hearing) => { if (!signal.aborted) setState(s) }
    /** 하나라도 못 받으면 나머지도 멈춘다. 그러지 않으면 늦게 온 진행 표시가 안내를 덮는다. */
    const fail = (why: 'network' | 'sound' | 'engine') => { show({ at: 'fail', why }); if (!signal.aborted) task.stop() }
    show(ready ? { at: 'hear' } : { at: 'load', share: 0 })
    try {
      const sound = await toSound(blob).catch(() => null)
      if (!sound) { fail('sound'); return }
      const files = await loadEar(signal, (share) => { if (!ready) show({ at: 'load', share }) }).catch(() => null)
      if (!files) { fail('network'); return }
      if (!signal.aborted) setReady(true)
      show({ at: 'hear' })
      show({ at: 'done', words: await listen({ files, sound }, signal) })
    } catch {
      fail('engine')
    }
  }
  const cancel = () => { task.stop(); setState({ at: 'idle' }) }
  return { state, ready, start, cancel }
}

/** 내 녹음 재생기. 원하는 자리부터, 또는 정한 부분만 튼다. */
export class Deck {
  el: HTMLAudioElement | null = null
  attach(el: HTMLAudioElement | null) { this.el = el }
  toggle() { if (this.el?.paused) void this.el.play().catch(() => undefined); else this.el?.pause() }
  seek(seconds: number) { if (this.el) this.el.currentTime = seconds }
  from(seconds: number) {
    this.seek(seconds)
    if (this.el?.paused) this.toggle()
  }
  range(start: number, end: number, signal: AbortSignal): Promise<void> {
    const el = this.el
    if (!el) return Promise.resolve()
    return new Promise((resolve) => {
      const over = Date.now() + (end - start) * 1000 + 3000
      let frame = 0
      const stop = () => { window.cancelAnimationFrame(frame); el.pause(); signal.removeEventListener('abort', stop); resolve() }
      const follow = () => { if (el.currentTime >= end || el.ended || Date.now() > over) stop(); else frame = window.requestAnimationFrame(follow) }
      signal.addEventListener('abort', stop)
      el.currentTime = Math.max(0, start)
      el.play().then(follow, stop)
    })
  }
}
/** 재생하는 동안 지금 자리를 초로 알려 준다. */
export function usePlayhead(deck: Deck, playing: boolean, onTime: (seconds: number) => void) {
  const tell = useEffectEvent(onTime)
  useEffect(() => {
    if (!playing) return
    let frame = 0
    const follow = () => {
      if (deck.el) tell(deck.el.currentTime)
      frame = window.requestAnimationFrame(follow)
    }
    follow()
    return () => window.cancelAnimationFrame(frame)
  }, [deck, playing])
}
/** 내 목소리 한 곳과 예시의 같은 곳을 이어서 들려준다. */
export function useCompare() {
  const [player] = useState(() => new Player())
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => () => player.stop(), [player])
  const stop = () => player.stop()
  const play = async (id: number, mine: (signal: AbortSignal) => Promise<void>, line: Line, spot: Spot | null) => {
    unlockAudio()
    const signal = player.begin()
    setNow(id)
    await mine(signal)
    if (spot && !signal.aborted) await sayPart(line, spot, signal)
    if (player.owns(signal)) setNow(null)
  }
  return { now, play, stop }
}
