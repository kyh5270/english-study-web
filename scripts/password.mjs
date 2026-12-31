import { pbkdf2Sync, randomBytes } from 'node:crypto'

const password = process.argv[2]?.trim() ?? ''
if (password.length < 20) throw new Error('20자 이상으로 정한다. 예: node scripts/password.mjs "새 비밀번호"')
const salt = randomBytes(16)
console.log(`const SALT = '${salt.toString('hex')}'\nconst HASH = '${pbkdf2Sync(password, salt, 600_000, 32, 'sha256').toString('hex')}'`)
