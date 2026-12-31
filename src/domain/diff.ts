export interface DiffPart { kind: 'same' | 'add' | 'del'; text: string }

/** 단어 단위 최장 공통 부분열 비교 */
export function wordDiff(before: string, after: string): DiffPart[] {
  const a = before.trim().split(/\s+/).filter(Boolean)
  const b = after.trim().split(/\s+/).filter(Boolean)
  const w = b.length + 1
  const t = new Uint16Array((a.length + 1) * w)
  const at = (i: number, j: number) => t[i * w + j] ?? 0
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      t[i * w + j] = a[i] === b[j] ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1))
  const out: DiffPart[] = []
  const push = (kind: DiffPart['kind'], text: string) => {
    const last = out.at(-1)
    if (last?.kind === kind) last.text += ` ${text}`
    else out.push({ kind, text })
  }
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { push('same', a[i]!); i++; j++ }
    else if (i < a.length && (j === b.length || at(i + 1, j) >= at(i, j + 1))) push('del', a[i++]!)
    else push('add', b[j++]!)
  }
  return out
}
export const wordCount = (s: string): number => s.trim().split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length
