import { wordDiff } from '../domain/diff'

/** 초안에서 무엇을 빼고 넣었는지 보여 준다. */
export const Changes = ({ first, revised }: { first: string; revised: string }) => <p className="en sheet" lang="en">{wordDiff(first, revised).map((p, i) => p.kind === 'same' ? <span key={i}>{p.text} </span> : p.kind === 'add' ? <ins key={i}>{p.text} </ins> : <del key={i}>{p.text} </del>)}</p>
