import { useState } from 'react'
import { WaveformIcon } from '@phosphor-icons/react'
import { unlock } from '../data/lock'

export function Lock() {
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const [state, setState] = useState<'idle' | 'checking' | 'wrong' | 'failed'>('idle')
  const submit = async () => {
    setState('checking')
    try {
      if (!(await unlock(password))) setState('wrong')
    } catch {
      setState('failed')
    }
  }
  return (
    <main className="gate">
      <form className="panel stack" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <p className="brand"><i className="logo"><WaveformIcon size={22} weight="bold" aria-hidden="true" /></i>English Study <small className="num">v{import.meta.env.VITE_APP_VERSION}</small></p>
        <h1>비밀번호</h1>
        <input className="sr" type="text" name="username" autoComplete="username" value="english-study" readOnly tabIndex={-1} aria-hidden="true" />
        <label className="field">비밀번호 입력<input type={shown ? 'text' : 'password'} name="password" autoComplete="current-password" autoCapitalize="off" autoCorrect="off" spellCheck={false} value={password} onChange={(e) => { setPassword(e.target.value); setState('idle') }} /></label>
        <label className="check"><input type="checkbox" checked={shown} onChange={(e) => setShown(e.target.checked)} />입력한 글자 보기</label>
        {state === 'wrong' && <p className="note bad" role="alert">비밀번호가 다르다. 빠진 글자나 띄어쓰기를 확인한다.</p>}
        {state === 'failed' && <p className="note bad" role="alert">이 브라우저에서 확인하지 못했다. 비공개 창이 아닌지, 이 사이트의 저장을 막지 않았는지 본 뒤 다시 누른다.</p>}
        <button type="submit" className="btn main big" disabled={!password.trim() || state === 'checking'}>{state === 'checking' ? '확인하는 중' : '열기'}</button>
        <p className="muted small">한 번 열면 이 브라우저에서는 다시 묻지 않는다.</p>
      </form>
    </main>
  )
}
