import { expect, it } from 'vitest'
import { shuffled } from '../src/domain/shuffle'

it('빠짐없이 한 번씩 섞고, 바로 앞에 들은 것으로 시작하지 않는다', () => {
  const items = Array.from({ length: 30 }, (_, i) => i)
  for (let n = 0; n < 50; n++) {
    const out = shuffled(items, 7, Math.random)
    expect(out.toSorted((a, b) => a - b)).toEqual(items)
    expect(out[0]).not.toBe(7)
  }
  expect(shuffled([1], 1, Math.random)).toEqual([1])
})
