import type { Problem } from './db'

/** 밖으로 나가는 요청은 이 파일에서만, 사용자가 연결한 비공개 저장소로만 보낸다. */
export const RECORDS = 'english-study-records'
const FILE = 'records.json'

export class SyncError extends Error {
  readonly problem: Problem
  constructor(problem: Problem) {
    super(problem)
    this.problem = problem
  }
}
export interface Remote { sha: string; text: string }
interface Account { token: string; owner: string }

async function call(token: string, path: string, init: { method?: string; body?: string; accept?: string } = {}): Promise<Response> {
  let res: Response
  try {
    res = await fetch(`https://api.github.com${path}`, {
      method: init.method ?? 'GET', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', body: init.body ?? null,
      headers: { Authorization: `Bearer ${token}`, Accept: init.accept ?? 'application/vnd.github+json', ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
    })
  } catch {
    throw new SyncError('offline')
  }
  if (res.status === 401) throw new SyncError('key')
  const busy = res.status === 403 && (res.headers.get('x-ratelimit-remaining') === '0' || res.headers.has('retry-after'))
  if (busy || res.status >= 500 || res.status === 429) throw new SyncError('server')
  return res
}
const base = (a: Account) => `/repos/${encodeURIComponent(a.owner)}/${RECORDS}`

/** 열 때마다 비공개인지 확인한다. 나중에 공개로 바뀌면 보내지 않는다. */
export async function checkPrivate(a: Account): Promise<void> {
  const res = await call(a.token, base(a))
  if (!res.ok) throw new SyncError('repo')
  if (((await res.json()) as { private?: boolean }).private !== true) throw new SyncError('public')
}
export async function whoOwns(token: string): Promise<string> {
  const res = await call(token, '/user')
  if (!res.ok) throw new SyncError('key')
  return ((await res.json()) as { login: string }).login
}
/** 지난번에 받은 것(known)과 같으면 내용을 다시 받지 않는다. 1MB가 넘는 파일은 object 형식으로 물어야 이름표를 준다. */
export async function readRecords(a: Account, known: string | null = null): Promise<Remote | 'same' | null> {
  const res = await call(a.token, `${base(a)}/contents/${FILE}`, { accept: 'application/vnd.github.object+json' })
  if (res.status === 404) return null
  if (!res.ok) throw new SyncError('readonly')
  const { sha } = (await res.json()) as { sha: string }
  if (sha === known) return 'same'
  const blob = await call(a.token, `${base(a)}/git/blobs/${sha}`, { accept: 'application/vnd.github.raw+json' })
  if (!blob.ok) throw new SyncError('server')
  return { sha, text: await blob.text() }
}
function base64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let out = ''
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(out)
}
/** 그사이 다른 기기가 먼저 올렸으면 false. 덮어쓰지 않고 다시 받아 합친다. */
export async function writeRecords(a: Account, text: string, sha: string | null): Promise<boolean> {
  const res = await call(a.token, `${base(a)}/contents/${FILE}`, { method: 'PUT', body: JSON.stringify({ message: '학습 기록', content: base64(text), ...(sha ? { sha } : {}) }) })
  if (res.status === 409 || res.status === 422) return false
  if (!res.ok) throw new SyncError('readonly')
  return true
}
