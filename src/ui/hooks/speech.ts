import { useEffect, useState } from 'react'

export interface Line { who?: 'M' | 'W' | 'N'; text: string }
const MALE = /\b(guy|david|mark|daniel|alex|aaron|arthur|male|tom|ryan|andrew|brian|evan|nathan)\b/i
const FEMALE = /\b(jenny|aria|zira|samantha|karen|moira|female|google us english|victoria|susan|emma|ava|allison|zoe|joelle)\b/i
/** 애플 기기에 섞여 있는 장난감 소리와 기계음 */
const NOVELTY = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|junior|kathy|ralph|fred)\b/i

const synth = () => ('speechSynthesis' in window ? window.speechSynthesis : null)
const english = () => {
  const all = synth()?.getVoices().filter((v) => v.lang.replace('_', '-').startsWith('en')) ?? []
  const plain = all.filter((v) => !NOVELTY.test(v.name))
  return plain.length ? plain : all
}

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
/** 앱을 열 때 음성 목록을 미리 불러 둔다. 첫 재생을 누른 순간에 바로 소리를 내야 하는 기기가 있다. */
void loadVoices()

function pickVoice(line: Line): SpeechSynthesisVoice | null {
  const list = english()
  const us = list.filter((v) => v.lang.includes('US'))
  const pool = us.length ? us : list
  const match = line.who === 'M' ? MALE : FEMALE
  return pool.find((v) => match.test(v.name)) ?? pool.find((v) => v.default) ?? pool[0] ?? null
}

type Heard = 'done' | 'silent' | 'cut'
const START_LIMIT = 3000
let held: SpeechSynthesisUtterance | null = null
/** 시작 신호가 없거나 말도 안 되게 빨리 끝나면 소리가 나지 않은 것으로 본다. */
function utter(line: Line, voice: SpeechSynthesisVoice | null, rate: number, signal: AbortSignal): Promise<Heard> {
  return new Promise((resolve) => {
    const s = synth()!
    const u = new SpeechSynthesisUtterance(line.text)
    held = u
    if (voice) u.voice = voice
    u.lang = voice?.lang ?? 'en-US'
    u.rate = rate
    if (line.who === 'M' && !(voice && MALE.test(voice.name))) u.pitch = 0.7
    let startedAt = 0
    const finish = (heard: Heard) => {
      window.clearTimeout(late)
      window.clearTimeout(guard)
      signal.removeEventListener('abort', stop)
      if (held === u) held = null
      resolve(heard)
    }
    const stop = () => { s.cancel(); finish('cut') }
    const late = window.setTimeout(() => { s.cancel(); finish('silent') }, START_LIMIT)
    const guard = window.setTimeout(stop, START_LIMIT + 4000 + (line.text.length * 130) / rate)
    u.onstart = () => { startedAt = performance.now(); window.clearTimeout(late) }
    u.onend = () => finish(startedAt > 0 && performance.now() - startedAt > 60 ? 'done' : 'silent')
    u.onerror = () => finish(startedAt > 0 ? 'cut' : 'silent')
    signal.addEventListener('abort', stop)
    s.resume()
    s.speak(u)
  })
}

export type Said = 'done' | 'missing' | 'cut'
let dead = false
/** 사파리는 취소한 직후의 말을 버린다. 남은 말이 있을 때만 취소하고, 그때는 잠깐 쉰 뒤 말한다. */
async function clear(signal: AbortSignal): Promise<void> {
  const s = synth()!
  if (!s.speaking && !s.pending) return
  s.cancel()
  await pause(300, signal)
}
/** 고른 음성이 조용하면 기기의 기본 영어 음성으로 다시 읽는다. 영어 음성이 없는 것과 읽다가 끊긴 것을 나눠 알린다. */
export async function say(lines: readonly Line[], signal: AbortSignal, rate = 1): Promise<Said> {
  if (!synth() || dead) return 'missing'
  if (synth()!.speaking || synth()!.pending) await clear(signal)
  for (const line of lines) {
    if (signal.aborted) return 'cut'
    const voice = pickVoice(line)
    let heard = await utter(line, voice, rate, signal)
    if (heard === 'silent' && (voice || (await loadVoices()).length > 0)) {
      synth()!.cancel()
      await pause(300, signal)
      if (!signal.aborted) heard = await utter(line, null, rate, signal)
    }
    if (heard === 'silent') {
      dead = english().length === 0
      return 'missing'
    }
    if (heard === 'cut' || signal.aborted) return 'cut'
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

export const hasEnglishVoice = async () => (await loadVoices()).length > 0

/** iOS는 손으로 누른 순간에만 소리를 허용한다. 시작 단추에서 바로 부른다. */
export function unlockAudio() {
  const s = synth()
  if (s && !s.speaking) {
    const silent = new SpeechSynthesisUtterance('.')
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
    dead = false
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
