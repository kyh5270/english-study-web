import { useState } from 'react'

class Gate {
  last: string | null = null
  async run(name: string | number, work: () => Promise<void>): Promise<void> {
    if (this.last === String(name)) return
    this.last = String(name)
    try {
      await work()
    } catch (e) {
      this.last = null
      throw e
    }
  }
}
class Latch {
  shut = false
  close(): boolean {
    if (this.shut) return false
    this.shut = true
    return true
  }
}
/** 끝난 뒤 늦게 도착한 저장을 막는 빗장. 화면이 다시 그려지기를 기다리지 않고 바로 닫힌다. */
export const useLatch = () => useState(() => new Latch())[0]
/** 저장 단추를 빠르게 두 번 눌러도 같은 일(name)은 한 번만 한다. 실패하면 다시 누를 수 있다. */
export function useOnce() {
  const [gate] = useState(() => new Gate())
  return (name: string | number, work: () => Promise<void>) => gate.run(name, work)
}
