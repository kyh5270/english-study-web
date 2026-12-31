import { useEffect, useEffectEvent, useState } from 'react'
import type { Spot } from '../../domain/readalong'
import { shuffled } from '../../domain/shuffle'
import { sentenceOf, type Word } from '../../domain/words'
import { Player, quiet, say, sayKorean, speedNow } from './speech'

export interface ListenHow { example: boolean; meaning: boolean }
type State = 'idle' | 'playing' | 'unavailable'
const GAP = 900
const NEXT = 1500

/** 이어 듣기. 잠금 화면과 차의 재생, 이전, 다음 단추도 같은 일을 한다. */
export function useListen(pool: readonly Word[], how: ListenHow) {
  const [player] = useState(() => new Player())
  const [list, setList] = useState(() => shuffled(pool, undefined, Math.random))
  const [at, setAt] = useState(0)
  const [state, setState] = useState<State>('idle')
  const [spot, setSpot] = useState<Spot | null>(null)
  useEffect(() => () => player.stop(), [player])
  const [looping, setLooping] = useState(false)
  const run = async (from: number) => {
    const signal = player.begin()
    const mine = () => player.owns(signal) && !signal.aborted
    setState('playing')
    let order = list
    let missed = 0
    for (let i = Math.max(0, from); mine(); i += player.looping ? 0 : 1) {
      if (i >= order.length) {
        order = [...order, ...shuffled(pool, order.at(-1), Math.random)]
        setList(order)
      }
      const word = order[i]
      if (!word) break
      setAt(i)
      show(word)
      const heard = await say([{ text: word.en }], signal, speedNow())
      if (heard === 'cut') break
      missed = heard === 'missing' ? missed + 1 : 0
      if (missed > 2) { setState('unavailable'); return }
      await quiet(GAP, signal)
      if (how.meaning && mine()) { await sayKorean(word.ko, signal); await quiet(GAP / 2, signal) }
      if (how.example && word.example && mine()) {
        const said = await say([{ text: sentenceOf(word.example), ...(word.exampleCuts && { cuts: word.exampleCuts }) }], signal, speedNow(), (s) => { if (mine()) setSpot((now) => (now?.start === s?.start ? now : s)) })
        if (mine()) setSpot(null)
        if (said === 'cut') break
      }
      await quiet(NEXT, signal)
    }
    if (player.owns(signal)) { setState('idle'); setSpot(null) }
  }
  const toggle = () => { if (state === 'playing') player.stop(); else void run(at) }
  const repeat = (on: boolean) => { player.loop(on); setLooping(on) }
  /** 켜면 지금 단어를 바로 다시 들려주고 되풀이한다. 끄거나 다음으로 가면 이어서 넘어간다. */
  const loop = () => { repeat(!looping); if (!looping) { setSpot(null); void run(at) } }
  const step = (by: number) => { repeat(false); setSpot(null); void run(at + by) }
  const press = useEffectEvent((what: 'play' | 'pause' | 'next' | 'back') => { if (what === 'next') step(1); else if (what === 'back') step(-1); else if ((what === 'play') !== (state === 'playing')) toggle() })
  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    const keys = [['play', 'play'], ['pause', 'pause'], ['nexttrack', 'next'], ['previoustrack', 'back']] as const
    for (const [key, what] of keys) navigator.mediaSession.setActionHandler(key, () => press(what))
    return () => {
      for (const [key] of keys) navigator.mediaSession.setActionHandler(key, null)
      navigator.mediaSession.metadata = null
    }
  }, [])
  useEffect(() => { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = state === 'playing' ? 'playing' : 'paused' }, [state])
  return { word: list[at], state, spot, toggle, step, loop, looping, first: at === 0 }
}
function show(word: Word) {
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: word.en, artist: word.ko, album: 'English Study' })
}
