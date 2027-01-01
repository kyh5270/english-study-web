/** 받아쓰기 엔진(TinyASR)과 영어 모델을 음성 저장소에서 한 번 받아 기기에 두고 쓴다. 보내는 내용은 없다. */
const HOME = '/english-study-voice/hear/1/'
const STORE = 'hear-1'
export const EAR_FILES = { asr: ['en.tzf.gz', 33400935], vad: ['vad.onnx.gz', 1936861], fast: ['engine-fast.wasm', 817599], plain: ['engine.wasm', 822338] } as const
type EarFile = keyof typeof EAR_FILES
export type EarFiles = Record<'asr' | 'vad' | 'wasm', ArrayBuffer>
export const EAR_MB = 36

const store = () => ('caches' in globalThis ? caches.open(STORE).catch(() => null) : Promise.resolve(null))
/** 받아쓸 때 필요한 파일이 모두 기기에 있는가. */
export async function hasEar(): Promise<boolean> {
  const box = await store()
  const has = async (f: EarFile) => Boolean(await box?.match(HOME + EAR_FILES[f][0]))
  const [asr, vad, fast] = await Promise.all([has('asr'), has('vad'), has('fast')])
  return asr && vad && fast
}
/** 깨진 파일을 버려 다음에 다시 받게 한다. */
export const dropEar = async () => { if ('caches' in globalThis) await caches.delete(STORE).catch(() => false) }

async function load(file: EarFile, signal: AbortSignal, onBytes: (n: number, fresh: boolean) => void): Promise<ArrayBuffer> {
  const [name, size] = EAR_FILES[file]
  const box = await store()
  const kept = await box?.match(HOME + name)
  const bytes = kept ? await kept.arrayBuffer() : null
  if (bytes?.byteLength === size) {
    onBytes(size, false)
    return bytes
  }
  const res = await fetch(HOME + name, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
  if (!res.ok || !res.body) throw new Error(`${name} ${res.status}`)
  const out = new Uint8Array(size)
  const reader = res.body.getReader()
  let at = 0
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    if (at + part.value.length > size) throw new Error(`${name} 길이`)
    out.set(part.value, at)
    at += part.value.length
    onBytes(part.value.length, true)
  }
  if (at !== size) throw new Error(`${name} 길이`)
  /** 저장 공간이 모자라면 이번에만 쓰고 다음에 다시 받는다. */
  await box?.put(HOME + name, new Response(out)).catch(() => undefined)
  return out.buffer
}
/** 빠른 명령을 못 쓰는 기기에서는 기본 엔진으로 바꾼다. 실제로 내려받을 때만 진행을 알린다. */
export async function loadEar(signal: AbortSignal, onProgress: (share: number) => void): Promise<EarFiles> {
  let got = 0
  const total = EAR_FILES.asr[1] + EAR_FILES.vad[1] + EAR_FILES.fast[1]
  const count = (n: number, fresh: boolean) => { got += n; if (fresh) onProgress(Math.min(1, got / total)) }
  const [asr, vad, fast] = await Promise.all([load('asr', signal, count), load('vad', signal, count), load('fast', signal, count)])
  signal.throwIfAborted()
  return { asr, vad, wasm: WebAssembly.validate(fast) ? fast : await load('plain', signal, () => undefined) }
}
