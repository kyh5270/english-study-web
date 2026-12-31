import { db } from './db'

/** 비밀번호 자체는 어디에도 두지 않는다. 바꿀 때는 아래 두 값을 새로 만든다(README의 비밀번호 항목). */
const SALT = '214c596be5382abaa96d08e79bb18cb6'
const HASH = '748bac9319628635351e507d46122e773d38f56b91cb2b46713043006fb0e8fc'
const ROUNDS = 600_000

async function digest(password: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const salt = Uint8Array.from(SALT.match(/../g)!, (h) => parseInt(h, 16))
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, key, 256)
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('')
}
/** 비밀번호를 바꾸면 이미 열어 둔 기기도 다시 묻는다. */
export const isUnlocked = async (): Promise<boolean> => (await db.settings.get('unlocked'))?.value === HASH
export async function unlock(password: string): Promise<boolean> {
  if ((await digest(password.trim())) !== HASH) return false
  await db.settings.put({ key: 'unlocked', value: HASH })
  return true
}
export const lock = () => db.settings.delete('unlocked')
