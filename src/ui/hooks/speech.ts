import { useEffect, useState, useSyncExternalStore } from 'react'
import { liveQuery } from 'dexie'
import { loadVoiceNames } from '../../data/content'
import { db } from '../../data/db'
import { partOf, spotAt, spotOfChar, wordTimes, type Spot } from '../../domain/readalong'
import { cast, spoken, voiceName, voicePath, type Accent, type Line, type Voice } from '../../domain/voice'

export type { Line }
/** 누른 순간에 바로 소리를 내야 하므로 고른 발음을 미리 들고 있는다. */
const watchers = new Set<() => void>()
const changed = () => { for (const tell of watchers) tell() }
let accent: Accent = 'us'
let speed = 1
for (const event of ['online', 'offline']) window.addEventListener(event, changed)
let mine: Voice = 'W'
liveQuery(() => db.settings.get('accent')).subscribe((s) => { accent = s?.value === 'gb' ? 'gb' : 'us'; changed() })
liveQuery(() => db.settings.get('speed')).subscribe((s) => { speed = Number(s?.value ?? 1) })
liveQuery(() => db.settings.get('voice')).subscribe((s) => { mine = s?.value === 'M' ? 'M' : 'W'; changed() })

const MALE = /\b(guy|david|mark|daniel|alex|aaron|arthur|male|oliver|tom|ryan|andrew|brian|evan|nathan)\b/i
const FEMALE = /\b(jenny|aria|zira|samantha|kate|serena|stephanie|martha|karen|moira|female|google us english|victoria|susan|emma|ava|allison|zoe|joelle)\b/i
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

function pickVoice(line: Line, silent?: SpeechSynthesisVoice): SpeechSynthesisVoice | null {
  const list = english().filter((v) => v.voiceURI !== silent?.voiceURI)
  const near = accent === 'gb' ? ['GB', 'AU'] : ['US']
  const pool = near.map((r) => list.filter((v) => v.lang.includes(r))).find((l) => l.length > 0) ?? list
  const [match, wrong] = line.who === 'M' ? [MALE, FEMALE] : [FEMALE, MALE]
  const named = (from: SpeechSynthesisVoice[]) => from.find((v) => match.test(v.name))
  /** 고른 발음에 맞는 성별이 없으면 다른 나라 발음에서라도 찾는다. 성별이 바뀌는 쪽이 더 헷갈린다. */
  const own = named(pool) ?? named(list)
  if (own || silent) return own ?? null
  const rest = pool.filter((v) => !wrong.test(v.name))
  return rest.find((v) => v.default) ?? rest[0] ?? pool[0] ?? null
}

type OnSpot = (spot: Spot | null) => void

type Heard = 'done' | 'silent' | 'cut'
const START_LIMIT = 3000
let held: SpeechSynthesisUtterance | null = null
/** 시작 신호가 없거나 말도 안 되게 빨리 끝나면 소리가 나지 않은 것으로 본다. */
function utter(line: Line, voice: SpeechSynthesisVoice | null, rate: number, signal: AbortSignal, onSpot?: OnSpot): Promise<Heard> {
  return new Promise((resolve) => {
    const s = synth()!
    const u = new SpeechSynthesisUtterance(spoken(line.text))
    held = u
    if (voice) u.voice = voice
    u.lang = voice?.lang ?? (accent === 'gb' ? 'en-GB' : 'en-US')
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
    if (onSpot) {
      const words = wordTimes(line.text, line.cuts)
      u.onboundary = (e) => { if (e.name !== 'sentence') onSpot(spotOfChar(words, u.text, e.charIndex)) }
    }
    u.onend = () => finish(startedAt > 0 && performance.now() - startedAt > 60 ? 'done' : 'silent')
    u.onerror = () => finish(startedAt > 0 ? 'cut' : 'silent')
    signal.addEventListener('abort', stop)
    s.resume()
    s.speak(u)
  })
}

