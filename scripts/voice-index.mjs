import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** 있는 음성 파일의 이름 앞 8자리를 이어 붙인 목록을 만든다. 음성을 더한 뒤 실행한다. 사용법: voice-index.mjs [음성 저장소 폴더]. 폴더를 주지 않으면 그쪽 목록은 그대로 둔다. */
const voiceRepo = process.argv[2]
const list = (dir) => (existsSync(dir) ? readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => /^[0-9a-f]{2}[\\/][0-9a-f]{14}\.mp3$/.test(f)).map((f) => f.slice(0, 2) + f.slice(3, 9)).sort().join('') : '')
for (const [accent, dir] of [['us', 'voice'], ['gb', 'voice-gb']]) {
  const file = `content/voice/${accent}.json`
  const names = list(join('public', dir))
  const more = voiceRepo ? list(join(voiceRepo, dir)) : (JSON.parse(readFileSync(file, 'utf8')).more ?? '')
  writeFileSync(file, `${JSON.stringify({ names, more })}\n`)
  console.log(accent, names.length / 8, more.length / 8)
}
if (voiceRepo) {
  const file = 'tools/voice/rhythm.json'
  const rhythm = JSON.parse(readFileSync(file, 'utf8'))
  const extra = JSON.parse(readFileSync(join(voiceRepo, 'rhythm.json'), 'utf8'))
  const lines = (a) => Object.entries({ ...rhythm[a], ...extra[a] }).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')
  writeFileSync(file, `{"us":{\n${lines('us')}\n},"gb":{\n${lines('gb')}\n}}\n`)
}
