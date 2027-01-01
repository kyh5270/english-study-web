import { use, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { loadWriting } from '../data/content'
import { db, type Draft } from '../data/db'
import { attemptsOf, saveAttempts } from '../data/store'
import type { WritingTask } from '../domain/content'
import { useOnMount } from '../ui/hooks/timing'
import { useOnce } from '../ui/hooks/once'
import { wordCount } from '../domain/diff'
import { FeedbackBox } from '../ui/FeedbackBox'
import { Browse } from '../ui/Browse'
import { NextPlan } from '../ui/Finish'
import { Bar, Head, Loading } from '../ui/kit'
import { Phrases } from '../ui/parts'
import { AgainDoor } from '../ui/PastList'
import { Changes } from '../ui/Changes'
import { PastText, PastWriting } from './PastWriting'

const CATEGORY = { daily: '일상', email: '메일', report: '보고', opinion: '의견' } as const

export default function Writing({ path }: { path: string[] }) {
  const tasks = use(loadWriting())
  const data = useLiveQuery(async () => ({ drafts: new Map((await db.drafts.toArray()).map((d) => [d.taskId, d])), attempts: await attemptsOf('writing') }), [])
  if (!data) return <Loading />
  const { drafts, attempts } = data
  if (path[0] === 'again') {
    const old = tasks.find((t) => t.id === path[1])
    if (old && path[2] === 'go') return <Task key={path.join('/')} first={old} drafts={drafts} blank back={`#/writing/again/${old.id}`} />
    const all = [...drafts.values()]
    return old ? <PastText task={old} drafts={all} attempts={attempts} /> : <PastWriting tasks={tasks} drafts={all} attempts={attempts} />
  }
  const seen = (t: WritingTask) => { const d = drafts.get(t.id); return !d ? 1 : d.done ? 1 + d.at : 0 }
  const next = path[0] === 'next' ? tasks.filter((t) => t.category === path[1]).sort((a, b) => seen(a) - seen(b))[0] : undefined
  const task = next ?? tasks.find((t) => t.id === path[0])
  if (task) return <Task key={path.join('/')} first={task} drafts={drafts} blank={next !== undefined} />
  return (
    <div className="stack wide">
      <Head title="작문">초안을 쓰고, 예시와 견준 뒤, 내 글을 직접 고친다.</Head>
      <AgainDoor href="#/writing/again" title="했던 글 다시 쓰기">지난 글을 읽고 골라서 한 번 더</AgainDoor>
      <Browse categories={CATEGORY} items={tasks.map((t) => { const d = drafts.get(t.id); return { id: t.id, category: t.category, title: t.title, detail: d && !d.done ? '쓰는 중' : `${t.minWords}단어 이상`, done: d?.done ?? false, href: `#/writing/${t.id}` } })} />
    </div>
  )
}

const BLANK = { first: '', revised: '', done: false, at: 0 }
function Task({ first: initial, drafts, blank, back = '#/writing' }: { back?: string; first: WritingTask; drafts: ReadonlyMap<string, Draft>; blank: boolean }) {
  /** 계획이 고른 다음 과제는 초안이 바뀔 때마다 달라진다. 글은 늘 처음 연 과제의 것만 받는다. */
  const [task] = useState(initial)
  const saved = drafts.get(task.id)
  /** 계획에서 다시 만난 과제는 지난 글과 예시를 가리고 새로 쓴다. 지난 글은 따로 남긴다. */
  const [old] = useState(blank && saved?.done ? saved : null)
  const [draft, setDraft] = useState<Draft>(saved && !old ? saved : { ...BLANK, taskId: task.id })
  const [known, setKnown] = useState(saved?.at ?? 0)
  const [taken, setTaken] = useState(false)
  const once = useOnce()
  const [stage, setStage] = useState<'draft' | 'revise' | 'done'>(draft.done ? 'done' : draft.revised ? 'revise' : 'draft')
  const [met, setMet] = useState<ReadonlySet<number>>(new Set())
  const [startedAt, setStartedAt] = useState(() => Date.now())
  const [past, setPast] = useState(draft.done)
  const archive = (d: Draft) => db.drafts.put({ ...d, taskId: `${task.id}@${d.at}` })
  useOnMount(() => { if (old) void archive(old) })
  if (saved && saved.at > known) {
    setKnown(saved.at)
    if (saved.at > draft.at) {
      setDraft(saved)
      setTaken(true)
      setPast(saved.done)
      setStage(saved.done ? 'done' : saved.revised ? 'revise' : 'draft')
    }
  }
  const again = async () => {
    await archive(draft)
    setDraft({ ...BLANK, taskId: task.id })
    setMet(new Set())
    setStartedAt(Date.now())
    setPast(false)
    setStage('draft')
  }
  const save = (d: Draft) => {
    const next = { ...d, at: Date.now() }
    setDraft(next)
    void db.drafts.put(next)
  }
  const words = wordCount(stage === 'draft' ? draft.first : draft.revised)
  const finish = () => once(startedAt, async () => {
    /** 끝낸 글은 바로 따로 남긴다. 다른 기기에서 같은 과제를 새로 쓰기 시작해도 합칠 때 사라지지 않는다. */
    const next = { ...draft, done: true, at: Date.now() }
    setDraft(next)
    await db.drafts.bulkPut([next, { ...next, taskId: `${task.id}@${next.at}` }])
    await saveAttempts([{ track: 'writing', part: task.category, unitId: task.id, question: 0, score: met.size / task.requirements.length, seconds: Math.min(3600, Math.round((Date.now() - startedAt) / 1000)), tag: '', mode: 'drill' }])
    setStage('done')
  })
  const taskText = `${task.brief}\n조건: ${task.requirements.join(' / ')}`
  return (
    <div className="stack">
      <Bar to={back} title={task.title} />
      <div className="cols">
        <div className="stack">
          <p>{task.brief}</p>
          {taken && <p className="note" role="status">다른 창이나 기기에서 더 나중에 쓴 글을 불러왔다.</p>}
          {stage === 'draft' && (
            <>
              <label className="field">초안<textarea lang="en" spellCheck={false} value={draft.first} onChange={(e) => save({ ...draft, first: e.target.value })} /></label>
              <div className="row between"><p className="muted"><span className="num">{words}</span> / {task.minWords}단어</p><button type="button" className="btn main" disabled={words < 10} onClick={() => { save({ ...draft, revised: draft.revised || draft.first }); setStage('revise') }}>초안 끝내고 예시 보기</button></div>
              {words < 10 && <p className="muted small">열 단어 이상 쓰면 예시가 열린다.</p>}
            </>
          )}
          {stage === 'revise' && (
            <>
              <label className="field">고쳐 쓰기<textarea lang="en" value={draft.revised} onChange={(e) => save({ ...draft, revised: e.target.value })} /></label>
              <p className="muted"><span className="num">{words}</span> / {task.minWords}단어</p>
              <FeedbackBox kind="영어 작문" task={taskText} answer={draft.revised} criteria="조건 충족, 문법, 자연스러운 표현, 읽는 사람에게 맞는 말투" scope={task.id} />
              <button type="button" className="btn main" style={{ justifySelf: 'start' }} onClick={() => void finish()}>수정 끝내기</button>
            </>
          )}
          {stage === 'done' && (
            <section className="stack" role="status">
              <h2>{past ? `${new Date(draft.at).toLocaleDateString('ko-KR')}에 고친 글` : '무엇이 달라졌나'}</h2>
              <div className="panel"><Changes first={draft.first} revised={draft.revised} /></div>
              <div className="row">{past ? <button type="button" className="btn main" onClick={() => void again()}>예시 가리고 다시 쓰기</button> : <NextPlan />}<a className="btn quiet" href={back === '#/writing' ? back : '#/writing/again'}>{back === '#/writing' ? '다른 과제' : '했던 글'}</a></div>
            </section>
          )}
        </div>
        <aside className="stack panel">
          <fieldset>
            <legend><strong>꼭 담을 내용</strong></legend>
            {task.requirements.map((r, i) => <label className="check" key={r}><input type="checkbox" checked={met.has(i)} disabled={stage === 'done'} onChange={() => { const s = new Set(met); if (!s.delete(i)) s.add(i); setMet(s) }} /><span>{r}</span></label>)}
          </fieldset>
          {stage !== 'draft' && (
            <>
              <h3>예시</h3>
              <p className="en pre" lang="en">{task.sample}</p>
              <h3>자주 틀리는 점</h3>
              <ul className="stack tight">{task.watch.map((w) => <li key={w}>{w}</li>)}</ul>
              <Phrases items={task.expressions} source="writing" scope={task.id} />
            </>
          )}
        </aside>
      </div>
    </div>
  )
}