/** 요소 하나를 계속 쓴다. iOS는 손으로 한 번 재생한 요소만 이어서 소리를 내게 한다. */
let track: HTMLAudioElement | null = null
let recorded: Awaited<ReturnType<typeof loadVoiceNames>> | null = null
void loadVoiceNames().then((names) => { recorded = names; changed() }, () => undefined)
/** 파일이 없는 말은 누른 순간에 바로 기기 음성으로 읽는다. 파일을 기다린 뒤에는 iOS가 소리를 막는다. */
const hasFile = (line: Line) => navigator.onLine && (recorded?.[accent].has(voiceName(line).slice(0, 8)) ?? false)
/** 고른 목소리의 녹음이 없으면 다른 성별로 바꾸지 않고 기기 음성으로 읽는다. */
const pickLine = (raw: Line): Line => cast(raw, mine)
const watch = (tell: () => void) => {
  watchers.add(tell)
  return () => { watchers.delete(tell) }
}
/** 아직 녹음이 없어서 기기 음성으로 읽을 말이 있는가. */
export const useDeviceVoice = (lines: readonly Line[]) => useSyncExternalStore(watch, () => recorded !== null && lines.some((l) => !hasFile(pickLine(l))))
const LOAD_LIMIT = 5000
const file = (path: string) => `${import.meta.env.BASE_URL}${path}`
/** 따로 둔 음성도 같은 주소 아래에 있어 앱의 보안 규칙을 바꾸지 않아도 된다. */
const fileOf = (line: Line) => (recorded?.[accent].get(voiceName(line).slice(0, 8)) === 'more' ? `/english-study-voice/${voicePath(line, accent)}` : file(voicePath(line, accent)))
/** 낱말이 들리는 때는 어림한 값이라 앞뒤로 더 들려준다. 지문 40편으로 재면 낱말의 95%가 0.56초 안에서 맞는다. */
const AROUND = 0.6
/** 미리 만들어 둔 음성 파일을 읽는다. 파일이 없거나 연결이 끊겨 소리가 시작되지 않으면 silent다. */
function playFile(line: Line, rate: number, signal: AbortSignal, onSpot?: OnSpot, part?: Spot): Promise<Heard> {
  const el = (track ??= new Audio())
  return new Promise((resolve) => {
    const life = new AbortController()
    let started = false
    const words = onSpot || part ? wordTimes(line.text, line.cuts) : []
    const range = part ? partOf(words, part) : null
    let frame = 0
    const follow = () => {
      onSpot?.(spotAt(words, el.currentTime, el.duration))
      frame = window.requestAnimationFrame(follow)
    }
    const finish = (heard: Heard) => {
      if (life.signal.aborted) return
      window.cancelAnimationFrame(frame)
      life.abort()
      window.clearTimeout(late)
      if (heard !== 'done' || range) el.pause()
      resolve(heard)
    }
    const failed = () => finish(signal.aborted || started ? 'cut' : 'silent')
    const late = window.setTimeout(failed, LOAD_LIMIT)
    const on = { signal: life.signal }
    el.addEventListener('playing', () => { started = true; window.clearTimeout(late); if (onSpot && !frame) follow() }, on)
    if (range) {
      el.addEventListener('loadedmetadata', () => { el.currentTime = Math.max(0, range[0] * el.duration - AROUND) }, on)
      el.addEventListener('timeupdate', () => { if (started && el.currentTime > range[1] * el.duration + AROUND) finish('done') }, on)
    }
    el.addEventListener('ended', () => finish('done'), on)
    el.addEventListener('error', failed, on)
    el.addEventListener('pause', () => { if (!el.ended && el.paused) failed() }, on)
    signal.addEventListener('abort', failed, on)
    el.src = fileOf(line)
    el.defaultPlaybackRate = rate
    el.playbackRate = rate
    el.play().catch(failed)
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
export async function say(lines: readonly Line[], signal: AbortSignal, rate = 1, onSpot?: OnSpot): Promise<Said> {
  if (synth()?.speaking || synth()?.pending) await clear(signal)
  for (const [i, raw] of lines.entries()) {
    const line = pickLine(raw)
    if (signal.aborted) return 'cut'
    if (i > 0) await pause(350, signal)
    if (hasFile(line)) {
      const played = await playFile(line, rate, signal, onSpot)
      if (played === 'done') continue
      if (played === 'cut' || signal.aborted) return 'cut'
    }
    if (!synth() || dead) return 'missing'
    const voice = pickVoice(line)
    let heard = await utter(line, voice, rate, signal, onSpot)
    /** 고른 음성이 조용하면 같은 성별의 다른 음성을 먼저 써 본다. */
    const spare = heard === 'silent' && voice ? pickVoice(line, voice) : null
    if (spare && !signal.aborted) {
      synth()!.cancel()
      await pause(300, signal)
      if (!signal.aborted) heard = await utter(line, spare, rate, signal, onSpot)
    }
    if (heard === 'silent' && (voice || (await loadVoices()).length > 0)) {
      synth()!.cancel()
      await pause(300, signal)
      if (!signal.aborted) heard = await utter(line, null, rate, signal, onSpot)
    }
    if (heard === 'silent') {
      dead = english().length === 0
      return 'missing'
    }
    if (heard === 'cut' || signal.aborted) return 'cut'
  }
  return 'done'
}
/** 긴 글 가운데 한 곳만 읽는다. 녹음이 없으면 그 말만 기기 음성으로 읽는다. */
export async function sayPart(raw: Line, part: Spot, signal: AbortSignal): Promise<Said> {
  const line = pickLine(raw)
  const heard = hasFile(line) ? await playFile(line, speed, signal, undefined, part) : 'silent'
  if (heard !== 'silent') return heard
  return say([{ ...raw, text: raw.text.slice(part.start, part.end) }], signal, speed)
}
export const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, ms)
    signal.addEventListener('abort', () => { window.clearTimeout(timer); resolve() }, { once: true })
  })

