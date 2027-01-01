import { useEffect, useState } from 'react'
import { peaks } from '../../domain/peaks'

export interface Take { blob: Blob; seconds: number; peaks: number[] }
export type MicState = 'unknown' | 'ready' | 'blocked'

async function measure(blob: Blob): Promise<number[]> {
  const context = new AudioContext()
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer())
    return peaks(decoded.getChannelData(0))
  } catch {
    return []
  } finally {
    await context.close()
  }
}

class Mic {
  stream: MediaStream | null = null
  recorder: MediaRecorder | null = null
  chunks: Blob[] = []
  startedAt = 0
  context: AudioContext | null = null
  analyser: AnalyserNode | null = null
  allowed = false
  opening: Promise<boolean> | null = null
  turn = 0
  open(): Promise<boolean> {
    if (this.stream?.active) return Promise.resolve(true)
    return (this.opening ??= this.ask(this.turn).finally(() => { this.opening = null }))
  }
  /** 권한을 묻는 사이 화면을 떠났으면 받은 마이크를 바로 끈다. */
  async ask(turn: number): Promise<boolean> {
    void this.context?.close().catch(() => undefined)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (turn !== this.turn) {
        stream.getTracks().forEach((t) => t.stop())
        return false
      }
      this.stream = stream
      this.listen(stream)
      this.allowed = true
      return true
    } catch {
      return false
    }
  }
  listen(stream: MediaStream) {
    try {
      this.context = new AudioContext()
      this.analyser = this.context.createAnalyser()
      this.analyser.fftSize = 512
      this.context.createMediaStreamSource(stream).connect(this.analyser)
    } catch {
      this.analyser = null
    }
  }
  level(): number {
    if (!this.analyser) return 0
    const data = new Float32Array(this.analyser.fftSize)
    this.analyser.getFloatTimeDomainData(data)
    return Math.min(1, Math.sqrt(data.reduce((s, v) => s + v * v, 0) / data.length) * 5)
  }
  start(): boolean {
    if (!this.stream?.active) return false
    if (this.recorder?.state === 'recording') return true
    try {
      this.chunks = []
      const recorder = new MediaRecorder(this.stream)
      recorder.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data) }
      recorder.start()
      this.recorder = recorder
      this.startedAt = Date.now()
      return true
    } catch {
      return false
    }
  }
  stop(): Promise<Blob | null> {
    const recorder = this.recorder
    this.recorder = null
    const collect = () => (recorder && this.chunks.length ? new Blob(this.chunks, { type: recorder.mimeType }) : null)
    if (!recorder || recorder.state === 'inactive') return Promise.resolve(collect())
    return new Promise((resolve) => {
      recorder.onstop = () => resolve(collect())
      recorder.stop()
    })
  }
  close() {
    this.turn += 1
    this.opening = null
    void this.stop()
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    void this.context?.close().catch(() => undefined)
    this.context = null
    this.analyser = null
  }
}

export function useRecorder() {
  const [mic] = useState(() => new Mic())
  const [state, setState] = useState<MicState>('unknown')
  const [recording, setRecording] = useState(false)
  useEffect(() => () => mic.close(), [mic])
  const open = async () => {
    const ok = await mic.open()
    setState(ok ? 'ready' : 'blocked')
    return ok
  }
  /** 전화나 이어폰 분리로 끊긴 마이크를 다음 문항 전에 다시 연다. */
  const revive = async () => {
    if (mic.allowed && !mic.stream?.active) await open()
  }
  const start = () => {
    const ok = mic.start()
    setRecording(ok)
    if (!ok) setState('blocked')
    return ok
  }
  const stop = async (): Promise<Take | null> => {
    const seconds = Math.max(1, Math.round((Date.now() - mic.startedAt) / 1000))
    const blob = await mic.stop()
    setRecording(false)
    return blob ? { blob, seconds, peaks: await measure(blob) } : null
  }
  const close = () => mic.close()
  const level = () => mic.level()
  return { level, state, recording, open, revive, start, stop, close }
}
