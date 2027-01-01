import type { HeardWord } from '../domain/heard'
import type { EarFiles } from './hear'

export interface Job { files: EarFiles; sound: Float32Array<ArrayBuffer> }
export type Reply = { words: HeardWord[] } | { error: string; broken: boolean }
interface Engine {
  memory: WebAssembly.Memory
  tinyasr_alloc(n: number): number
  tinyasr_load(asr: number, asrLength: number, vad: number, vadLength: number, error: number, errorLength: number): number
  tinyasr_file_new(models: number, lang: number, beam: number, error: number, errorLength: number): number
  tinyasr_file_push(file: number, sound: number, n: number): void
  tinyasr_file_finish(file: number): void
  tinyasr_file_next(file: number): number
}
const unzip = async (b: ArrayBuffer) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
const ERROR = 512
/** 내려받은 파일이 깨져 읽지 못했다. */
class Broken extends Error {}

/** 한 번 쓰고 통째로 버리는 일꾼이라 빌린 메모리를 따로 돌려주지 않는다. */
async function hear({ files, sound }: Job): Promise<HeardWord[]> {
  const [asr, vad] = await Promise.all([unzip(files.asr), unzip(files.vad)]).catch((e: unknown) => { throw new Broken(String(e)) })
  const { instance } = await WebAssembly.instantiate(files.wasm, { env: { now: () => performance.now() / 1000 } })
  const x = instance.exports as unknown as Engine
  const put = (b: Uint8Array) => { const p = x.tinyasr_alloc(b.length); if (!p) throw new Error('메모리 부족'); new Uint8Array(x.memory.buffer).set(b, p); return p }
  const read = (p: number) => { const m = new Uint8Array(x.memory.buffer); return new TextDecoder().decode(m.slice(p, m.indexOf(0, p))) }
  const error = put(new Uint8Array(ERROR))
  const models = x.tinyasr_load(put(asr), asr.length, put(vad), vad.length, error, ERROR)
  if (!models) throw new Broken(read(error))
  const file = x.tinyasr_file_new(models, put(new TextEncoder().encode('en\0')), 0, error, ERROR)
  if (!file) throw new Error(read(error))
  x.tinyasr_file_push(file, put(new Uint8Array(sound.buffer)), sound.length)
  x.tinyasr_file_finish(file)
  const words: HeardWord[] = []
  for (let p = x.tinyasr_file_next(file); p; p = x.tinyasr_file_next(file)) words.push(...(JSON.parse(read(p)) as HeardWord[]))
  return words.map((w) => ({ text: w.text.trim(), start: w.start, end: w.end })).filter((w) => w.text)
}
const reply = (r: Reply) => postMessage(r)
addEventListener('message', (e: MessageEvent<Job>) => { hear(e.data).then((words) => reply({ words }), (error: unknown) => reply({ error: String(error), broken: error instanceof Broken })) })
