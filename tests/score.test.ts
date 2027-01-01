import { describe, expect, it } from 'vitest'
import type { SpeakingUnit } from '../src/domain/content'
import { feedbackPrompt, parseFeedback } from '../src/domain/feedback'
import type { HeardWord } from '../src/domain/heard'
import { deviceScore, facts, hasFact, used } from '../src/domain/score'
import { SPEAKING } from '../src/domain/exam-spec'
import { sampleText } from '../src/domain/timeline'
import { loadSpeaking } from '../src/data/content'

/** 1초에 두세 낱말씩 또박또박 말한 것처럼 만든다. rests에 적은 자리 앞에서는 3초를 쉰다. */
const say = (text: string, rests: readonly number[] = []): HeardWord[] => {
  let at = 0.5
  return text.split(/\s+/).filter(Boolean).map((t, i) => { if (rests.includes(i)) at += 3; const w = { text: t, start: at, end: at + 0.35 }; at += 0.4; return w })
}
const all = (await loadSpeaking()).flatMap((u) => SPEAKING[u.part].answers.map((_, q) => ({ u, q, sample: sampleText(u, q) })))
const one = (part: SpeakingUnit['part']) => all.find((x) => x.u.part === part)!
const part = (r: ReturnType<typeof deviceScore>, label: string) => r.items.find((i) => i.label === label)!

describe('말하기 점수', () => {
  it('앱의 예시 답변은 모두 만점의 85% 이상이다', () => {
    const low = all.flatMap(({ u, q, sample }) => { const r = deviceScore(u, q, say(sample)); return r.total / r.max < 0.85 ? [`${u.id}:${q} ${r.total}/${r.max}`] : [] })
    expect(low).toEqual([])
  })
  it('반만 말하면 어느 예시든 점수가 내려간다', () => {
    const same = all.flatMap(({ u, q, sample }) => { const ws = sample.split(' '); const r = deviceScore(u, q, say(ws.slice(0, ws.length >> 1).join(' '))); return r.total < deviceScore(u, q, say(sample)).total * 0.9 ? [] : [`${u.id}:${q} ${r.total}`] })
    expect(same).toEqual([])
  })
  it('몇 마디로는 반도 받지 못한다', () => {
    const high = all.flatMap(({ u, q }) => { const r = deviceScore(u, q, say('I think yes.')); return r.total / r.max >= 0.5 ? [`${u.id}:${q}`] : [] })
    expect(high).toEqual([])
  })
  it('길게 쉬면 흐름만 내려간다', () => {
    const { u, q, sample } = one('opinion')
    const smooth = deviceScore(u, q, say(sample))
    const broken = deviceScore(u, q, say(sample, [20, 50, 70]))
    expect(part(broken, '흐름').got).toBe(part(smooth, '흐름').got - 9)
    expect(part(broken, '분량').got).toBe(part(smooth, '분량').got)
  })
  it('빠진 것을 말해 주고, 그 문제에 쓸 문장을 준다', () => {
    const { u, q } = one('opinion')
    const r = deviceScore(u, q, say('The weather was cold and the train came late again'))
    expect(part(r, '짜임').why).toContain('못 찾은 것: 입장')
    expect(r.tip.line).toMatch(/\w+/)
  })
  it('지문을 읽다 말면 끝까지 점수를 잃는다', () => {
    const { u, q, sample } = one('read')
    const r = deviceScore(u, q, say(sample.split(' ').slice(0, 20).join(' ')))
    expect(part(r, '끝까지').got).toBeLessThan(20)
    expect(deviceScore(u, q, say(sample)).total).toBe(100)
  })
  it('사람이 잘못 적힌 곳을 고치면 그 글로 본다', () => {
    const { u, q, sample } = one('info')
    const wrong = say('It is something that I do not really know at all my friend')
    expect(part(deviceScore(u, q, wrong, sample), '표의 사실').got).toBe(20)
  })
})
describe('표의 사실', () => {
  it('숫자와 이름을 뽑고 표기가 달라도 알아듣는다', () => {
    expect(facts("The film starts at one thirty in Room two-oh-one, and Grace Liu is leading it.")).toEqual(['one thirty', 'Room', 'two-oh-one', 'Grace Liu'])
    for (const [fact, heard] of [['one thirty', 'at 1:30.'], ['seven forty', 'at 7:40 AM'], ['fourteenth', 'May 14,'], ['Hannah', 'with Hanna Choi'], ['four hundred fifty-five', '$455']] as const) expect(hasFact(fact, heard), `${fact} / ${heard}`).toBe(true)
  })
  it('다른 숫자나 다른 이름은 맞다고 하지 않는다', () => {
    for (const [fact, heard] of [['one thirty', 'at 2:30'], ['Grace Liu', 'Grace Miller'], ['fourteenth', 'May 15'], ['two', 'three of them']] as const) expect(hasFact(fact, heard), `${fact} / ${heard}`).toBe(false)
  })
})
describe('고친 말을 썼는지', () => {
  it('바뀐 낱말까지 말해야 쓴 것으로 본다', () => {
    expect(used('My friend teached me', 'My friend taught me', 'Then my friend taught me easy chords.')).toBe(true)
    expect(used('My friend teached me', 'My friend taught me', 'Then my friend teached me easy chords.')).toBe(false)
    expect(used('discuss about it', 'discuss it', 'We discuss about it every day.')).toBe(false)
    expect(used('discuss about it', 'discuss it', 'We discuss it every day.')).toBe(true)
  })
})
describe('AI가 매기는 점수', () => {
  const base = { summary: '좋다', corrections: [], upgraded: 'B.', next: '연습' }
  it('말하기 요청문에만 기준과 시간이 들어간다', () => {
    const input = { kind: 'k', task: 't', answer: 'a', criteria: 'c' }
    expect(feedbackPrompt({ ...input, seconds: 60 })).toContain('"scores"')
    expect(feedbackPrompt(input)).not.toContain('scores')
  })
  it('점수가 빠지거나 이상해도 고친 말은 살린다', () => {
    const scores = { content: { points: 15, why: '가' }, language: { points: 11, why: '나' } }
    expect(parseFeedback(JSON.stringify({ ...base, scores }))).toEqual({ ok: true, value: { ...base, scores } })
    expect(parseFeedback(JSON.stringify({ ...base, scores: { ...scores, content: { points: 95, why: '가' } } }))).toMatchObject({ ok: true, value: { upgraded: 'B.' } })
    expect(parseFeedback(JSON.stringify(base)).ok).toBe(true)
  })
})
