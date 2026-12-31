import { Component, lazy, Suspense, useState, ViewTransition, type ReactNode } from 'react'
import { CalendarCheckIcon, CardsIcon, ChartBarIcon, ChatsCircleIcon, ExamIcon, HeadphonesIcon, HouseIcon, MicrophoneIcon, PencilSimpleLineIcon, TextAaIcon, WaveformIcon, XIcon } from '@phosphor-icons/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { db } from './data/db'
import { isUnlocked } from './data/lock'
import { dueCards } from './data/store'
import { Lock } from './features/Lock'
import { Today } from './features/Today'
import { useRoute } from './ui/hooks/route'
import { Loading, WORD_AREAS } from './ui/kit'
import { useSaveFailure } from './ui/hooks/device'
import { useSync } from './ui/hooks/sync'
import { useMinute } from './ui/hooks/timing'
import { useTheme } from './ui/hooks/theme'

const Speaking = lazy(() => import('./features/Speaking'))
const Teps = lazy(() => import('./features/Teps'))
const Talk = lazy(() => import('./features/Talk'))
const Writing = lazy(() => import('./features/Writing'))
const Review = lazy(() => import('./features/Review'))
const Words = lazy(() => import('./features/Words'))
const Listening = lazy(() => import('./features/Listening'))
const Calendar = lazy(() => import('./features/Calendar'))
const Records = lazy(() => import('./features/Records'))

const AREAS = [['', '오늘', HouseIcon], ['speaking', '토스', MicrophoneIcon], ['teps', '텝스', ExamIcon], ['talk', '회화', ChatsCircleIcon], ['writing', '작문', PencilSimpleLineIcon]] as const
const TOOLS = [['calendar', '달력', CalendarCheckIcon], ['review', '복습', CardsIcon], ['records', '기록', ChartBarIcon]] as const

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="stack reader" role="alert">
        <h1>화면을 열지 못했다</h1>
        <p>저장된 학습 기록은 지우지 않았다. 다시 불러와도 같으면 비공개 창인지, 브라우저 설정에서 이 사이트의 저장을 막았는지 확인한다.</p>
        <div className="row"><button type="button" className="btn main" onClick={() => window.location.reload()}>다시 불러오기</button></div>
      </div>
    )
  }
}

function Page({ area, rest }: { area: string; rest: string[] }) {
  if (area === 'speaking') return <Speaking path={rest} />
  if (area === 'teps') return <Teps path={rest} />
  if (area === 'talk') return <Talk path={rest} />
  if (area === 'writing') return <Writing path={rest} />
  if (area === 'words') return <Words path={rest} />
  if (area === 'listen') return <Listening />
  if (area === 'review') return <Review />
  if (area === 'calendar') return <Calendar />
  if (area === 'records') return <Records />
  return <Today />
}

export const App = () => <Boundary><Gate /></Boundary>

function Gate() {
  const open = useLiveQuery(isUnlocked, [])
  useTheme()
  if (open === undefined) return null
  return open ? <Shell /> : <Lock />
}

function Shell() {
  const [area = '', ...rest] = useRoute()
  const inExam = rest[0] === 'mock' && rest.length > 1
  const words = area === 'words'
  const listen = area === 'listen'
  const focus = listen || rest.length > (words ? 1 : 0)
  const minute = useMinute()
  const due = useLiveQuery(() => dueCards().count(), [minute]) ?? 0
  const failed = useSaveFailure()
  const cut = useLiveQuery(async () => ['key', 'repo', 'public', 'readonly', 'newer'].includes((await db.link.get('main'))?.problem ?? ''), []) ?? false
  useSync()
  const [replaced, setReplaced] = useState(false)
  const { needRefresh: [stale], updateServiceWorker } = useRegisterSW({ onNeedReload: () => setReplaced(true) })
  const reopen = () => { if (replaced) window.location.reload(); else void updateServiceWorker(true) }
  const link = ([path, label, Icon]: (typeof AREAS)[number] | (typeof TOOLS)[number]) => {
    const here = area === path
    return <a key={path} href={`#/${path}`} aria-current={here ? 'page' : undefined}><Icon size={26} weight={here ? 'fill' : 'regular'} aria-hidden="true" /><span className="label">{label}</span>{path === 'review' && due > 0 ? <span className="due">{due > 99 ? '99+' : due}</span> : null}</a>
  }
  return (
    <div className={`app${inExam ? '' : ' shell'}${focus && !inExam ? ' focus' : ''}`} data-track={(words ? rest[0] : area) || undefined}>
      {!inExam && (
        <header className="side">
          <a className="brand" href="#/" aria-label={`English Study 버전 ${import.meta.env.VITE_APP_VERSION}`}><i className="logo"><WaveformIcon size={22} weight="bold" aria-hidden="true" /></i><span>English Study</span><small className="num">v{import.meta.env.VITE_APP_VERSION}</small></a>
          <nav className="nav areas" aria-label="학습 영역">{AREAS.map(link)}<a className="phone" href="#/words" aria-current={words ? 'page' : undefined}><TextAaIcon size={26} weight={words ? 'fill' : 'regular'} aria-hidden="true" /><span className="label">단어</span></a></nav>
          <nav className="nav vocab" aria-label="단어 영역 메뉴"><p>단어</p>{WORD_AREAS.map(({ track, label, short, Icon }) => { const here = words && rest[0] === track; return <a key={track} href={`#/words/${track}`} aria-label={label} aria-current={here ? 'page' : undefined}><Icon size={26} weight={here ? 'fill' : 'regular'} aria-hidden="true" /><span className="label">{short}<span className="full"> 단어</span></span></a> })}<a href="#/listen" aria-current={listen ? 'page' : undefined}><HeadphonesIcon size={26} weight={listen ? 'fill' : 'regular'} aria-hidden="true" /><span className="label">랜덤 듣기</span></a></nav>
          <nav className="nav tools" aria-label="내 학습">{TOOLS.map(link)}</nav>
        </header>
      )}
      <main>
        {failed && <p className="note" role="alert">방금 한 일을 저장하지 못했을 수 있다. 기기의 남은 공간을 확인하고, 기록 화면에서 백업을 받아 둔다.</p>}
        {cut && !focus && area !== 'records' && <p className="note row between">기기 간 이어 하기가 멈췄다.<a className="btn" href="#/records">확인하기</a></p>}
        {(stale || replaced) && !focus && <p className="note row between">새 버전이 준비됐다.<button type="button" className="btn" onClick={reopen}>새 버전 열기</button></p>}
        {focus && !inExam && <a className="leave" href={listen ? '#/words' : `#/${words ? `${area}/${rest[0]}` : area}`} aria-label="나가기"><XIcon size={26} weight="bold" aria-hidden="true" /></a>}
        <Boundary key={[area, ...rest].join('/')}>
          <Suspense fallback={<Loading />}>
            <ViewTransition key={[area, ...rest].join('/')}><div><Page area={area} rest={rest} /></div></ViewTransition>
          </Suspense>
        </Boundary>
      </main>
    </div>
  )
}
