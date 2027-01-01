import js from '@eslint/js'
import hooks from 'eslint-plugin-react-hooks'
import ts from 'typescript-eslint'

const noUi = ['react', 'react-dom', 'dexie', 'dexie-react-hooks', '**/data/*', '**/features/*', '**/ui/*']
const ban = (patterns, message) => ({ 'no-restricted-imports': ['error', { patterns: [{ group: patterns, message }] }] })

const strictComments = {
  create: (context) => ({
    Program() {
      for (const c of context.sourceCode.getAllComments()) {
        if (c.type === 'Block' && c.value.startsWith('*') && c.loc.start.line === c.loc.end.line) continue
        context.report({ loc: c.loc, message: '한 줄 문서 주석만 쓴다. 설명이 더 필요하면 코드를 고친다.' })
      }
    },
  }),
}
const domainOnly = ban(noUi, 'domain은 화면과 저장소를 모르는 순수 규칙이다.')
const noEffect = { name: 'react', importNames: ['useEffect', 'useLayoutEffect', 'useInsertionEffect'], message: 'src/ui/hooks의 훅을 쓴다.' }

export default ts.config(
  { ignores: ['dist', 'node_modules', '.agents', '.claude', 'test-results', 'playwright-report'] },
  { linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' }, plugins: { local: { rules: { 'strict-comments': strictComments } } } },
  js.configs.recommended,
  ...ts.configs.strict,
  hooks.configs.flat['recommended-latest'],
  {
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/ban-ts-comment': 'error',
    },
  },
  { files: ['scripts/**', 'tests/**', '*.config.*'], languageOptions: { globals: { process: 'readonly', console: 'readonly', URL: 'readonly' } } },
  { files: ['src/domain/**'], rules: domainOnly },
  { files: ['src/features/**', 'src/ui/**', 'src/*.tsx'], ignores: ['src/ui/hooks/**'], rules: { 'no-restricted-imports': ['error', { paths: [noEffect] }] } },
  { files: ['src/**'], ignores: ['src/ui/hooks/**'], rules: { 'no-restricted-syntax': ['error',
    { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: 'HTML을 직접 넣지 않는다.' },
    { selector: 'CallExpression[callee.name=/^(setTimeout|setInterval|requestAnimationFrame)$/]', message: '타이머는 src/ui/hooks에서만 만든다.' },
    { selector: 'CallExpression[callee.property.name=/^(setTimeout|setInterval|requestAnimationFrame)$/]', message: '타이머는 src/ui/hooks에서만 만든다.' }] } },
  { files: ['src/data/**'], rules: ban(['**/features/*', '**/ui/*'], 'data는 화면을 모른다.') },
  {
    files: ['src/**'],
    rules: {
      'local/strict-comments': 'error',
      'no-restricted-globals': ['error', { name: 'fetch', message: '학습 자료를 밖으로 보내지 않는다.' }, 'XMLHttpRequest', 'WebSocket', 'EventSource', 'localStorage'],
      'no-restricted-properties': ['error', { object: 'navigator', property: 'sendBeacon' }],
    },
  },
  { files: ['src/data/github.ts', 'src/data/hear.ts'], rules: { 'no-restricted-globals': ['error', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'localStorage'] } },
)
