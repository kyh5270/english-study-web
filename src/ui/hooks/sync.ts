import Dexie from 'dexie'
import { useEffect } from 'react'

const QUIET = 20_000
const GAP = 180_000
const WATCHED = /\/(attempts|cards|voices|drafts|settings|extra|myWords|stars|marks)\//

/** 열 때와 돌아올 때 받고, 공부가 잠시 멈추면 올린다. 화면을 떠날 때는 기다리지 않고 바로 올린다. */
export function useSync(): void {
  useEffect(() => {
    const control = new AbortController()
    let timer = 0
    let last = 0
    let dirty = true
    const run = () => {
      window.clearTimeout(timer)
      const changed = dirty
      dirty = false
      last = Date.now()
      /** 인터넷이 끊겨 이 기능의 파일을 못 받거나 올리지 못했으면 다음 기회에 다시 올린다. */
      void import('../../data/sync').then((m) => m.sync(Date.now(), changed)).then((sent) => { if (!sent) dirty = true }, () => { dirty = true })
    }
    const onChange = (parts: object) => {
      if (!Object.keys(parts).some((k) => WATCHED.test(k))) return
      dirty = true
      window.clearTimeout(timer)
      timer = window.setTimeout(run, Math.max(QUIET, last + GAP - Date.now()))
    }
    Dexie.on('storagemutated', onChange)
    document.addEventListener('visibilitychange', () => { if (!document.hidden || dirty) run() }, { signal: control.signal })
    window.addEventListener('online', run, { signal: control.signal })
    run()
    return () => {
      window.clearTimeout(timer)
      Dexie.on('storagemutated').unsubscribe(onChange)
      control.abort()
    }
  }, [])
}
