import { useEffect, useState } from 'react'

export interface Line { who?: 'M' | 'W' | 'N'; text: string }
const MALE = /\b(guy|david|mark|daniel|alex|fred|aaron|arthur|male|tom|ryan|andrew|brian)\b/i
const FEMALE = /\b(jenny|aria|zira|samantha|karen|moira|female|google us english|victoria|susan|emma|ava)\b/i

const synth = () => ('speechSynthesis' in window ? window.speechSynthesis : null)
const english = () => synth()?.getVoices().filter((v) => v.lang.replace('_', '-').startsWith('en')) ?? []

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const ready = english()
  const s = synth()
  if (ready.length || !s) return Promise.resolve(ready)
  return new Promise((resolve) => {
    const done = () => {
      window.clearTimeout(timer)
      s.removeEventListener('voiceschanged', done)
      resolve(english())
    }
    const timer = window.setTimeout(done, 2000)
    s.addEventListener('voiceschanged', done)
  })
}
let voicesOnce: Promise<SpeechSynthesisVoice[]> | null = null
const voices = async () => {
  const found = await (voicesOnce ??= loadVoices())
  if (!found.length) voicesOnce = null
  return found
}

function utter(line: Line, list: SpeechSynthesisVoice[], rate: number, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    const s = synth()!
    const u = new SpeechSynthesisUtterance(line.text)
    const us = list.filter((v) => v.lang.includes('US'))
    const pool = us.length ? us : list
    const match = line.who === 'M' ? MALE : FEMALE
    const voice = pool.find((v) => match.test(v.name)) ?? pool[0]!
    u.voice = voice
    u.lang = voice.lang
    u.rate = rate
    if (line.who === 'M' && !MALE.test(voice.name)) u.pitch = 0.7
    const finish = (ok: boolean) => {
      window.clearTimeout(guard)
      signal.removeEventListener('abort', stop)
      resolve(ok)
    }
    const stop = () => { s.cancel(); finish(false) }
    const guard = window.setTimeout(stop, 4000 + (line.text.length * 130) / rate)
    u.onend = () => finish(true)
    u.onerror = () => finish(false)
    signal.addEventListener('abort', stop)
    s.speak(u)
  })
}

export type Said = 'done' | 'missing' | 'cut'
/** 영어 음성이 없는 것과 읽다가 끊긴 것을 나눠 알린다. */
export async function say(lines: readonly Line[], signal: AbortSignal, rate = 1): Promise<Said> {
  const list = await voices()
  if (signal.aborted) return 'cut'
  if (!list.length) return 'missing'
  synth()!.cancel()
  for (const line of lines) {
    if (!(await utter(line, list, rate, signal)) || signal.aborted) return 'cut'
  }
  return 'done'
}
export const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, ms)
    signal.addEventListener('abort', () => { window.clearTimeout(timer); resolve() }, { once: true })
  })

class Player {
  static speaking: Player | null = null
  control: AbortController | null = null
  begin(): AbortSignal {
    Player.speaking?.stop()
    Player.speaking = this
    this.control = new AbortController()
    return this.control.signal
  }
  stop() { this.control?.abort() }
  owns(signal: AbortSignal) { return this.control?.signal === signal }
}

export const hasEnglishVoice = async () => (await voices()).length > 0

/** iOS는 손으로 누른 순간에만 소리를 허용한다. 시작 단추에서 바로 부른다. */
export function unlockAudio() {
  const s = synth()
  if (s && !s.speaking) {
    const silent = new SpeechSynthesisUtterance(' ')
    silent.volume = 0
    s.speak(silent)
  }
  void context()?.resume()
}

export function useSay() {
  const [state, setState] = useState<'idle' | 'playing' | 'unavailable' | 'cut'>('idle')
  const [player] = useState(() => new Player())
  useEffect(() => () => player.stop(), [player])
  const stop = () => player.stop()
  const play = async (lines: readonly Line[], rate = 1): Promise<void> => {
    const signal = player.begin()
    setState('playing')
    unlockAudio()
    const said = await say(lines, signal, rate)
    if (player.owns(signal)) setState(said === 'done' || signal.aborted ? 'idle' : said === 'missing' ? 'unavailable' : 'cut')
  }
  return { state, play, stop }
}

let audio: AudioContext | null = null
function context(): AudioContext | null {
  try {
    return (audio ??= new AudioContext())
  } catch {
    return null
  }
}
export function beep(high = true) {
  const out = context()
  if (!out) return
  if (out.state !== 'running') void out.resume()
  const osc = out.createOscillator()
  const gain = out.createGain()
  osc.frequency.value = high ? 880 : 520
  gain.gain.setValueAtTime(0.15, out.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.001, out.currentTime + 0.35)
  osc.connect(gain).connect(out.destination)
  osc.start()
  osc.stop(out.currentTime + 0.35)
}
