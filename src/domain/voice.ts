export type Speaker = 'M' | 'W' | 'N'
/** us는 미국, gb는 영국 발음이다. */
export type Accent = 'us' | 'gb'
export const SPEEDS = [0.7, 0.8, 0.9, 1, 1.1, 1.2] as const
/** 고를 수 있는 목소리. W는 여성, M은 남성이다. */
export type Voice = 'W' | 'M'
/** who가 없으면 고른 목소리로, other면 그 반대 목소리로 읽는다. cuts는 끊어 읽는 자리다. */
export interface Line { who?: Speaker; other?: true; text: string; cuts?: readonly number[] }
export const cast = (line: Line, mine: Voice): Line => (line.who ? line : { ...line, who: (mine === 'W') === !line.other ? 'W' : 'M' })

/** 화면 표기를 읽을 말로 바꾼다. 물결표와 줄임표 자리, 억양을 보이는 화살표는 읽지 않는다. */
export const spoken = (text: string): string => text.replace(/\([^)]*\)/g, ' ').replace(/(^|\s)-ing\b/g, ' ').replace(/~|\.{3}(?:ing\b)?|…|[\u2190-\u21ff]/g, ' ').replace(/\s+/g, ' ').replace(/ ([,.?!])/g, '$1').trim()
/** 읽을 말과 목소리로 정해지는 음성 파일 이름(FNV-1a 두 벌, 64비트). */
export function voiceName({ who = 'W', text }: Line): string {
  const s = `${who}|${spoken(text)}`
  let a = 0x811c9dc5
  let b = 0x9e3779b9
  for (let i = 0; i < s.length; i++) {
    a = Math.imul(a ^ s.charCodeAt(i), 0x01000193)
    b = Math.imul(b ^ s.charCodeAt(i), 0x5bd1e995) ^ (b >>> 13)
  }
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, '0')
  return hex(a) + hex(b)
}
export const voicePath = (line: Line, accent: Accent): string => { const n = voiceName(line); return `${accent === 'gb' ? 'voice-gb' : 'voice'}/${n.slice(0, 2)}/${n.slice(2)}.mp3` }
