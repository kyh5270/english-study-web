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
/** 이어 하기가 지금 화면과 같은 주소이면 브라우저는 아무 일도 하지 않는다. 그때는 화면을 새로 연다. */
let visit = 0
document.addEventListener('click', (e) => {
  const link = e.target instanceof Element ? e.target.closest('main a[href^="#"]') : null
  if (!link || link.getAttribute('href') !== window.location.hash) return
  e.preventDefault()
  visit += 1
  listeners.forEach((l) => l())
  window.scrollTo(0, 0)
})
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => { listeners.delete(l) }
}
export const useRoute = (): string[] => useSyncExternalStore(subscribe, () => current).split('/').filter(Boolean)
export const useVisit = (): number => useSyncExternalStore(subscribe, () => visit)
export const go = (path: string) => { window.location.hash = `/${path}` }
