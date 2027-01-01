import { z } from 'zod'

const point = z.object({ points: z.number().min(0).max(20).transform(Math.round), why: z.string().min(1) })
export const feedbackSchema = z.object({
  summary: z.string().min(1),
  corrections: z.array(z.object({ original: z.string().min(1), better: z.string().min(1), why: z.string().min(1) })).max(12),
  upgraded: z.string().min(1),
  next: z.string().min(1),
  /** 점수가 빠졌거나 이상해도 고친 말은 살린다. */
  scores: z.object({ content: point, language: point }).optional().catch(undefined),
})
export type Feedback = z.infer<typeof feedbackSchema>

export function feedbackPrompt(input: { kind: string; task: string; answer: string; criteria: string; seconds?: number }): string {
  const { seconds } = input
  return `너는 한국인 성인 학습자를 돕는 영어 코치다. 아래 답안을 평가해라.

[과제 종류] ${input.kind}
[과제]
${input.task}

[평가 기준] ${input.criteria}

[학습자 답안]
${input.answer}

규칙:
- 틀렸거나 어색한 부분을 중요한 순서로 최대 8개만 고친다. original은 답안에 있는 표현을 그대로 옮긴다.
- 맞는 표현을 취향으로 고치지 않는다. 공식 점수를 추측하지 않는다.
- why, summary, next는 한국어로 쓴다. upgraded는 학습자의 내용과 수준을 살린 수정본이다.
${seconds ? `- 답안은 ${seconds}초 안에 말한 것을 기계가 받아 적은 글일 수 있다. 소리가 비슷해 잘못 적힌 것으로 보이는 낱말은 고치지도, 감점하지도 않는다.
- 같은 잘못이 되풀이되면 그것을 맨 앞에 둔다. better에는 바로 말할 수 있는 짧은 덩어리를 쓴다.
- upgraded는 ${seconds}초 안에 말할 수 있는 길이로 쓴다.
- scores는 아래 기준으로만 매긴다. 후하게 주지 말고, why에는 답안의 말을 하나 짚어 까닭을 한 문장으로 쓴다. 분량과 쉼은 앱이 따로 재므로 여기서 깎지 않는다.
  content(0~20): 17~20 물은 것에 모두 답하고 까닭이나 설명이 구체적이다 / 12~16 답했지만 설명이 얕거나 조금 빠졌다 / 6~11 일부만 답했거나 사실이 틀렸다 / 0~5 질문과 맞지 않는다
  language(0~20): 17~20 틀린 곳이 드물고 말이 다양하다 / 12~16 틀린 곳이 있지만 뜻이 분명하다 / 6~11 틀린 곳이 잦아 뜻을 짐작해야 한다 / 0~5 낱말만 늘어놓았다
` : ''}- 설명 없이 아래 형식의 JSON만 출력한다.
{"summary":"...","corrections":[{"original":"...","better":"...","why":"..."}],"upgraded":"...","next":"..."${seconds ? ',"scores":{"content":{"points":0,"why":"..."},"language":{"points":0,"why":"..."}}' : ''}}`
}

/** 앞뒤 설명이나 코드 블록이 섞여도 JSON 부분만 읽는다. */
export function extractJson(raw: string, open: '{' | '['): { ok: true; value: unknown } | { ok: false; message: string } {
  const start = raw.indexOf(open)
  const end = raw.lastIndexOf(open === '{' ? '}' : ']')
  if (start < 0 || end <= start) return { ok: false, message: 'JSON이 보이지 않는다. AI 답변 전체를 복사해 붙여 넣는다.' }
  try {
    return { ok: true, value: JSON.parse(raw.slice(start, end + 1)) }
  } catch {
    return { ok: false, message: 'JSON이 중간에 끊겼거나 형식이 깨졌다. AI에게 JSON만 다시 달라고 요청한다.' }
  }
}

export function parseFeedback(raw: string): { ok: true; value: Feedback } | { ok: false; message: string } {
  const json = extractJson(raw, '{')
  if (!json.ok) return json
  const result = feedbackSchema.safeParse(json.value)
  if (!result.success) return { ok: false, message: `빠졌거나 잘못된 항목이 있다: ${result.error.issues[0]?.path.join('.') || '전체'}` }
  return { ok: true, value: result.data }
}
