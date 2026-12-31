import { existsSync, readdirSync, writeFileSync } from 'node:fs'

/** 있는 음성 파일의 이름 앞 8자리를 이어 붙인 목록을 만든다. 음성을 더한 뒤 실행한다. */
for (const [accent, dir] of [['us', 'public/voice'], ['gb', 'public/voice-gb']]) {
  const files = existsSync(dir) ? readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => /^[0-9a-f]{2}[\\/][0-9a-f]{14}\.mp3$/.test(f)) : []
  writeFileSync(`content/voice/${accent}.json`, `${JSON.stringify({ names: files.map((f) => f.slice(0, 2) + f.slice(3, 9)).sort().join('') })}\n`)
  console.log(accent, files.length)
}
