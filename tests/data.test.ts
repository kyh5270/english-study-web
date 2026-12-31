import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import { Rating } from 'ts-fsrs'
import { exportBackup, importBackup } from '../src/data/backup'
import { db } from '../src/data/db'
import { loadWordEdits } from '../src/data/content'
import { addMyWord, loadWords, removeMyWord, settleWords } from '../src/data/words'
import { newCard } from '../src/domain/srs'
import { wordId } from '../src/domain/words'
import { addCards, changeSetting, gradeCard, gradeWord, planDayOf, saveAttempts, saveRecording, startDay, waitingCards } from '../src/data/store'

const now = new Date(2027, 0, 2, 9)
const card = { id: 'c1', source: 'teps' as const, front: 'f', back: 'b', note: '' }
beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())) })

async function seed() {
  await saveAttempts([{ track: 'teps', part: 'G1', unitId: 'g1-1-01', question: 0, score: 1, seconds: 20, tag: '시제', mode: 'drill' }], now)
  await addCards([card], false, now)
  await gradeCard((await db.cards.get('c1'))!, Rating.Good, 9, now)
  await db.marks.put({ day: '2027-01-01', activity: 'word-teps' })
  await db.myWords.put({ id: 'word:nap', track: 'talk', en: 'nap', ko: '낮잠', at: 1 })
  await db.stars.put({ id: 'word:nap', at: 1 })
  await db.settings.put({ key: 'goal', value: { minutes: 20 } })
}
it('백업을 되돌리면 기록이 같고 복습도 이어진다', async () => {
  await seed()
  const raw = await exportBackup(1)
  await Promise.all(db.tables.map((t) => t.clear()))
  expect(await importBackup(raw)).toEqual({ ok: true, attempts: 2, cards: 1 })
  expect(JSON.parse(await exportBackup(1))).toEqual(JSON.parse(raw))
  await gradeCard((await db.cards.get('c1'))!, Rating.Good, 9, new Date(2027, 0, 3))
})
it('깨진 백업은 기존 기록을 건드리지 않는다', async () => {
  await seed()
  const before = await exportBackup(1)
  for (const raw of ['x', '{}', before.replace('"score":1', '"score":9')]) expect(await importBackup(raw)).toEqual({ ok: false })
  expect(await exportBackup(1)).toBe(before)
})
it('같은 카드를 다시 넣어도 복습 이력이 남는다', async () => {
  await seed()
  const before = await db.cards.get('c1')
  expect(await addCards([card, { ...card, id: 'c2' }, { ...card, id: 'c2' }], false, now)).toBe(1)
  expect(await db.cards.get('c1')).toEqual(before)
})
it('녹음 시간은 하루 단위로 쌓인다', async () => {
  const r = { unitId: 'u', question: 0, seconds: 30, blob: new Blob(['x']), peaks: [1] }
  await saveRecording(r, now)
  await saveRecording(r, now)
  expect((await db.voices.toArray())[0]).toMatchObject({ day: '2027-01-02', seconds: 60 })
})
it('같은 단어를 두 영역에 넣을 수 있고, 한쪽에서 빼도 외운 이력과 다른 쪽은 남는다', async () => {
  await addMyWord('talk', 'follow up', '후속 연락하다')
  await addMyWord('writing', 'follow up', '후속 연락하다')
  await gradeWord('talk', { id: 'word:follow up', en: 'follow up', ko: '후속 연락하다', kind: 'idiom', example: null, mine: true }, Rating.Good, 3, now)
  await removeMyWord('talk', 'word:follow up')
  expect((await db.myWords.toArray()).map((w) => w.track)).toEqual(['writing'])
  expect(await db.cards.get('word:follow up')).toBeDefined()
})
it('설정을 연달아 바꿔도 앞에 바꾼 것이 사라지지 않는다', async () => {
  const drop = (t: string) => changeSetting<{ tracks: string[] }>('listen', (v) => ({ tracks: (v?.tracks ?? ['a', 'b', 'c']).filter((x) => x !== t) }))
  await Promise.all([drop('a'), drop('b')])
  expect((await db.settings.get('listen'))?.value).toEqual({ tracks: ['c'] })
})
it('다시 틀린 문항은 이력을 두고 날짜만 당기며, 이미 밀린 카드는 미루지 않는다', async () => {
  await seed()
  const before = (await db.cards.get('c1'))!
  expect(before.due).toBeGreaterThan(now.getTime())
  await addCards([card], true, now)
  expect(await db.cards.get('c1')).toEqual({ ...before, due: now.getTime() })
  await addCards([card], true, new Date(2027, 0, 9))
  expect((await db.cards.get('c1'))!.due).toBe(now.getTime())
})
it('오늘 계획의 복습 장수는 하루 동안 그대로고 다음 날 새로 센다', async () => {
  await addCards([card], false, new Date(2027, 0, 1, 9))
  await startDay(now)
  expect((await planDayOf('2027-01-02'))?.cards).toBe(1)
  await gradeCard((await db.cards.get('c1'))!, Rating.Good, 9, now)
  await addCards([{ ...card, id: 'c2' }, { ...card, id: 'c3' }], false, now)
  await startDay(new Date(2027, 0, 2, 20))
  expect((await planDayOf('2027-01-02'))?.cards).toBe(1)
  expect(await waitingCards(now)).toBe(0)
  await startDay(new Date(2027, 0, 3, 9))
  expect(await planDayOf('2027-01-02')).toBeNull()
  expect((await planDayOf('2027-01-03'))?.cards).toBeGreaterThanOrEqual(2)
})
it('단어장에서 이름이 바뀐 단어는 복습 이력과 별표를 옮기고, 빠진 단어의 카드는 지운다', async () => {
  const edits = (await loadWordEdits()).teps
  const [old, next] = Object.entries(edits.fix).find(([, f]) => f.en)!
  const gone = 'fairly easy to drop'
  const card = (en: string) => ({ ...newCard({ id: wordId(en), source: 'teps', front: '뜻', back: en, note: '' }, new Date(0)), due: 77 })
  const dropped = Object.keys(edits.drop)[0]!
  await db.cards.bulkPut([card(old), card(dropped), card(gone)])
  await db.stars.put({ id: wordId(old), at: 1 })
  await settleWords()
  expect(await db.cards.get(wordId(next.en!))).toMatchObject({ due: 77, back: next.en })
  expect(await db.cards.get(wordId(old))).toBeUndefined()
  expect(await db.cards.get(wordId(dropped))).toBeUndefined()
  expect(await db.cards.get(wordId(gone)), '검수 목록에 없는 카드는 건드리지 않는다').toBeDefined()
  expect(await db.stars.get(wordId(next.en!))).toBeDefined()
})
it('단어가 다른 과목 단어장에만 남아 있으면 복습도 그 과목으로 옮기고, 카드 없이 별표만 있어도 옮긴다', async () => {
  const lists = Object.fromEntries(await Promise.all((['talk', 'writing', 'speaking', 'teps'] as const).map(async (t) => [t, new Set((await loadWords(t)).map((w) => w.id))] as const)))
  const { drop, fix } = (await loadWordEdits()).teps
  const elsewhere = Object.keys(drop).map(wordId).find((id) => !lists['teps']!.has(id) && lists['speaking']!.has(id) && !lists['talk']!.has(id) && !lists['writing']!.has(id))!
  await db.cards.put(newCard({ id: elsewhere, source: 'teps', front: '뜻', back: 'x', note: '' }, new Date(0)))
  const [old, next] = Object.entries(fix).find(([, f]) => f.en)!
  await db.stars.put({ id: wordId(old), at: 1 })
  await settleWords()
  expect((await db.cards.get(elsewhere))?.source).toBe('speaking')
  expect((await db.stars.toArray()).map((s) => s.id)).toEqual([wordId(next.en!)])
})
