import { z } from 'zod'
import { tepsUnit, type TepsPart, type TepsUnit } from './content'
import { TEPS_PART } from './exam-spec'
import { extractJson } from './feedback'
import { TOPICS } from './weak'

const FORM: Record<TepsPart, string> = {
  L1: 'script는 한 줄. 이어질 가장 알맞은 응답 고르기', L2: 'script는 A-B-A 세 줄. 이어질 응답 고르기', L3: 'script는 6~8줄 대화. 주제, 세부, 추론 질문 하나',
  L4: 'script는 who가 N인 80~110단어 담화 한 줄. 질문 하나', L5: 'script는 who가 N인 150~180단어 담화 한 줄. 질문 둘',
  V1: 'passage는 A와 B의 짧은 대화, 빈칸은 ____', V2: 'passage는 문장 한두 개, 빈칸은 ____', G1: 'passage는 A와 B의 짧은 대화, 문법 빈칸은 ____', G2: 'passage는 문장, 문법 빈칸은 ____',
  G3: 'passage는 "문법적으로 틀리거나 어색한 부분이 있는 문장을 고른다.", options는 이어지는 문장 넷. 하나에만 문법 오류', R1: 'passage는 80~110단어, 빈칸은 ____',
  R2: 'passage는 도입 문장, options는 이어지는 문장 넷. 하나만 흐름에 어긋남', R3: 'passage는 100~140단어. 질문 하나', R4: 'passage는 170~220단어. 질문 둘',
}
/** 약점 통계가 아는 꼬리표만 받아야 새 문항도 세부 약점에 잡힌다. */
const tagsOf = (part: TepsPart) => TOPICS.filter((t) => t.parts.includes(part)).map((t) => t.tag)
const twoQuestions = (part: TepsPart) => part === 'L5' || part === 'R4'

export function morePrompt(part: TepsPart, weakTags: readonly string[]): string {
  const source = part.startsWith('L') ? '"script":[{"who":"M","text":"..."}]' : '"passage":"..."'
  return `너는 TEPS 형식의 연습 문항을 만드는 영어 출제자다. "${TEPS_PART[part].label}" 유형을 ${twoQuestions(part) ? 5 : 10}개 새로 만들어라.

형식: ${FORM[part]}
난도: 600점 만점에 330점을 노리는 한국인 중상급자.${weakTags.length ? `\n약한 부분: ${weakTags.join(', ')}. 절반은 여기서 낸다.` : ''}

규칙:
- 기출이나 교재 문장을 옮기지 않고 새로 쓴다. 소재를 모두 다르게 한다.
- 정답은 반드시 하나다. 다 만든 뒤 정답을 보지 않고 다시 풀어 보고, 답이 둘이 될 수 있는 문항은 버리고 새로 쓴다.
- 정답 위치를 고르게 섞고, 정답만 유난히 길지 않게 한다.
- explain은 한국어로 정답의 근거와 헷갈리는 오답이 틀린 이유를 쓴다.
- tag는 이 가운데 하나만 그대로 쓴다: ${tagsOf(part).join(', ')}
- answer는 0부터 3까지의 번호다. 설명 없이 JSON 배열만 출력한다.
[{${source},"questions":[{"prompt":"...","options":["...","...","...","..."],"answer":0,"explain":"...","tag":"..."}],"vocab":[{"en":"...","ko":"..."}]}]`
}

const incoming = z.array(tepsUnit.omit({ id: true, part: true, set: true })).min(1).max(20)
const textOf = (u: Pick<TepsUnit, 'passage' | 'script' | 'questions'>) => [u.passage ?? '', ...(u.script ?? []).map((l) => l.text), ...u.questions.flatMap((q) => [q.prompt, ...q.options])].join(' ').toLowerCase().replace(/[^a-z0-9]+/g, ' ')

/** 같은 문항은 같은 id가 되어 두 번 저장되지 않는다. */
export function unitId(part: TepsPart, text: string): string {
  let a = 5381
  let b = 52711
  for (const ch of text) {
    const c = ch.codePointAt(0) ?? 0
    a = Math.imul(a, 33) ^ c
    b = Math.imul(b, 31) ^ c
  }
  return `my-${part.toLowerCase()}-${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`
}

export function parseMore(part: TepsPart, raw: string): { ok: true; units: TepsUnit[] } | { ok: false; message: string } {
  const json = extractJson(raw, '[')
  if (!json.ok) return json
  const result = incoming.safeParse(json.value)
  if (!result.success) {
    const path = result.error.issues[0]?.path ?? []
    return { ok: false, message: typeof path[0] === 'number' ? `${path[0] + 1}번째 문항의 ${path.slice(1).join('.') || '전체'} 항목이 형식에 맞지 않는다. AI에게 이 말을 전하고 다시 받는다.` : '문항이 1개 이상 20개 이하인 배열이어야 한다.' }
  }
  const units: TepsUnit[] = []
  for (const [i, u] of result.data.entries()) {
    if (part.startsWith('L') ? !u.script?.length : !u.passage) return { ok: false, message: `${i + 1}번째 문항에 ${part.startsWith('L') ? '대본' : '지문'}이 없다.` }
    if (/^(V|G1|G2|R1)/.test(part) && !u.passage?.includes('____')) return { ok: false, message: `${i + 1}번째 문항에 빈칸(____)이 없다.` }
    if (u.questions.length !== (twoQuestions(part) ? 2 : 1)) return { ok: false, message: `${i + 1}번째 문항의 질문 수가 맞지 않는다.` }
    if (u.questions.some((q) => !tagsOf(part).includes(q.tag))) return { ok: false, message: `${i + 1}번째 문항의 tag는 ${tagsOf(part).join(', ')} 가운데 하나여야 한다.` }
    units.push({ ...u, id: unitId(part, textOf(u)), part, set: 0 })
  }
  return { ok: true, units }
}
