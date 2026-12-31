import { startTransition, useSyncExternalStore } from 'react'

const read = () => window.location.hash.replace(/^#\/?/, '')
const listeners = new Set<() => void>()
let current = read()
window.addEventListener('hashchange', () => {
  startTransition(() => {
    current = read()
    listeners.forEach((l) => l())
  })
  window.scrollTo(0, 0)
})
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => { listeners.delete(l) }
}
export const useRoute = (): string[] => useSyncExternalStore(subscribe, () => current).split('/').filter(Boolean)
export const go = (path: string) => { window.location.hash = `/${path}` }
