import { z } from 'zod'

export const feedbackSchema = z.object({
  summary: z.string().min(1),
  corrections: z.array(z.object({ original: z.string().min(1), better: z.string().min(1), why: z.string().min(1) })).max(12),
  upgraded: z.string().min(1),
  next: z.string().min(1),
})
export type Feedback = z.infer<typeof feedbackSchema>

export function feedbackPrompt(input: { kind: string; task: string; answer: string; criteria: string }): string {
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
- 설명 없이 아래 형식의 JSON만 출력한다.
{"summary":"...","corrections":[{"original":"...","better":"...","why":"..."}],"upgraded":"...","next":"..."}`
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
