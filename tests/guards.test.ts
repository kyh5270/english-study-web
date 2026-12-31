import { ESLint } from 'eslint'
import stylelint from 'stylelint'
import { expect, it } from 'vitest'

const eslint = new ESLint()
const cases: [string, string, string, string][] = [
  ['domain의 React 사용', 'src/domain/day.ts', "import { useState } from 'react'\nexport const x = useState", 'no-restricted-imports'],
  ['domain의 저장소 사용', 'src/domain/day.ts', "import { db } from '../data/db'\nexport const x = db", 'no-restricted-imports'],
  ['data의 화면 사용', 'src/data/db.ts', "import { App } from '../ui/App'\nexport const x = App", 'no-restricted-imports'],
  ['화면의 useEffect', 'src/features/x.tsx', "import { useEffect } from 'react'\nexport const x = useEffect", 'no-restricted-imports'],
  ['임시 타이머', 'src/features/x.tsx', 'export const x = () => setTimeout(() => 0, 9)', 'no-restricted-syntax'],
  ['외부 전송', 'src/data/db.ts', "export const x = () => fetch('/x')", 'no-restricted-globals'],
  ['변명 주석', 'src/domain/day.ts', '// 일단 이렇게 둔다\nexport const x = 1', 'local/strict-comments'],
  ['any', 'src/domain/day.ts', 'export const x: any = 1', '@typescript-eslint/no-explicit-any'],
  ['타입 검사 끄기', 'src/domain/day.ts', "/* eslint-disable */\n// @ts-ignore\nexport const x: number = 'a'", '@typescript-eslint/ban-ts-comment'],
]
it.each(cases)('ESLint가 %s을 막는다', async (_, filePath, code, rule) => {
  const [result] = await eslint.lintText(code, { filePath })
  expect(result?.messages.map((m) => m.ruleId)).toContain(rule)
}, 30_000)
it.each([['a { color: #fff; }', 'color-no-hex'], ['a { outline: none; }', 'declaration-property-value-disallowed-list']])('Stylelint가 %s를 막는다', async (code, rule) => {
  const { results } = await stylelint.lint({ code, codeFilename: 'src/styles/app.css' })
  expect(results[0]?.warnings.map((w) => w.rule)).toContain(rule)
})
