import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { loadVoiceNames } from '../src/data/content'
import { cast, spoken, voiceName, voicePath, type Accent } from '../src/domain/voice'
import { readPauses } from '../src/domain/words'
import { everyLine } from './lines'

it.each(['us', 'gb'] as const)('%s: 음성 목록과 실제 파일이 같고, 쓰지 않거나 겹치는 파일이 없다', async (accent: Accent) => {
  const root = accent === 'gb' ? 'voice-gb' : 'voice'
  const lines = await everyLine()
  const texts = new Set([...lines.values()].map((l) => `${l.who ?? 'W'}|${spoken(l.text)}`))
  expect(texts.size).toBe(lines.size)
  if (process.env['VOICE_LIST']) writeFileSync(process.env['VOICE_LIST'], JSON.stringify([...lines.values()].map((l) => ({ who: l.who ?? 'W', text: spoken(l.text), file: voicePath(l, accent) }))))
  const wanted = new Set([...lines.values()].map((l) => voicePath(l, accent)))
  const names = (await loadVoiceNames())[accent]
  const listed = [...lines.values()].filter((l) => names.get(voiceName(l).slice(0, 8)) === 'app')
  expect(listed.filter((l) => !existsSync(`public/${voicePath(l, accent)}`)).map((l) => l.text)).toEqual([])
  const kept = readdirSync(`public/${root}`, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.mp3') && f !== 'silent.mp3').map((f) => `${root}/${f}`)
  expect(kept.filter((f) => !wanted.has(f))).toEqual([])
  expect([...names.values()].filter((home) => home === 'app').length).toBe(kept.length)
  /** 따로 둔 음성은 파일 대신 목록으로 본다. 목록은 그 저장소의 파일에서 만든다. */
  const known = new Set([...lines.values()].map((l) => voiceName(l).slice(0, 8)))
  expect([...names.keys()].filter((n) => !known.has(n))).toEqual([])
}, 30_000)
it.each(['us', 'gb'] as const)('%s: 앱이 읽는 모든 말에 녹음이 있다', async (accent) => {
  const names = (await loadVoiceNames())[accent]
  expect([...(await everyLine()).values()].filter((l) => !names.has(voiceName(l).slice(0, 8))).map((l) => l.text)).toEqual([])
}, 30_000)
it('숙어의 물결표와 줄임표는 읽지 않는다', () => {
  expect([spoken('Would you be up for ...ing?'), spoken('be short (two people)'), spoken("What's the point of ~?")]).toEqual(['Would you be up for?', 'be short', "What's the point of?"])
})
/** 소리로 읽을 수 있는 글자만 녹음으로 넘긴다. 공부법의 화살표를 arrow라고 읽은 일이 있었다. */
it('읽을 수 없는 기호는 녹음하는 말에 들어가지 않는다', async () => {
  expect([...(await everyLine()).values()].map((l) => spoken(l.text)).filter((t) => !/^[A-Za-z0-9é ,.?!'’"“”;:\-–—$%&]+$/.test(t))).toEqual([])
})
it('끊는 자리는 원래 문장의 빈칸이다', () => {
  expect([...readPauses(['I waited / because it rained.'])]).toEqual([['I waited because it rained.', [8]]])
})
it('고른 목소리가 내 말을, 반대 목소리가 상대 말을 맡고, 정해진 배역은 바뀌지 않는다', () => {
  expect([cast({ text: 'a' }, 'M').who, cast({ text: 'a', other: true }, 'M').who, cast({ text: 'a', who: 'W' }, 'M').who]).toEqual(['M', 'W', 'W'])
})
