import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { loadSpeaking, loadTalk, loadTeps } from '../src/data/content'
import { loadWords } from '../src/data/words'
import { listeningLines, toItems } from '../src/domain/teps'
import { questionText, sampleText, unitSteps } from '../src/domain/timeline'
import { spoken, voiceName, voicePath, type Line } from '../src/domain/voice'
import { readPauses, sentenceOf } from '../src/domain/words'

/** 앱이 소리 내는 모든 말. 새 문항을 넣으면 여기서 빠진 음성 파일이 드러난다. */
async function everyLine(): Promise<Map<string, Line>> {
  const lines: Line[] = [{ text: 'Hello. If you can hear this, the sound is working.' }]
  for (const t of ['talk', 'writing', 'speaking', 'teps'] as const) for (const w of await loadWords(t)) lines.push({ text: w.en }, ...(w.example ? [{ text: sentenceOf(w.example) }] : []))
  for (const s of await loadTalk()) for (const t of s.turns) lines.push(t.who === 'me' ? { who: 'W', text: t.sample } : { who: 'M', text: t.en })
  for (const u of await loadSpeaking()) for (const s of unitSteps(u)) {
    if (u.part === 'respond' || u.part === 'info') lines.push({ who: 'W', text: questionText(u, s.question) })
    lines.push({ who: 'W', text: sampleText(u, s.question) })
  }
  for (const i of toItems(await loadTeps.listening())) lines.push(...listeningLines(i, true))
  return new Map(lines.filter((l) => l.text).map((l) => [voiceName(l), l]))
}
it('모든 말에 겹치지 않는 음성 파일이 있다', async () => {
  const lines = await everyLine()
  const texts = new Set([...lines.values()].map((l) => `${l.who ?? 'W'}|${spoken(l.text)}`))
  expect(texts.size).toBe(lines.size)
  if (process.env['VOICE_LIST']) writeFileSync(process.env['VOICE_LIST'], JSON.stringify([...lines.values()].map((l) => ({ who: l.who ?? 'W', text: spoken(l.text), file: voicePath(l) }))))
  const wanted = new Set([...lines.values()].map(voicePath))
  expect([...lines.values()].filter((l) => !existsSync(`public/${voicePath(l)}`)).map((l) => l.text)).toEqual([])
  const kept = readdirSync('public/voice', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.mp3') && f !== 'silent.mp3').map((f) => `voice/${f}`)
  expect(kept.filter((f) => !wanted.has(f))).toEqual([])
}, 30_000)
it('숙어의 물결표와 줄임표는 읽지 않는다', () => {
  expect([spoken('Would you be up for ...ing?'), spoken('be short (two people)'), spoken("What's the point of ~?")]).toEqual(['Would you be up for?', 'be short', "What's the point of?"])
})
it('끊는 자리는 원래 문장의 빈칸이다', () => {
  expect([...readPauses(['I waited / because it rained.'])]).toEqual([['I waited because it rained.', [8]]])
})
