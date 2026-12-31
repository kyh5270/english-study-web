import { existsSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { loadVoiceNames } from '../src/data/content'
import { spoken, voiceName, voicePath } from '../src/domain/voice'
import { everyLine } from './lines'

/** 쉬어야 할 곳, 실제로 쉰 곳, 쉬지 않고 이어 읽은 가장 긴 초. tools/voice/check.py가 완성된 파일에서 쟀다. */
type Row = [stops: number, pauses: number, longest: number]
const LONGEST = 5
const CALM = 4
const rhythm = JSON.parse(readFileSync('tools/voice/rhythm.json', 'utf8')) as Record<'us' | 'gb', Record<string, Row>>

it.each(['us', 'gb'] as const)('%s: 긴 말은 모두 쉼을 쟀고, 몰아서 읽는 곳이 없다', async (accent) => {
  const names = (await loadVoiceNames())[accent]
  const long = [...(await everyLine()).values()].filter((l) => spoken(l.text).split(/\s+/).length >= 8 && names.has(voiceName(l).slice(0, 8)) && existsSync(`public/${voicePath(l, accent)}`))
  const row = (l: (typeof long)[number]) => rhythm[accent][voiceName(l).slice(0, 8)]
  expect(long.filter((l) => !row(l)).map((l) => l.text)).toEqual([])
  expect(long.filter((l) => { const [stops, pauses, longest] = row(l)!; return longest > LONGEST || (pauses < stops && longest > CALM) }).map((l) => `${l.text} ${JSON.stringify(row(l))}`)).toEqual([])
}, 30_000)
