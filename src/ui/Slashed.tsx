import { Fragment } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import { setSetting } from '../data/store'

/** 끊어 읽기 표시를 켰는지. 처음에는 켜 둔다. */
export const useSlashes = (): boolean => useLiveQuery(async () => (await db.settings.get('slashes'))?.value !== false, []) ?? true

export function SlashToggle({ on }: { on: boolean }) {
  return <button type="button" className="slash-toggle" aria-pressed={on} onClick={() => void setSetting('slashes', !on)}><i aria-hidden="true">/</i>끊어 읽기</button>
}

/** from은 문장 전체에서 이 조각이 시작하는 자리다. cuts 자리의 빈칸 뒤에 빗금을 넣는다. */
export function Slashed({ text, cuts, from = 0 }: { text: string; cuts: readonly number[]; from?: number }) {
  const here = cuts.map((c) => c - from).filter((c) => c >= 0 && c < text.length)
  const edges = [0, ...here.map((c) => c + 1), text.length]
  return <>{edges.slice(0, -1).map((start, i) => <Fragment key={start}>{i > 0 && <i className="slash" aria-hidden="true">/ </i>}{text.slice(start, edges[i + 1])}</Fragment>)}</>
}
