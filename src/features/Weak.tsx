import '../styles/guide.css'
import { useState } from 'react'
import type { Attempt } from '../domain/progress'
import { LESSON_TITLE } from '../domain/guide'
import { ENOUGH, topicStats, type Topic } from '../domain/weak'
import { Bar, Meter } from '../ui/kit'
import { Segments } from '../ui/parts'

const AREAS = ['전체', '문법', '어휘', '청해', '독해'] as const
export function Weak({ attempts }: { attempts: readonly Attempt[] }) {
  const [area, setArea] = useState<Topic['area'] | '전체'>('전체')
  const stats = topicStats(attempts).filter((s) => area === '전체' || s.topic.area === area)
  const ranked = stats.filter((s) => s.count >= ENOUGH)
  const few = stats.filter((s) => s.count < ENOUGH)
  return (
    <div className="stack wide">
      <Bar to="#/teps" title="세부 약점" />
      <p>푼 문항을 항목별로 나눠 정답률이 낮은 것부터 보여 준다. 최근 20문항만 센다.</p>
      <Segments label="영역" value={area} options={AREAS.map((a) => [a, a] as const)} onChange={setArea} />
      {ranked.length > 0 ? (
        <section className="panel stack">
          <h2>자주 틀리는 항목</h2>
          <ul className="weak topics">{ranked.map(({ topic, count, rate }, i) => (
            <li key={topic.id}>
              <span><strong>{topic.label}</strong><a className="small" href={`#/teps/guide/${topic.lesson}`} aria-label={`${LESSON_TITLE[topic.lesson]} 풀이법`}>풀이법</a><span className="muted small"> 최근 {count}문항</span></span>
              <strong className="num">{Math.round(rate * 100)}%</strong>
              <a className={i === 0 ? 'btn main' : 'btn'} href={`#/teps/weak/${topic.id}`} aria-label={`${topic.label} 연습`}>연습</a>
              <Meter value={rate} />
            </li>
          ))}</ul>
        </section>
      ) : <p className="note">아직 순위를 매길 만큼 풀지 않았다. 한 항목을 {ENOUGH}문항 넘게 풀면 나온다.</p>}
      {few.length > 0 && <section className="stack"><h2>아직 적게 푼 항목</h2><ul className="lessons">{few.map(({ topic, count }) => <li key={topic.id}><a href={`#/teps/weak/${topic.id}`}><strong>{topic.label}</strong><span className="small muted">{count ? `${count}문항 풀었다` : '안 풀었다'}</span></a></li>)}</ul></section>}
    </div>
  )
}
