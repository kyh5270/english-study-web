/** 다 들을 때까지 같은 것이 다시 나오지 않게 섞는다. 바로 앞에 들은 것이 다음 바퀴의 첫 번째가 되지 않게 한다. */
export function shuffled<T>(items: readonly T[], last: T | undefined, random: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  if (out.length > 1 && out[0] === last) out.push(out.shift()!)
  return out
}
