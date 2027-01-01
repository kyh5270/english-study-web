import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { SCENES, speakingUnit, talkScene, talkWord, tepsUnit, writingTask, writingWord, type WordEntry } from '../src/domain/content'
import { wordCount } from '../src/domain/diff'
import { GUIDE_PHOTOS, itemLine, lesson, LESSON_TITLE, LESSONS, plain } from '../src/domain/guide'
import { TOPICS } from '../src/domain/weak'
import { TEPS_PART, TEPS_PARTS_LIST, TEPS_SECTIONS, type TepsSectionId } from '../src/domain/exam-spec'
import { sectionItems } from '../src/domain/teps'
import { findExample } from '../src/domain/words'
import { mockSteps } from '../src/domain/timeline'

const load = <T,>(dir: string, schema: z.ZodType<T>): T[] =>
  readdirSync(`content/${dir}`).flatMap((f) => z.array(schema).parse(JSON.parse(readFileSync(`content/${dir}/${f}`, 'utf8'))))
const teps = load('teps', tepsUnit)
const speaking = load('speaking', speakingUnit)
const talk = load('talk', talkScene)
const writing = load('writing', writingTask)
const unique = (ids: string[]) => expect(new Set(ids).size).toBe(ids.length)

describe('TEPS', () => {
  const questions = teps.flatMap((u) => u.questions.map((q) => ({ u, q })))
  it('세트마다 파트별 문항 수가 규격과 같다', () => {
    unique(teps.map((u) => u.id))
    for (const set of [1, 2, 3, 4]) {
      for (const id of Object.keys(TEPS_SECTIONS) as TepsSectionId[]) expect(sectionItems(teps, id, set)).toHaveLength(TEPS_SECTIONS[id].questions)
      for (const part of TEPS_PARTS_LIST) expect(teps.filter((u) => u.set === set && u.part === part).reduce((n, u) => n + u.questions.length, 0)).toBe(TEPS_PART[part].questions)
    }
  })
  it('정답 위치와 길이로 답을 짐작할 수 없다', () => {
    for (const n of [0, 1, 2, 3]) {
      const share = questions.filter(({ q }) => q.answer === n).length / questions.length
      expect(share).toBeGreaterThan(0.18)
      expect(share).toBeLessThan(0.32)
    }
    const longest = questions.filter(({ q }) => q.options[q.answer]!.length === Math.max(...q.options.map((o) => o.length))).length
    expect(longest / questions.length).toBeLessThan(0.4)
    for (const set of [1, 2, 3, 4]) for (const id of Object.keys(TEPS_SECTIONS) as TepsSectionId[]) {
      const key = sectionItems(teps, id, set).map((i) => i.unit.questions[i.question]!.answer).join('')
      expect(key).not.toMatch(/(\d{4})\1{2}|(\d)\2{5}/)
    }
  })
  it('해설이 섞인 보기 순서를 가리키지 않는다', () => {
    for (const { q } of questions) expect(q.explain).not.toMatch(/\([a-dA-D]\)|[1-4]번 (보기|선택지)|보기 ?[A-D1-4]/)
  })
  it('빈칸 문항에는 빈칸이 있고 청해에는 대본이 있다', () => {
    for (const u of teps) {
      if (['V1', 'V2', 'G1', 'G2', 'R1'].includes(u.part)) expect(u.passage?.match(/_{4}/g)?.length, u.id).toBeOneOf([1, 2])
      expect(Boolean(u.script?.length), u.id).toBe(u.part.startsWith('L'))
    }
  })
})
describe('토익 스피킹', () => {
  it('모의 여덟 세트가 모두 11문항이고 연습 문항이 60개 이상이다', () => {
    unique(speaking.map((u) => u.id))
    for (const mock of [1, 2, 3, 4, 5, 6, 7, 8]) expect(mockSteps(speaking, mock).at(-1)?.number).toBe(11)
    const drill = speaking.filter((u) => u.mock === null).reduce((n, u) => n + ('questions' in u ? u.questions.length : 1), 0)
    expect(drill).toBeGreaterThanOrEqual(60)
  })
  it('장면은 하나씩 쓰이고 표의 칸 수가 맞는다', () => {
    for (const id of [...SCENES, ...GUIDE_PHOTOS]) expect(existsSync(`photos/${id}.webp`), id).toBe(true)
    expect(speaking.flatMap((u) => (u.part === 'picture' ? [u.scene] : [])).sort()).toEqual([...SCENES].sort())
    for (const u of speaking) if (u.part === 'info') for (const row of u.table.rows) expect(row, u.id).toHaveLength(u.table.columns.length)
  })
})
describe('회화와 작문', () => {
  it('회화 장면이 상대의 말로 시작해 번갈아 이어진다', () => {
    unique(talk.map((s) => s.id))
    expect(talk.length).toBeGreaterThanOrEqual(36)
    for (const s of talk) s.turns.forEach((t, i) => expect(t.who, s.id).toBe(i % 2 ? 'me' : 'partner'))
  })
  it('작문 예시가 스스로 조건 단어 수를 지킨다', () => {
    unique(writing.map((t) => t.id))
    expect(writing.length).toBeGreaterThanOrEqual(40)
    for (const t of writing) expect(wordCount(t.sample), t.id).toBeGreaterThanOrEqual(t.minWords)
  })
})
describe('개별 단어', () => {
  const read = (track: string, schema: z.ZodType<WordEntry>) => z.array(schema).parse(JSON.parse(readFileSync(`content/words/${track}.json`, 'utf8')))
  const words = [...read('talk', talkWord), ...read('writing', writingWord)]
  it('단어가 겹치지 않고 예문에 그 단어가 그대로 나온다', () => {
    unique(words.map((w) => w.en))
    expect(words.length).toBeGreaterThanOrEqual(400)
    for (const w of words) {
      expect(findExample(w.en, [w.ex])?.hit.toLowerCase(), w.en).toBe(w.en)
      expect(w.ex, w.en).not.toMatch(/[가-힣]/)
      expect(`${w.ko}${w.exKo}`, w.en).toMatch(/[가-힣]/)
    }
  })
})
describe('공부법', () => {
  const lessons = readdirSync('content/guide').map((f) => ({ file: f, data: lesson.parse(JSON.parse(readFileSync(`content/guide/${f}`, 'utf8'))) }))
  const grams = (text: string) => { const w = plain(text).toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(Boolean); return w.slice(7).map((_, i) => w.slice(i, i + 8).join(' ')) }
  it('목록의 단원이 모두 있고, 세부 약점이 있는 단원으로 이어진다', () => {
    const ids = [...LESSONS.teps, ...LESSONS.speaking].flatMap((g) => g.ids).sort()
    expect(lessons.map((l) => l.file.replace('.json', ''))).toEqual(ids)
    expect(lessons.map((l) => l.data.id)).toEqual(ids)
    expect(Object.keys(LESSON_TITLE).sort()).toEqual(ids)
    expect(TOPICS.filter((t) => !ids.includes(t.lesson))).toEqual([])
  })
  it('외울 말이 단원 안에서 겹치지 않고, 읽어 줄 문장이 영어다', () => {
    for (const { data } of lessons) {
      const items = data.cards.flatMap((c) => c.items)
      unique(items.map((i) => `${i.en}|${i.form ?? ''}`.toLowerCase()))
      for (const i of items) expect(itemLine(i).text, `${data.id} ${i.en}`).not.toMatch(/[가-힣]/)
    }
  })
  it('시험 문항의 문장을 미리 보여 주지 않는다', () => {
    const exam = new Set(teps.flatMap((u) => [u.passage ?? '', ...(u.script ?? []).map((l) => l.text)]).flatMap(grams))
    const shown = lessons.flatMap(({ data }) => [...data.worked.map((w) => w.text), ...data.cards.flatMap((c) => c.items.map((i) => i.ex ?? i.en)), ...data.checks.map((c) => c.q)])
    expect(shown.filter((t) => grams(t).some((g) => exam.has(g)))).toEqual([])
  })
  it('확인 문제의 정답 자리가 한쪽으로 몰리지 않는다', () => {
    for (const { data } of lessons) for (const n of [0, 1, 2, 3]) expect(data.checks.filter((c) => c.answer === n).length, data.id).toBeLessThanOrEqual(data.checks.length * 0.6)
  })
})
