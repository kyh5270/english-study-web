import { useEffect, useState } from 'react'
import { canSpeak } from './speech'

/** 시험이나 이어 듣기 중에 화면이 꺼지지 않게 하고, 다른 앱에 다녀온 횟수를 센다. */
export function useExamScreen(active: boolean): number {
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (!active) return
    const control = new AbortController()
    const held: { lock: WakeLockSentinel | null } = { lock: null }
    const hold = async () => {
      if (!('wakeLock' in navigator) || document.hidden) return
      try {
        held.lock = await navigator.wakeLock.request('screen')
        if (control.signal.aborted) await held.lock.release()
      } catch {
        held.lock = null
      }
    }
    void hold()
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) setLeft((n) => n + 1)
      else void hold()
    }, { signal: control.signal })
    return () => {
      control.abort()
      void held.lock?.release()
    }
  }, [active])
  return left
}

/** 브라우저가 기록을 함부로 지우지 않게, 공부한 기록이 생기면 한 번 부탁한다. */
export function useKeepData(studied: boolean): void {
  useEffect(() => {
    if (studied) void navigator.storage?.persist?.().catch(() => false)
  }, [studied])
}

export interface Check { name: string; ok: boolean; help: string }
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

/** 브라우저 이름 대신 실제로 되는 기능을 확인한다. */
export async function checkDevice(): Promise<Check[]> {
  const persisted = (await navigator.storage?.persisted?.().catch(() => false)) ?? false
  const kept = persisted || ((await navigator.storage?.persist?.().catch(() => false)) ?? false)
  const permission = await navigator.permissions?.query({ name: 'microphone' as PermissionName }).then((p) => p.state).catch(() => 'prompt')
  const canRecord = 'mediaDevices' in navigator && 'MediaRecorder' in window
  return [
    { name: '녹음', ok: canRecord && permission !== 'denied', help: canRecord ? '이 사이트의 마이크 권한이 꺼져 있다. 브라우저의 사이트 설정에서 켠다.' : '이 브라우저는 녹음을 지원하지 않는다. 소리 내어 말하고 스스로 채점할 수 있다.' },
    { name: '영어 음성', ok: await canSpeak(), help: '인터넷이 끊겨 있고 기기에도 영어 음성이 없다. 연결한 뒤 다시 연다.' },
    { name: '기록 오래 보관', ok: kept, help: '브라우저가 오래 쓰지 않은 기록을 지울 수 있다. 홈 화면에 설치하고 백업을 자주 받는다.' },
    { name: '화면 꺼짐 방지', ok: 'wakeLock' in navigator, help: '모의시험 전에 기기의 자동 잠금 시간을 늘린다.' },
    { name: '오프라인 사용', ok: 'serviceWorker' in navigator && navigator.serviceWorker.controller !== null, help: '페이지를 한 번 새로 고치면 준비된다. 비공개 창에서는 되지 않는다.' },
    { name: '홈 화면 설치', ok: standalone(), help: '아이폰과 아이패드는 공유 단추에서 "홈 화면에 추가", PC는 주소창의 설치 단추를 쓴다.' },
  ]
}

/** 손으로 만지는 기기는 공유 창으로, PC는 내려받기로 파일을 넘긴다. 사용자가 취소하면 false. */
export async function saveFile(name: string, text: string): Promise<boolean> {
  const file = new File([text], name, { type: 'application/json' })
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return true
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}

/** 저장이 조용히 실패하지 않게, 처리되지 않은 오류를 화면에 알린다. */
export function useSaveFailure(): boolean {
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const onFail = () => setFailed(true)
    window.addEventListener('unhandledrejection', onFail)
    return () => window.removeEventListener('unhandledrejection', onFail)
  }, [])
  return failed
}
