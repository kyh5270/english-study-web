// 사용법: node scripts/blind.mjs strip <초안.json> <출력.json>  정답과 해설을 뺀 풀이용 파일을 만든다.
//        node scripts/blind.mjs merge <초안.json> <풀이.json> <은행.json>  통과한 문항만 은행에 더한다.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { z } from 'zod'
import { tepsUnit } from '../src/domain/content.ts'

const read = (f) => JSON.parse(readFileSync(f, 'utf8'))
const [mode, draftFile, second, bankFile] = process.argv.slice(2)
const draft = z.array(tepsUnit).parse(read(draftFile))
const body = (u) => [u.passage ?? '', ...(u.script ?? []).map((l) => l.text), ...(u.passage || u.script ? [] : u.questions.flatMap((q) => q.options)), ...(/^(L1|V|G|R2)/.test(u.part) ? u.questions.flatMap((q) => q.options) : [])].join(' ').toLowerCase()
const grams = (u) => { const w = body(u).match(/[a-z']+/g) ?? []; return new Set(w.slice(2).map((_, i) => w.slice(i, i + 3).join(' '))) }
const similar = (a, b) => { let same = 0; for (const g of a) if (b.has(g)) same++; return same / Math.max(1, Math.min(a.size, b.size)) }

if (mode === 'strip') {
  writeFileSync(second, JSON.stringify(draft.map((u) => ({ id: u.id, part: u.part, script: u.script, passage: u.passage, questions: u.questions.map((q) => ({ prompt: q.prompt, options: q.options })) })), null, 1))
} else if (mode === 'merge') {
  const solved = new Map(read(second).map((r) => [r.id, r]))
  const old = existsSync(bankFile) ? read(bankFile) : []
  const others = readdirSync('content/teps').flatMap((f) => read(`content/teps/${f}`))
  const seen = others.map((u) => ({ part: u.part, grams: grams(u) }))
  const dropped = []
  const passed = []
  for (const u of draft) {
    const r = solved.get(u.id)
    const mine = grams(u)
    const start = (t) => (t.toLowerCase().match(/[a-z0-9']+/g) ?? []).slice(0, 4).join(' ')
    const reason = !r ? '풀이 없음'
      : r.picks?.some((p, i) => start(p) !== start(u.questions[i]?.options[r.answers[i]] ?? '')) ? '풀이 표기 어긋남'
      : u.questions.some((q, i) => q.answer !== r.answers[i]) ? '정답 불일치'
      : r.issue ? `지적: ${r.issue}`
      : u.questions.some((q) => /\([a-dA-D]\)|[1-4]번 (보기|선택지)|보기 ?[A-D1-4]/.test(q.explain)) ? '해설이 번호를 가리킴'
      : /^(V|G1|G2|R1)/.test(u.part) && !u.passage?.includes('____') ? '빈칸 없음'
      : seen.some((s) => s.part === u.part && similar(mine, s.grams) > 0.3) ? '기존 문항과 비슷함' : ''
    if (reason) { dropped.push(`${u.id} ${reason}`); continue }
    seen.push({ part: u.part, grams: mine })
    passed.push({ ...u, set: 0, questions: u.questions.map((q, i) => {
      if (u.part === 'G3' || u.part === 'R2') return q
      const right = q.options[q.answer]
      const options = q.options.map((o) => [createHash('sha256').update(u.id + i + o).digest('hex'), o]).sort().map((p) => p[1])
      return { ...q, options, answer: options.indexOf(right) }
    }) })
  }
  writeFileSync(bankFile, `${JSON.stringify([...old, ...passed], null, 1)}\n`)
  console.log(`통과 ${passed.length} / ${draft.length}\n${dropped.join('\n')}`)
}
