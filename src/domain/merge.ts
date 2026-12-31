type Key<T> = (row: T) => string
type Stamp<T> = (row: T) => number
export interface Gone { id: string; at: number }

/** 상대 기기에서 가져올 행. 시각이 같으면 tie가 큰 쪽을, 그것도 같고 내용만 다르면 두 기기가 같은 쪽을 고르도록 글자 순서로 정한다. */
export function toTake<T>(mine: readonly T[], theirs: readonly T[], key: Key<T>, stamp: Stamp<T>, tie: Stamp<T> = () => 0): T[] {
  const own = new Map(mine.map((row) => [key(row), row]))
  return theirs.filter((row) => {
    const before = own.get(key(row))
    if (before === undefined) return true
    const gap = stamp(row) - stamp(before) || tie(row) - tie(before)
    return gap > 0 || (gap === 0 && JSON.stringify(row) > JSON.stringify(before))
  })
}
/** 지운 뒤에 다시 넣지 않은 행 */
export function isGone<T>(gone: readonly Gone[], key: Key<T>, stamp: Stamp<T>): (row: T) => boolean {
  const at = new Map(gone.map((g) => [g.id, g.at]))
  return (row) => stamp(row) <= (at.get(key(row)) ?? -1)
}
