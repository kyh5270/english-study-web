import { Component, lazy, Suspense, useState, type ReactNode } from 'react'
import { CalendarCheckIcon, CardsIcon, ChartBarIcon, ChatsCircleIcon, ExamIcon, BookOpenIcon, HeadphonesIcon, HouseIcon, MicrophoneIcon, PencilSimpleLineIcon, TextAaIcon, WaveformIcon } from '@phosphor-icons/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { db } from './data/db'
import { isUnlocked } from './data/lock'
import { dueCards, setSetting } from './data/store'
import { Lock } from './features/Lock'
import { Today } from './features/Today'
import { useRoute, useVisit } from './ui/hooks/route'
import { Loading, WORD_AREAS } from './ui/kit'
import { useKeepData, useSaveFailure } from './ui/hooks/device'
import { focusHere } from './ui/hooks/focus'
import { useSync } from './ui/hooks/sync'
import { useDayStart } from './ui/hooks/plan'
import { useMinute, useOnMount } from './ui/hooks/timing'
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
const Settings = lazy(() => import('./features/Settings'))

const AREAS = [['', '오늘', HouseIcon], ['speaking', '토스', MicrophoneIcon], ['teps', '텝스', ExamIcon], ['talk', '회화', ChatsCircleIcon], ['writing', '작문', PencilSimpleLineIcon]] as const
const WORDS = [['words', '단어', TextAaIcon], ['listen', '랜덤 듣기', HeadphonesIcon]] as const
const TOOLS = [['calendar', '달력', CalendarCheckIcon], ['review', '복습', CardsIcon], ['records', '기록', ChartBarIcon]] as const

const STUDY: readonly string[] = [...WORD_AREAS.map((a) => a.track), 'review']

/** 아이폰에서는 과목 넷과 복습이 "학습" 한 탭에 있다. 늘 같은 자리와 색으로 보여 어디 있는지 다시 찾지 않게 한다. */
function StudySwitch({ here, due }: { here: string; due: number }) {
  useOnMount(() => void setSetting('studyArea', here))
  return (
    <nav className="study-switch" aria-label="학습 과목">
      {WORD_AREAS.map(({ track, short, Icon }) => <a key={track} data-track={track} href={`#/${track}`} aria-current={here === track ? 'page' : undefined}><Icon size={24} weight={here === track ? 'fill' : 'regular'} aria-hidden="true" />{short}</a>)}
      <a data-track="review" href="#/review"><CardsIcon size={24} aria-hidden="true" />복습{due > 0 && <span className="due">{due > 99 ? '99+' : due}</span>}</a>
    </nav>
  )
}
const RecordSwitch = ({ here }: { here: string }) => <nav className="pair" aria-label="기록과 달력">{([['records', '기록'], ['calendar', '달력']] as const).map(([path, label]) => <a key={path} href={`#/${path}`} aria-current={here === path ? 'page' : undefined}>{label}</a>)}</nav>

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="stack reader" role="alert">
        <h1>화면을 열지 못했다</h1>
        <p>인터넷 연결을 확인하고 다시 불러온다. 저장된 학습 기록은 지우지 않았다. 연결됐는데도 같으면 비공개 창인지, 브라우저 설정에서 이 사이트의 저장을 막았는지 확인한다.</p>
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
  if (area === 'review') return <Review path={rest} />
  if (area === 'calendar') return <Calendar />
  if (area === 'records') return <Records />
  if (area === 'settings') return <Settings />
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
  const visit = useVisit()
  const inExam = rest[0] === 'mock' && rest.length > 1
  const words = area === 'words'
  const listen = area === 'listen'
  const focus = area === 'review' || (rest.length > (words ? 1 : 0))
  const quiet = focus || listen
  const study = useLiveQuery(async () => (await db.settings.get('studyArea'))?.value as string | undefined, []) ?? 'speaking'
  const minute = useMinute()
  const due = useLiveQuery(() => dueCards().count(), [minute]) ?? 0
  const failed = useSaveFailure()
  const cut = useLiveQuery(async () => ['key', 'repo', 'public', 'readonly', 'newer'].includes((await db.link.get('main'))?.problem ?? ''), []) ?? false
  useSync()
  useDayStart()
  useKeepData(useLiveQuery(async () => (await db.attempts.count()) > 0, []) ?? false)
  const [replaced, setReplaced] = useState(false)
  const { needRefresh: [stale], updateServiceWorker } = useRegisterSW({ onNeedReload: () => setReplaced(true) })
  const reopen = () => { if (replaced) window.location.reload(); else void updateServiceWorker(true) }
  const link = ([path, label, Icon]: (typeof AREAS)[number] | (typeof WORDS)[number] | (typeof TOOLS)[number]) => {
    const here = area === path || (path === 'records' && area === 'settings')
    return <a key={path} href={`#/${path}`} aria-current={here ? 'page' : undefined}><Icon size={26} weight={here ? 'fill' : 'regular'} aria-hidden="true" /><span className="label">{label}</span>{path === 'review' && due > 0 ? <span className="due">{due > 99 ? '99+' : due}</span> : null}</a>
  }
  const tab = ([path, label, Icon, here]: readonly [string, string, typeof HouseIcon, boolean]) => <a key={label} href={`#/${path}`} aria-current={here ? 'page' : undefined}><Icon size={26} weight={here ? 'fill' : 'regular'} aria-hidden="true" /><span className="label">{label}</span></a>
  const tabs = [['', '오늘', HouseIcon, area === ''], [study, '학습', BookOpenIcon, STUDY.includes(area)], ['words', '단어', TextAaIcon, words], ['listen', '듣기', HeadphonesIcon, listen], ['records', '기록', ChartBarIcon, ['records', 'calendar', 'settings'].includes(area)]] as const
  return (
    <div className={`app${inExam ? '' : ' shell'}${focus && !inExam ? ' focus' : ''}`} data-track={(words ? rest[0] : area) || undefined}>
      {!inExam && (
        <header className="side">
          <a className="brand" href="#/"><i className="logo"><WaveformIcon size={22} weight="bold" aria-hidden="true" /></i><span>English Study</span> <small className="num">v{import.meta.env.VITE_APP_VERSION}</small></a>
          <nav className="nav areas" aria-label="학습 영역">{AREAS.map(link)}</nav>
          <nav className="nav tabs" aria-label="메뉴">{tabs.map(tab)}</nav>
          <nav className="nav vocab" aria-label="단어">{WORDS.map(link)}</nav>
          <nav className="nav tools" aria-label="내 학습">{TOOLS.map(link)}</nav>
        </header>
      )}
      <main>
        {failed && <p className="note" role="alert">방금 한 일을 저장하지 못했을 수 있다. 기기의 남은 공간을 확인하고, 설정 화면에서 백업을 받아 둔다.</p>}
        {cut && !quiet && area !== 'settings' && <p className="note row between">기기 간 이어 하기가 멈췄다.<a className="btn" href="#/settings">확인하기</a></p>}
        {(stale || replaced) && !quiet && <p className="note row between">새 버전이 준비됐다.<button type="button" className="btn" onClick={reopen}>새 버전 열기</button></p>}
        {!focus && WORD_AREAS.some((a) => a.track === area) && <StudySwitch key={area} here={area} due={due} />}
        {(area === 'records' || area === 'calendar') && <RecordSwitch here={area} />}
        <Boundary key={[area, ...rest, visit].join('/')}>
          <Suspense fallback={<Loading />}>
            <div className="page" ref={focusHere} tabIndex={-1}><Page area={area} rest={rest} /></div>
          </Suspense>
        </Boundary>
      </main>
    </div>
  )
}
