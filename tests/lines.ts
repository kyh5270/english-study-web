import { loadLesson, loadSpeaking, loadTalk, loadTeps } from '../src/data/content'
import { LESSONS, lessonLines } from '../src/domain/guide'
import { loadWords } from '../src/data/words'
import { listeningLines, toItems } from '../src/domain/teps'
import { questionText, sampleText, unitSteps } from '../src/domain/timeline'
import { cast, voiceName, type Line } from '../src/domain/voice'
import { sentenceOf } from '../src/domain/words'

/** 앱이 소리 내는 모든 말. 새 문항을 넣으면 여기서 빠진 음성 파일이 드러난다. */
export async function everyLine(): Promise<Map<string, Line>> {
  const lines: Line[] = [{ text: 'Hello. If you can hear this, the sound is working.' }]
  for (const t of ['talk', 'writing', 'speaking', 'teps'] as const) for (const w of await loadWords(t)) lines.push({ text: w.en }, ...(w.example ? [{ text: sentenceOf(w.example) }] : []))
  for (const s of await loadTalk()) for (const t of s.turns) lines.push(t.who === 'me' ? { text: t.sample } : { other: true, text: t.en })
  for (const u of await loadSpeaking()) for (const s of unitSteps(u)) {
    if (u.part === 'respond' || u.part === 'info') lines.push({ who: 'W', text: questionText(u, s.question) })
    lines.push({ text: sampleText(u, s.question) })
  }
  for (const i of toItems(await loadTeps.listening())) lines.push(...listeningLines(i, true))
  for (const id of [...LESSONS.teps, ...LESSONS.speaking].flatMap((g) => g.ids)) lines.push(...((l) => (l ? lessonLines(l) : []))(await loadLesson(id)))
  return new Map(lines.filter((l) => l.text).flatMap((l) => [cast(l, 'W'), cast(l, 'M')]).map((l) => [voiceName(l), l]))
}
