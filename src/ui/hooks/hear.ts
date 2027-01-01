import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react'
import { dropEar, hasEar, loadEar } from '../../data/hear'
import type { Job, Reply } from '../../data/hear.worker'
import type { HeardWord } from '../../domain/heard'
import type { Spot } from '../../domain/readalong'
import { Player, sayPart, unlockAudio, type Line } from './speech'

const RATE = 16_000
const LIMIT = 120_000
export type Hearing =
  | { at: 'idle'; back: boolean } | { at: 'hear' } | { at: 'load'; share: number } | { at: 'done'; words: readonly HeardWord[]; old?: true }
  | { at: 'fail'; why: Why }
type Why = 'network' | 'sound' | 'engine'
class Failed extends Error {
  readonly why: Why
  constructor(why: Why) { super(why); this.why = why }
}
const failed = (why: Why) => () => { throw new Failed(why) }

/** 기기가 녹음한 형식 그대로 받아 받아쓰기용 16kHz 한 줄로 바꾼다. */
async function toSound(blob: Blob): Promise<Float32Array<ArrayBuffer>> {
  const decoded = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await blob.arrayBuffer())
  const out = new Float32Array(decoded.length)
  for (let c = 0; c < decoded.numberOfChannels; c++) decoded.getChannelData(c).forEach((v, i) => { out[i]! += v / decoded.numberOfChannels })
  return out
}
function listen(job: Job, signal: AbortSignal): Promise<HeardWord[]> {
  signal.throwIfAborted()
  const worker = new Worker(new URL('../../data/hear.worker.ts', import.meta.url), { type: 'module' })
  return new Promise<HeardWord[]>((resolve, reject) => {
    const limit = window.setTimeout(() => reject(new Error('너무 오래 걸린다')), LIMIT)
    const stop = () => reject(new Error('그만둠'))
    signal.addEventListener('abort', stop, { once: true })
    worker.addEventListener('message', (e: MessageEvent<Reply>) => { window.clearTimeout(limit); if ('words' in e.data) resolve(e.data.words); else void (e.data.broken ? dropEar() : Promise.resolve()).then(failed('engine')).catch(reject) })
    worker.addEventListener('error', () => reject(new Error('엔진이 멈췄다')))
    worker.postMessage(job, [job.files.asr, job.files.vad, job.files.wasm, job.sound.buffer])
  }).finally(() => worker.terminate())
}

/** 파일을 받아 두었는지를 모든 문항이 함께 본다. 아직 확인하지 않았으면 받아 둔 것으로 보고 안내를 숨긴다. */
let kept = true
const watchers = new Set<() => void>()
const look = async () => { kept = await hasEar(); for (const tell of watchers) tell() }
const watch = (tell: () => void) => { watchers.add(tell); void look(); return () => { watchers.delete(tell) } }
/** 여러 문항을 눌러도 한 번에 하나씩 옮긴다. 모델을 여러 벌 올리면 휴대전화의 메모리가 모자란다. */
let line: Promise<unknown> = Promise.resolve()
const inLine = <T,>(run: () => Promise<T>): Promise<T> => {
  const mine = line.then(run)
  line = mine.catch(() => undefined)
  return mine
}
async function transcribe(blob: Blob, signal: AbortSignal, show: (s: Hearing) => void): Promise<HeardWord[]> {
  signal.throwIfAborted()
  /** 압축을 못 푸는 옛 기기는 36MB를 받기 전에 알린다. */
  if (!('DecompressionStream' in globalThis)) throw new Failed('engine')
  const sound = await toSound(blob).catch(failed('sound'))
  const files = await loadEar(signal, (share) => show({ at: 'load', share })).catch(failed('network'))
  void look()
  show({ at: 'hear' })
  return listen({ files, sound }, signal).catch(failed('engine'))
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
export function useHear(blob: Blob, onWords: (words: HeardWord[]) => void, known: readonly HeardWord[] = []) {
  const [state, setState] = useState<Hearing>(known.length ? { at: 'done', words: known, old: true } : { at: 'idle', back: false })
  const ready = useSyncExternalStore(watch, () => kept)
  const [task] = useState(() => new Task())
  useEffect(() => () => task.stop(), [task])
  const start = async () => {
    const signal = task.begin()
    const show = (s: Hearing) => { if (!signal.aborted) setState(s) }
    show(kept ? { at: 'hear' } : { at: 'load', share: 0 })
    try {
      const words = await inLine(() => transcribe(blob, signal, show))
      if (!signal.aborted) onWords(words)
      show({ at: 'done', words })
    } catch (e) {
      show({ at: 'fail', why: e instanceof Failed ? e.why : 'engine' })
      /** 하나라도 못 받으면 나머지도 멈춘다. 그러지 않으면 늦게 온 진행 표시가 안내를 덮는다. */
      if (!signal.aborted) task.stop()
      void look()
    }
  }
  const cancel = () => { task.stop(); setState({ at: 'idle', back: true }) }
  return { state, ready, start, cancel }
}

/** 내 녹음 재생기. 원하는 자리부터, 또는 정한 부분만 튼다. */
export class Deck {
  el: HTMLAudioElement | null = null
  attach(el: HTMLAudioElement | null) { this.el = el }
  /** 손으로 누른 재생은 견주어 듣기나 예시 듣기를 먼저 멈춘다. 그래야 두 소리가 겹치지 않는다. */
  async toggle(): Promise<void> {
    const on = this.el ? !this.el.paused : false
    Player.speaking?.stop()
    if (on) this.el?.pause()
    else await this.el?.play()
  }
  seek(seconds: number) { if (this.el) this.el.currentTime = seconds }
  async from(seconds: number): Promise<void> {
    Player.speaking?.stop()
    this.seek(seconds)
    await this.el?.play()
  }
  /** 정한 부분을 끝까지 들었으면 true다. 도중에 멈추면 false라서 예시로 넘어가지 않는다. 화면이 꺼져도 멈추도록 재생 신호로 잰다. */
  range(start: number, end: number, signal: AbortSignal): Promise<boolean> {
    const el = this.el
    if (!el) return Promise.resolve(false)
    return new Promise((resolve) => {
      const life = new AbortController()
      let frame = 0
      const stop = (whole: boolean) => {
        if (life.signal.aborted) return
        life.abort()
        window.cancelAnimationFrame(frame)
        el.pause()
        resolve(whole)
      }
      const check = () => { if (el.currentTime >= end || el.ended) stop(true) }
      const follow = () => { check(); if (!life.signal.aborted) frame = window.requestAnimationFrame(follow) }
      const on = { signal: life.signal }
      signal.addEventListener('abort', () => stop(false), on)
      el.pause()
      el.currentTime = Math.max(0, start)
      el.play().then(() => {
        if (life.signal.aborted) return
        el.addEventListener('pause', () => stop(el.ended || el.currentTime >= end), on)
        el.addEventListener('timeupdate', check, on)
        follow()
      }, () => stop(false))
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
  const play = async (id: number, mine: (signal: AbortSignal) => Promise<boolean>, line: Line, spot: Spot | null) => {
    unlockAudio()
    const signal = player.begin()
    setNow(id)
    const whole = await mine(signal)
    if (spot && whole && !signal.aborted) await sayPart(line, spot, signal)
    if (player.owns(signal)) setNow(null)
  }
  return { now, play, stop }
}
