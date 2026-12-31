import type { TepsPart } from './content'
import { TEPS_PART } from './exam-spec'
import type { Attempt } from './progress'

export interface Topic { id: string; area: '청해' | '어휘' | '문법' | '독해'; label: string; parts: readonly TepsPart[]; tag: string; lesson: string }
const GRAMMAR = [['시제', 'tense'], ['준동사', 'verbal'], ['가정법', 'subjunctive'], ['조동사', 'modal'], ['태', 'voice'], ['수 일치', 'agreement'], ['관계사', 'relative'], ['접속사', 'conjunction'], ['전치사', 'preposition'], ['관사·명사', 'noun'], ['어순·도치', 'order']] as const
const VOCAB = [['연어', 'vocab-colloca'], ['의미 구별', 'vocab-noun'], ['학술 어휘', 'vocab-verb'], ['구동사', 'vocab-phrasala'], ['관용 표현', 'vocab-idiom']] as const
const ASKS = ['주제', '세부', '추론'] as const
const whole = (area: Topic['area'], part: TepsPart, tag: string): Topic => ({ id: part, area, label: TEPS_PART[part].label, parts: [part], tag, lesson: `teps-${part.toLowerCase()}` })
const asked = (area: Topic['area'], part: TepsPart, tags: readonly string[]): Topic[] => tags.map((tag, i) => ({ id: `${part}-${i}`, area, label: `${TEPS_PART[part].label}, ${tag}`, parts: [part], tag, lesson: `teps-${part.toLowerCase()}` }))
/** 문항마다 붙은 꼬리표를 연습할 수 있는 단위로 묶는다. 문법은 세 파트를 합쳐 항목별로 본다. */
export const TOPICS: readonly Topic[] = [
  whole('청해', 'L1', '응답 고르기'), whole('청해', 'L2', '응답 고르기'), ...asked('청해', 'L3', ASKS), ...asked('청해', 'L4', ASKS), ...asked('청해', 'L5', ASKS),
  ...VOCAB.map(([tag, lesson], i): Topic => ({ id: `V-${i}`, area: '어휘', label: tag, parts: ['V1', 'V2'], tag, lesson })),
  ...GRAMMAR.map(([tag, name]): Topic => ({ id: `G-${name}`, area: '문법', label: tag, parts: ['G1', 'G2', 'G3'], tag, lesson: `grammar-${name}` })),
  ...asked('독해', 'R1', ['빈칸', '연결어']), whole('독해', 'R2', '흐름'), ...asked('독해', 'R3', ASKS), ...asked('독해', 'R4', ASKS),
]
/** 이만큼 풀기 전에는 우연일 수 있어 순위를 매기지 않는다. */
export const ENOUGH = 5
const RECENT = 20
export interface TopicStat { topic: Topic; count: number; rate: number }
/** 최근 20문항의 정답률이 낮은 순서. 아직 적게 푼 항목은 뒤에 둔다. */
export function topicStats(attempts: readonly Attempt[]): TopicStat[] {
  const rows = attempts.filter((a) => a.track === 'teps').toSorted((a, b) => b.at - a.at)
  return TOPICS.map((topic) => {
    const own = rows.filter((a) => a.tag === topic.tag && topic.parts.some((p) => p === a.part)).slice(0, RECENT)
    return { topic, count: own.length, rate: own.length ? own.reduce((n, a) => n + a.score, 0) / own.length : 0 }
  }).sort((a, b) => Number(a.count < ENOUGH) - Number(b.count < ENOUGH) || (a.count < ENOUGH ? 0 : a.rate - b.rate))
}
