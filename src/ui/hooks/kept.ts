import { useState } from 'react'

const seen = new Map<string, unknown>()
/** 하나를 보고 돌아왔을 때 고르던 자리를 지킨다. 앱을 다시 열면 처음부터다. */
export function useKept<T>(name: string, initial: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => (seen.has(name) ? seen.get(name) as T : initial))
  return [value, (next) => { seen.set(name, next); setValue(next) }]
}
