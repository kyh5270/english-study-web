export const PEAK_COUNT = 24
/** 녹음 표본을 0~1 사이 막대 24개로 줄인다. */
export function peaks(samples: ArrayLike<number>, count = PEAK_COUNT): number[] {
  const size = Math.max(1, Math.floor(samples.length / count))
  const out = Array.from({ length: count }, (_, i) => {
    let sum = 0
    let n = 0
    for (let j = i * size; j < Math.min((i + 1) * size, samples.length); j++) { sum += samples[j]! ** 2; n++ }
    return n ? Math.sqrt(sum / n) : 0
  })
  const max = Math.max(...out)
  return out.map((v) => (max > 0.001 ? Math.round((v / max) * 100) / 100 : 0))
}
