import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import { Rating } from 'ts-fsrs'
import { exportBackup, importBackup } from '../src/data/backup'
import { db } from '../src/data/db'
import { addMyWord, removeMyWord } from '../src/data/words'
import { addCards, changeSetting, gradeCard, gradeWord, saveAttempts, saveRecording } from '../src/data/store'

const now = new Date(2027, 0, 2, 9)
const card = { id: 'c1', source: 'teps' as const, front: 'f', back: 'b', note: '' }
beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())) })

async function seed() {
  await saveAttempts([{ track: 'teps', part: 'G1', unitId: 'g1-1-01', question: 0, score: 1, seconds: 20, tag: '시제', mode: 'drill' }], now)
  await addCards([card], now)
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
  expect(await addCards([card, { ...card, id: 'c2' }, { ...card, id: 'c2' }], now)).toBe(1)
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
