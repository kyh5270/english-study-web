// 사용법: node scripts/validate-content.mjs <teps|speaking|talk|writing> <파일...>
import { readFileSync } from 'node:fs'
import { z } from 'zod'
import { speakingUnit, talkScene, tepsUnit, writingTask } from '../src/domain/content.ts'

const schemas = { teps: tepsUnit, speaking: speakingUnit, talk: talkScene, writing: writingTask }
const [kind, ...files] = process.argv.slice(2)
const schema = schemas[kind]
if (!schema || files.length === 0) throw new Error('종류와 파일을 지정하세요')
let failed = false
for (const file of files) {
  const result = z.array(schema).safeParse(JSON.parse(readFileSync(file, 'utf8')))
  if (result.success) console.log(`OK ${file}: ${result.data.length}`)
  else {
    failed = true
    console.error(file, z.prettifyError(result.error))
  }
}
process.exit(failed ? 1 : 0)
