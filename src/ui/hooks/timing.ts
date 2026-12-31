import { useEffect, useEffectEvent, useLayoutEffect, useState } from 'react'

/** 초가 바뀔 때만 갱신되는 남은 밀리초(최대 total). deadline이 바뀔 때마다 onEnd를 한 번만 부른다. */
export function useCountdown(deadline: number | null, total: number, onEnd: () => void): number {
  const [now, setNow] = useState(() => Date.now())
  const end = useEffectEvent(onEnd)
  useLayoutEffect(() => {
    if (deadline === null) return
    const timer = window.setInterval(() => {
      const at = Date.now()
      setNow((shown) => (Math.ceil((deadline - shown) / 1000) === Math.ceil((deadline - at) / 1000) ? shown : at))
      if (at >= deadline) {
        window.clearInterval(timer)
        end()
      }
    }, 100)
    return () => window.clearInterval(timer)
  }, [deadline])
  return deadline === null ? 0 : Math.min(total, Math.max(0, deadline - now))
}
export function useEvery(ms: number, run: () => void) {
  const tick = useEffectEvent(run)
  useEffect(() => {
    const timer = window.setInterval(() => tick(), ms)
    return () => window.clearInterval(timer)
  }, [ms])
}
/** 1분마다, 그리고 앱으로 돌아올 때 바뀌는 분 번호. 시간이 지나면 달라지는 조회의 기준이다. */
export function useMinute(): number {
  const [minute, setMinute] = useState(() => Math.floor(Date.now() / 60_000))
  useEffect(() => {
    const update = () => setMinute(Math.floor(Date.now() / 60_000))
    const timer = window.setInterval(update, 10_000)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return minute
}
/** 화면이 열려 있는 동안만 유효한 AbortSignal을 넘긴다. */
export function useOnMount(run: (signal: AbortSignal) => void) {
  const start = useEffectEvent(run)
  useEffect(() => {
    const control = new AbortController()
    start(control.signal)
    return () => control.abort()
  }, [])
}
export function useKeys(handler: (key: string) => boolean) {
  const run = useEffectEvent(handler)
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return
      if ((e.key === ' ' || e.key === 'Enter') && /^(BUTTON|A|SUMMARY)$/.test(el.tagName)) return
      if (run(e.key)) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
export function useObjectUrl(blob: Blob | null): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!blob) return
    const next = URL.createObjectURL(blob)
    queueMicrotask(() => setUrl(next))
    return () => {
      URL.revokeObjectURL(next)
      setUrl(null)
    }
  }, [blob])
  return url
}

/** 소리 크기를 막대 그림에 직접 그린다. 초당 여러 번 바뀌므로 React 상태로 두지 않는다. */
export function useLevelBars(ref: { current: HTMLElement | null }, read: () => number) {
  const level = useEffectEvent(read)
  useEffect(() => {
    const timer = window.setInterval(() => {
      const bars = ref.current?.querySelectorAll<HTMLElement>('i')
      if (!bars?.length) return
      for (let i = 0; i < bars.length - 1; i++) bars[i]!.style.setProperty('--v', bars[i + 1]!.style.getPropertyValue('--v'))
      bars[bars.length - 1]!.style.setProperty('--v', String(Math.max(0.05, level())))
    }, 80)
    return () => window.clearInterval(timer)
  }, [ref])
}