/** 파일로 만든 조용한 소리를 틀어 쉰다. 화면이 꺼져도 소리가 이어지고 있어야 기기가 앱을 멈추지 않는다. */
export async function quiet(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return
  const el = (track ??= new Audio())
  /** 중단하면 그 자리에서 멈춘다. 늦게 멈추면 같은 요소로 이미 틀기 시작한 다음 녹음을 끊는다. */
  const end = () => { el.loop = false; el.pause() }
  signal.addEventListener('abort', end, { once: true })
  el.src = file('voice/silent.mp3')
  el.loop = true
  void el.play().catch(() => undefined)
  await pause(ms, signal)
  if (signal.aborted) return
  signal.removeEventListener('abort', end)
  end()
}
/** 한국어 뜻은 기기 음성으로 읽는다. 없거나 막히면 그냥 넘어간다. */
export function sayKorean(text: string, signal: AbortSignal): Promise<void> {
  const s = synth()
  const voice = s?.getVoices().find((v) => v.lang.startsWith('ko'))
  if (!s || !voice) return Promise.resolve()
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text)
    const finish = () => { window.clearTimeout(limit); signal.removeEventListener('abort', stop); resolve() }
    const stop = () => { s.cancel(); finish() }
    let limit = window.setTimeout(stop, 1500)
    u.voice = voice
    u.lang = 'ko-KR'
    u.onstart = () => { window.clearTimeout(limit); limit = window.setTimeout(stop, 3000 + text.length * 250) }
    u.onend = finish
    u.onerror = finish
    signal.addEventListener('abort', stop)
    s.speak(u)
  })
}
export const speedNow = () => speed

export class Player {
  static speaking: Player | null = null
  control: AbortController | null = null
  looping = false
  begin(): AbortSignal {
    Player.speaking?.stop()
    Player.speaking = this
    this.control = new AbortController()
    return this.control.signal
  }
  stop() { this.control?.abort() }
  loop(on: boolean) { this.looping = on }
  owns(signal: AbortSignal) { return this.control?.signal === signal }
}

export const canSpeak = async () => navigator.onLine || (await loadVoices()).length > 0

/** iOS는 손으로 누른 순간에만 소리를 허용한다. 시작 단추에서 바로 부른다. */
export function unlockAudio() {
  track ??= new Audio()
  if (track.paused) {
    track.src = file('voice/silent.mp3')
    void track.play().catch(() => undefined)
  }
  const s = synth()
  if (s && !s.speaking) {
    const silent = new SpeechSynthesisUtterance('.')
    silent.volume = 0
    s.speak(silent)
  }
  void context()?.resume().catch(() => undefined)
}

const LOOP_GAP = 900
/** follow를 켜면 지금 읽는 낱말의 자리를 spot으로 알려 준다. */
export function useSay(follow = false) {
  const [state, setState] = useState<'idle' | 'playing' | 'unavailable' | 'cut'>('idle')
  const [player] = useState(() => new Player())
  const [spot, setSpot] = useState<Spot | null>(null)
  const [looping, setLooping] = useState(false)
  useEffect(() => () => player.stop(), [player])
  const stop = () => player.stop()
  const run = async (lines: readonly Line[], rate: number | undefined, again: boolean): Promise<void> => {
    const signal = player.begin()
    setState('playing')
    setLooping(again)
    dead = false
    let said: Said
    do {
      said = await say(lines, signal, rate ?? speed, follow ? (next) => { if (player.owns(signal)) setSpot((now) => (now?.start === next?.start ? now : next)) } : undefined)
      if (again && said === 'done' && !signal.aborted) { if (player.owns(signal)) setSpot(null); await quiet(LOOP_GAP, signal) }
    } while (again && said === 'done' && !signal.aborted)
    if (player.owns(signal)) setLooping(false)
    if (player.owns(signal)) setSpot(null)
    if (player.owns(signal)) setState(said === 'done' || signal.aborted ? 'idle' : said === 'missing' ? 'unavailable' : 'cut')
  }
  const play = (lines: readonly Line[], rate?: number) => run(lines, rate, false)
  /** 멈출 때까지 같은 말을 되풀이한다. 도는 동안 바꾼 목소리와 속도는 다음 번부터 따른다. */
  const loop = (lines: readonly Line[]) => run(lines, undefined, true)
  return { state, spot, looping, play, loop, stop }
}

let audio: AudioContext | null = null
export function context(): AudioContext | null {
  try {
    return (audio ??= new AudioContext())
  } catch {
    return null
  }
}
export function beep(high = true) {
  const out = context()
  if (!out) return
  if (out.state !== 'running') void out.resume().catch(() => undefined)
  const osc = out.createOscillator()
  const gain = out.createGain()
  osc.frequency.value = high ? 880 : 520
  gain.gain.setValueAtTime(0.15, out.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.001, out.currentTime + 0.35)
  osc.connect(gain).connect(out.destination)
  osc.start()
  osc.stop(out.currentTime + 0.35)
}
