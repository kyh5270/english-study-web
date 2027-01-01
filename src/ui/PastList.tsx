import type { ReactNode } from 'react'
import { useKept } from './hooks/kept'

const PAGE = 24
/** 했던 것의 목록. 이름(name)마다 펼친 만큼을 기억한다. */
export function Rows<T extends { key: string }>({ name, items, children }: { name: string; items: readonly T[]; children: (item: T) => ReactNode }) {
  const [shown, setShown] = useKept(`rows:${name}`, PAGE)
  return (
    <>
      <ul className="tiles past">{items.slice(0, shown).map((i) => <li key={i.key}>{children(i)}</li>)}</ul>
      {items.length > shown && <button type="button" className="btn" style={{ justifySelf: 'center' }} onClick={() => setShown(shown + PAGE)}>{items.length - shown}개 더 보기</button>}
    </>
  )
}
export const Nothing = ({ href, go = '풀러 가기', children }: { href: string; go?: string; children: ReactNode }) => <div className="note stack tight"><p>{children}</p><div className="row"><a className="btn" href={href}>{go}</a></div></div>
/** 과목 첫 화면에서 했던 것으로 들어가는 자리 */
export const AgainDoor = ({ href, title, children }: { href: string; title: string; children: ReactNode }) => <section className="study-doors" aria-label={title}><a className="door-card soft" href={href}><strong>{title}</strong><span>{children}</span></a></section>
