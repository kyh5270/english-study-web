import type { CSSProperties, ReactNode } from 'react'
import { ArticleIcon, BookOpenTextIcon, BriefcaseIcon, CaretLeftIcon, CardsIcon, ChatCenteredTextIcon, ChatsCircleIcon, CheckIcon, EnvelopeSimpleIcon, ExamIcon, HeadphonesIcon, HouseIcon, ImageIcon, MicrophoneIcon, PencilSimpleLineIcon, PhoneCallIcon, PresentationChartIcon, PuzzlePieceIcon, SuitcaseRollingIcon, TableIcon, TextAaIcon, XIcon } from '@phosphor-icons/react'
import type { PlanItem } from '../domain/planner'

export const TRACK: Record<PlanItem['track'], { label: string; Icon: typeof HouseIcon }> = {
  speaking: { label: '토익 스피킹', Icon: MicrophoneIcon }, teps: { label: 'TEPS', Icon: ExamIcon }, talk: { label: '회화', Icon: ChatsCircleIcon },
  writing: { label: '작문', Icon: PencilSimpleLineIcon }, review: { label: '복습', Icon: CardsIcon },
}
export const WORD_AREAS = [
  { track: 'talk', label: '회화 단어', short: '회화', Icon: ChatsCircleIcon }, { track: 'writing', label: '작문 단어', short: '작문', Icon: PencilSimpleLineIcon },
  { track: 'speaking', label: '토스 단어', short: '토스', Icon: MicrophoneIcon }, { track: 'teps', label: '텝스 단어', short: '텝스', Icon: ExamIcon },
] as const
const PART_ICON: Record<string, typeof HouseIcon> = {
  read: BookOpenTextIcon, picture: ImageIcon, respond: PhoneCallIcon, info: TableIcon, opinion: ChatCenteredTextIcon, L3: ChatsCircleIcon, L4: MicrophoneIcon, L5: PresentationChartIcon, L: HeadphonesIcon, V1: ChatCenteredTextIcon, G3: ExamIcon, R4: BookOpenTextIcon, V: TextAaIcon, G: PuzzlePieceIcon, R: ArticleIcon,
  daily: HouseIcon, travel: SuitcaseRollingIcon, work: BriefcaseIcon, email: EnvelopeSimpleIcon, report: PresentationChartIcon,
}
export function PartIcon({ part, done = false }: { part: string; done?: boolean }) {
  const Icon = done ? CheckIcon : (PART_ICON[part] ?? PART_ICON[part.slice(0, 1)] ?? ArticleIcon)
  return <span className="icon" aria-hidden="true"><Icon size={24} weight={done ? 'bold' : 'duotone'} /></span>
}

export const VOICE = [0.18, 0.34, 0.62, 0.4, 0.78, 1, 0.7, 0.44, 0.24, 0.52, 0.86, 0.64, 0.36, 0.2, 0.46, 0.92, 0.74, 0.5, 0.3, 0.16, 0.38, 0.68, 0.48, 0.22]
export function Bars({ values = VOICE, on = 0, className = '' }: { values?: readonly number[]; on?: number; className?: string }) {
  return <span className={`bars ${className}`} aria-hidden="true">{values.map((v, i) => <i key={i} className={i < on ? 'on' : undefined} style={{ '--v': Math.max(0.05, v), '--n': i } as CSSProperties} />)}</span>
}

/** 점수(0~1)를 막대 높이와 색으로 남긴다. 푸는 동안에는 진행 막대가 되고, 끝나면 그대로 결과가 된다. */
export function Marks({ scores, total, at = scores.length, big = false }: { scores: readonly number[]; total: number; at?: number; big?: boolean }) {
  return <div className={big ? 'marks big' : 'marks'} aria-hidden="true">{Array.from({ length: total }, (_, i) => { const s = scores[i]; return <i key={i} className={s === undefined ? (i === at ? 'now' : '') : `${s >= 0.99 ? 'hit' : 'miss'}${i === at ? ' here' : ''}`} style={big && s !== undefined ? { '--v': 0.25 + s * (0.5 + VOICE[(i * 5) % VOICE.length]! * 0.25), '--n': i } as CSSProperties : undefined} /> })}</div>
}
export const Meter = ({ value }: { value: number }) => <span className="meter" aria-hidden="true"><i style={{ width: `${Math.round(value * 100)}%` }} /></span>
export const Back = ({ to, children }: { to: string; children: ReactNode }) => <a className="back" href={to}><CaretLeftIcon size={18} weight="bold" aria-hidden="true" />{children}</a>
/** 공부하는 화면의 맨 위 줄. 나가기, 제목, 진행을 한 줄에 둔다. */
export function Bar({ to, title, children, heading: Name = 'h1' }: { to: string; title: string; children?: ReactNode; heading?: 'h1' | 'p' }) {
  return <div className="bar"><a className="leave" href={to} aria-label="나가기"><XIcon size={26} weight="bold" aria-hidden="true" /></a><Name className="title">{title}</Name>{children}</div>
}
/** 아이폰에서는 회화와 작문이 한 탭에 있어 여기서 오간다. */
export const Pair = ({ here }: { here: 'talk' | 'writing' }) => <nav className="pair" aria-label="회화와 작문">{(['talk', 'writing'] as const).map((t) => <a key={t} href={`#/${t}`} aria-current={here === t ? 'page' : undefined}>{TRACK[t].label}</a>)}</nav>
export const Loading = () => <p className="muted" role="status">불러오는 중</p>
export function Head({ title, children }: { title: string; children: ReactNode }) {
  return <header className="head"><div className="stack tight"><h1>{title}</h1><p>{children}</p></div><Bars /></header>
}
