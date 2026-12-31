import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

/** 만든 음성 가운데 이름이 맞는 mp3만 public에 넣고, 잰 쉼을 tools/voice/rhythm.json에 합친다. 사용법: voice-keep.mjs 폴더 */
const from = process.argv[2]
const file = 'tools/voice/rhythm.json'
const rhythm = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { us: {}, gb: {} }
let kept = 0
for (const name of readdirSync(from, { recursive: true, encoding: 'utf8' })) {
  if (/^voice(-gb)?\/[0-9a-f]{2}\/[0-9a-f]{14}\.mp3$/.test(name)) {
    mkdirSync(dirname(join('public', name)), { recursive: true })
    copyFileSync(join(from, name), join('public', name))
    kept++
  } else if (/^rhythm-\d+\.json$/.test(name)) {
    const part = JSON.parse(readFileSync(join(from, name), 'utf8'))
    for (const accent of ['us', 'gb']) Object.assign(rhythm[accent], part[accent])
  }
}
const lines = (rows) => Object.entries(rows).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')
writeFileSync(file, `{"us":{\n${lines(rhythm.us)}\n},"gb":{\n${lines(rhythm.gb)}\n}}\n`)
console.log('넣은 음성', kept)
