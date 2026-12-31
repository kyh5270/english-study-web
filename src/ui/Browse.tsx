import { useState } from 'react'
import { PartIcon } from './kit'
import { Segments } from './parts'

export interface BrowseItem { id: string; category: string; title: string; detail: string; done: boolean; href: string }
const PAGE = 24
/** 안 해 본 것부터 보여 주는 목록. 분량이 수백 개여도 한 번에 24개만 그린다. */
export function Browse<C extends string>({ items, categories }: { items: readonly BrowseItem[]; categories: Record<C, string> }) {
  const keys = Object.keys(categories) as C[]
  const [category, setCategory] = useState<C>(keys[0]!)
  const [shown, setShown] = useState(PAGE)
  const list = items.filter((i) => i.category === category).sort((a, b) => Number(a.done) - Number(b.done))
  return (
    <section className="stack">
      <div className="row between">
        <Segments label="상황" value={category} options={keys.map((k) => [k, categories[k]] as const)} onChange={(c) => { setCategory(c); setShown(PAGE) }} />
        <p className="muted small">{list.length}개 중 {list.filter((i) => i.done).length}개 해 봄</p>
      </div>
      <ul className="tiles">
        {list.slice(0, shown).map((i) => <li key={i.id}><a className={i.done ? 'tile done' : 'tile'} href={i.href}><PartIcon part={i.category} done={i.done} /><span><strong>{i.title}</strong><span className="muted small">{i.detail}</span></span></a></li>)}
      </ul>
      {list.length > shown && <button type="button" className="btn" style={{ justifySelf: 'center' }} onClick={() => setShown(shown + PAGE)}>{list.length - shown}개 더 보기</button>}
    </section>
  )
}
