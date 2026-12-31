import { EyeSlashIcon, HeadphonesIcon } from '@phosphor-icons/react'
import type { Track } from '../domain/progress'
import { WORD_AREAS } from './kit'

/** 오늘 화면과 단어 화면이 똑같이 쓴다. 윗줄은 단어장 넷, 아랫줄은 랜덤 듣기와 가리고 맞히기다. */
export function WordNav({ here, cover, due }: { here?: Track; cover: string; due: Partial<Record<Track, number>> }) {
  return (
    <nav className="word-nav" aria-label="단어">
      <div className="switch">{WORD_AREAS.map((a) => <a key={a.track} data-track={a.track} className={due[a.track] ? 'due' : undefined} href={`#/words/${a.track}`} aria-current={a.track === here ? 'page' : undefined}><span>{a.short}</span> <span>단어</span>{due[a.track] ? <span className="sr">복습 {due[a.track]}개 밀림</span> : null}</a>)}</div>
      <div className="doors"><a className="to-listen" href="#/listen"><HeadphonesIcon size={26} weight="fill" aria-hidden="true" />랜덤 듣기</a><a className="to-cover" href={cover}><EyeSlashIcon size={26} weight="fill" aria-hidden="true" />가리고 맞히기</a></div>
    </nav>
  )
}
