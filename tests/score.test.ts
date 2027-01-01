import { describe, expect, it } from 'vitest'
import type { SpeakingUnit } from '../src/domain/content'
import { feedbackPrompt, parseFeedback } from '../src/domain/feedback'
import type { HeardWord } from '../src/domain/heard'
import { counted, deviceScore, facts, hasFact, keyFacts, used } from '../src/domain/score'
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
    for (const [fact, heard] of [['one thirty', 'at 1:30.'], ['seven forty', 'at 7:40 AM'], ['fourteenth', 'May 14,'], ['Hannah', 'with Hanna Choi'], ['four hundred fifty-five', '$455'], ['one thirty', 'at 1.30'], ['one thirty', 'half past one'], ['twelve', 'at noon'], ['four oh one', 'Room 401'], ['2016', 'two thousand sixteen'], ['two', 'June 8, 2 PM']] as const) expect(hasFact(fact, heard), `${fact} / ${heard}`).toBe(true)
  })
  it('다른 숫자나 다른 이름은 맞다고 하지 않는다', () => {
    for (const [fact, heard] of [['one thirty', 'at 2:30'], ['Grace Liu', 'Grace Miller'], ['fourteenth', 'May 15'], ['two', 'three of them'], ['Room B', 'in Room D'], ['two', 'at two thirty'], ['one hundred eighty', 'for eighty dollars']] as const) expect(hasFact(fact, heard), `${fact} / ${heard}`).toBe(false)
  })
})
describe('정보 활용의 공정함', () => {
  const info = all.flatMap(({ u, q, sample }) => (u.part === 'info' ? [{ u, q, sample }] : []))
  it('맞장구는 사실로 세지 않는다', () => {
    expect(info.flatMap(({ u, q }) => keyFacts(u, q)).filter((f) => /^(I['’]|Later|Certainly|Sure|Actually|Unfortunately)/.test(f))).toEqual([])
  })
  it('묻는 것과 읊는 것에는 거의 모두 견줄 사실이 있다', () => {
    expect(info.filter(({ u, q }) => q !== 1 && !keyFacts(u, q).length).length).toBeLessThan(12)
  })
  it('확인 질문은 하나만 바로잡아도 깎지 않는다', () => {
    for (const { u, q } of info.filter((x) => x.q === 1)) { const one = keyFacts(u, q).find((f) => !hasFact(f, u.questions[q]!.question)); if (one) expect(part(deviceScore(u, q, say(`${/^Yes/.test(u.questions[q]!.sample) ? 'Yes, it is' : 'No, it is not'}. It is ${one}.`)), '표의 사실').got, `${u.id} ${one}`).toBe(20) }
  })
})
describe('확인 질문', () => {
  const ask = (id: string, text: string) => { const { u } = all.find((x) => x.u.id === id)!; return part(deviceScore(u, 1, say(text)), '표의 사실').got }
  it('맞게 바로잡으면 다 주고, 틀린 것에 맞다고 하면 주지 않는다', () => {
    expect(ask('info-b01-02', "No, you don't have to. The delivery fee is included in the total price.")).toBe(20)
    expect(ask('info-b01-02', 'Yes, you have to pay a separate delivery fee, twenty dollars.')).toBe(0)
    expect(ask('info-b01-04', "Yes, that's right. Tickets are twenty-five dollars at the gate.")).toBe(0)
    expect(ask('info-b04-02', 'Yes, the costume fitting is in Studio B, Grant Arts Center.')).toBe(0)
    expect(ask('info-m6', "No, that's not right.")).toBe(0)
  })
  it('근거 없이 한마디만 하면 반만 준다', () => {
    const bare = ['No.', "No, that's not right.", "No, you don't.", "No, it isn't.", "No, they won't.", "No, you can't.", 'No, you cannot.', "No, it doesn't.", "I'm sorry, you don't have to."]
    const confirm = all.filter((x) => x.u.part === 'info' && x.q === 1 && !/^Yes/.test(x.sample))
    expect(confirm.flatMap(({ u, q }) => bare.filter((t) => part(deviceScore(u, q, say(t)), '표의 사실').got !== 10).map((t) => `${u.id} ${t}`))).toEqual([])
    for (const { u, q, sample } of all.filter((x) => x.u.part === 'info' && x.q === 1)) expect(part(deviceScore(u, q, say(sample)), '표의 사실').got, u.id).toBe(20)
    expect(ask('info-b03-01', "No, you don't. The battery test is free.")).toBe(20)
  })
})
describe('단어 수', () => {
  it('머뭇거린 소리와 되풀이는 빼고 센다', () => {
    expect(counted('Um I uh like like movies')).toBe(3)
    expect(counted(Array(10).fill("I don't know").join(' '))).toBeLessThan(8)
  })
})
describe('고친 말을 썼는지', () => {
  it('바뀐 낱말까지 말해야 쓴 것으로 본다', () => {
    expect(used('My friend teached me', 'My friend taught me', 'Then my friend taught me easy chords.')).toBe(true)
    expect(used('My friend teached me', 'My friend taught me', 'Then my friend teached me easy chords.')).toBe(false)
    expect(used('discuss about it', 'discuss it', 'We discuss about it every day.')).toBe(false)
    expect(used('discuss about it', 'discuss it', 'We discuss it every day.')).toBe(true)
    expect(used('go', 'went', 'I went there and I go again every year')).toBe(true)
    expect(used('30 dollars for', 'for thirty dollars', 'I got it for $30.')).toBe(true)
    expect(used('on last year', 'last year', 'I went there on last year.')).toBe(false)
    expect(used('more cheaper', 'cheaper', 'It is more cheaper.')).toBe(false)
    expect(used('I go there', 'I went there with my friend', 'I went there yesterday with my friend')).toBe(true)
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
  it('AI마다 다르게 적어도 읽고, 요청문은 거절한다', () => {
    const scores = { content: { points: '15/20', why: '가' }, language: { points: '11', why: '나' } }
    const want = { content: { points: 15, why: '가' }, language: { points: 11, why: '나' } }
    const text = JSON.stringify({ ...base, scores, corrections: [{ original: 'a', better: '', why: 'x' }, { original: 'a', better: 'b', why: 'c' }] })
    for (const raw of [text, `{참고} 아래와 같습니다 ${text} 끝 {이상}`, text.replace(/"/g, '”')]) expect(parseFeedback(raw)).toMatchObject({ ok: true, value: { scores: want, corrections: [{ better: 'b' }] } })
    const asked = parseFeedback(feedbackPrompt({ kind: 'k', task: 't', answer: 'a', criteria: 'c', seconds: 60 }))
    expect(asked.ok ? '' : asked.message).toContain('복사한 요청문')
  })
})
