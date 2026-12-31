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
  async open(): Promise<boolean> {
    if (this.stream?.active) return true
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      this.listen(this.stream)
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
    if (!recorder || recorder.state === 'inactive') return Promise.resolve(null)
    return new Promise((resolve) => {
      recorder.onstop = () => resolve(this.chunks.length ? new Blob(this.chunks, { type: recorder.mimeType }) : null)
      recorder.stop()
    })
  }
  close() {
    void this.stop()
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    void this.context?.close()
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
  const start = () => {
    const ok = mic.start()
    setRecording(ok)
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
  return { level, state, recording, open, start, stop, close }
}
