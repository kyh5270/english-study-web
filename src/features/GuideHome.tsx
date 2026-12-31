import '../styles/guide.css'
import type { ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import { LESSON_TITLE, LESSONS, type GuideProgress } from '../domain/guide'
import { Bar, Meter } from '../ui/kit'

type From = '공식' | '학원 자료' | '이 앱의 제안'
const Source = ({ of }: { of: From }) => <span className={of === '공식' ? 'source sure' : 'source'}>{of}</span>
const Section = ({ title, of, children }: { title: string; of?: From; children: ReactNode }) => <section className="stack"><h2>{title} {of && <Source of={of} />}</h2>{children}</section>
const Rows = ({ rows }: { rows: readonly (readonly [string, string, string])[] }) => <ul className="facts">{rows.map(([name, note, value]) => <li key={name}><strong>{name}</strong><strong className="num">{value}</strong><span className="muted small">{note}</span></li>)}</ul>

function Lessons({ track }: { track: 'teps' | 'speaking' }) {
  const done = useLiveQuery(async () => (await db.settings.get('guide'))?.value as GuideProgress | undefined, []) ?? {}
  return LESSONS[track].map((g) => (
    <Section key={g.label} title={g.label}>
      <ul className="lessons">{g.ids.map((id) => { const d = done[id]; return <li key={id}><a href={`#/${track}/guide/${id}`}><strong>{LESSON_TITLE[id]}</strong><span className="small muted">{d?.best ? `확인 문제 ${Math.round(d.best * 100)}%` : d?.cards ? `카드 ${d.cards}장까지 봤다` : '아직 안 봤다'}</span>{d && d.best > 0 && <Meter value={d.best} />}</a></li> })}</ul>
    </Section>
  ))
}

const TEPS_TIME = [['어휘 30문항', '문항당 16초. 안 보이면 고르고 표시한 뒤 넘어간다', 8], ['문법 빈칸 25문항', '문항당 24초', 10], ['독해 35문항', '빈칸 11분, 흐름 2분, 짧은 지문 14분, 긴 지문 12분', 39], ['문법 오류 찾기 5문항', '문항당 48초. 시간이 많이 들어 뒤로 미룬다', 4], ['표시한 문항과 답안 확인', '비워 둔 답이 없는지 본다', 4]] as const
const TEPS_WEIGHT = [['청해', 40, 240], ['어휘', 30, 60], ['문법', 30, 60], ['독해', 35, 240]] as const
const TEPS_SKILLS = [
  ['두 바퀴 돌기', '전 영역', '첫 바퀴에는 바로 보이는 것만 푼다. 막히면 하나를 골라 두고 표시한다. 남은 시간에 표시한 것만 다시 본다.'],
  ['때, 사람, 사실로 거르기', '청해 응답', '보기가 들릴 때마다 때가 맞나, 그 사람이 할 말인가, 방금 들은 사실과 맞나만 묻는다.'],
  ['두 번 듣기 나누기', '청해 담화', '첫 번째는 무슨 이야기인지와 방향이 바뀌는 곳만 듣는다. 질문을 들은 뒤 두 번째는 답이 있는 곳만 노린다.'],
  ['미리 답 만들기', '빈칸, 어휘', '보기를 가리고 답을 우리말로 먼저 만든다. 그 말과 가장 가까운 보기를 고른다.'],
  ['동사부터 보기', '문법', '주어와 수가 맞나, 언제 일인가, 하는 쪽인가 당하는 쪽인가를 차례로 본다.'],
  ['오답에 딱지 붙이기', '독해', '나머지 보기가 왜 틀렸는지 한마디로 말한다. 딱지가 안 붙는 보기가 둘이면 그 둘만 다시 본다.'],
  ['찍은 정답 가려내기', '복습', '맞혔어도 찍었다면 "찍었다"를 누른다. 복습에 다시 나온다.'],
] as const
const SPEAK_SKILLS = [
  ['질문을 첫 문장으로 바꾸기', '5~11번', '준비 시간이 3초뿐일 때 질문의 말을 그대로 가져와 바로 입을 뗀다.'],
  ['그래서 한 번 더', '5~7, 11번', '이유를 말한 뒤 "그래서 어떻게 되는데?"에 한 문장 더 답한다.'],
  ['장면 하나 꺼내기', '11번', '이유를 늘어놓지 말고 겪은 일 하나를 언제, 무슨 일, 그래서 세 칸으로 말한다.'],
  ['고치지 말고 계속 가기', '전 문항', '틀린 것을 알아도 한 번만 바로잡고 넘어간다. 처음부터 다시 말하면 뜻이 끊긴다.'],
  ['쉬운 말로 돌아가기', '전 문항', '단어가 안 떠오르면 멈추지 말고 하는 일이나 모양으로 말한다.'],
  ['같은 답 세 번', '연습할 때', '첫 번째는 내용, 두 번째는 막힌 곳, 세 번째는 끊기지 않게 말한다.'],
] as const
const Skills = ({ list }: { list: readonly (readonly [string, string, string])[] }) => <Section title="풀이 기술" of="이 앱의 제안"><p className="muted">한 번에 다 쓰지 말고 일주일에 하나씩 몸에 익힌다.</p><ol className="skills">{list.map(([name, where, how], i) => <li key={name} className="panel stack tight"><p className="row between"><strong>{i + 1}. {name}</strong><span className="small where">{where}</span></p><p>{how}</p></li>)}</ol></Section>

const Weight = ({ of, label }: { of: 1 | 2; label: string }) => <div className="stack tight"><p className="small muted">{label}</p><div className="weight">{TEPS_WEIGHT.map((w) => <span key={w[0]} className={w[2] > 100 ? 'big' : undefined} style={{ flexGrow: w[of] }}>{w[0]}<b className="num">{w[of]}</b></span>)}</div></div>

function TepsHome() {
  return (
    <>
      <section className="hero">
        <div className="stack tight"><h2>65분은 이렇게 나눠 쓴다</h2><p>2026년부터 어휘, 문법, 독해 시간이 하나로 합쳐졌다. 푸는 순서도 직접 정할 수 있다. 아낀 시간은 전부 독해로 보낸다.</p></div>
        <div className="time-plan" aria-hidden="true">{TEPS_TIME.map(([name, , n]) => <span key={name} style={{ flexGrow: n }}><b className="num">{n}</b></span>)}</div>
        <ul className="time-names">{TEPS_TIME.map(([name, note, n]) => <li key={name}><i aria-hidden="true" /><span><strong>{name}</strong><span className="small">{note}</span></span><strong className="num">{n}분</strong></li>)}</ul>
        <p className="small">시간 나누기는 이 앱의 제안이다. 모의시험을 풀어 보고 자기에게 맞게 바꾼다.</p>
      </section>
      <div className="cols">
        <Section title="왜 독해에 몰아주나" of="학원 자료"><div className="panel stack"><Weight of={1} label="문항 수" /><Weight of={2} label="점수" /><p>독해 한 문항에는 평균 약 6.9점, 어휘와 문법에는 2점이 걸려 있다. 문법 한 문제를 1분 더 붙잡으면 독해 한 문제를 풀 시간이 사라진다.</p></div></Section>
        <Section title="327점까지 공부 순서" of="이 앱의 제안"><Rows rows={[['1. 청해와 독해', '600점 중 480점이 여기에 있다', '먼저'], ['2. 어휘', '뜻만 외우지 않고 함께 쓰는 말까지 외운다', '매일'], ['3. 문법', '세부 약점에서 자주 틀리는 항목부터 푼다', '약한 것만']]} /></Section>
      </div>
    </>
  )
}
function SpeakHome() {
  return (
    <>
      <section className="hero"><div className="stack tight"><h2>140과 160은 설명에서 갈린다</h2><p>140점대는 이유가 흐릿하게 들릴 때가 있고, 160점대는 말이 끊기지 않고 이어진다. 발음이 완벽할 필요는 없다.</p></div></section>
      <Section title="점수대별 설명" of="공식"><div className="cols"><div className="panel stack tight"><strong>140~150점</strong><p>질문에 맞는 답은 한다. 하지만 의견의 이유나 설명이 듣는 사람에게 분명하지 않을 때가 있다. 문법 실수나 좁은 어휘, 어색한 강세 때문이다.</p></div><div className="panel stack tight"><strong>160~170점</strong><p>말이 이어지고 의견을 효과적으로 전한다. 발음, 머뭇거림, 어려운 문법에서 작은 실수가 있어도 뜻을 전하는 데 방해가 되지 않는다.</p></div></div></Section>
      <div className="cols">
        <Section title="11문항, 약 20분" of="공식"><Rows rows={[['문장 읽기 1~2', '발음, 억양과 강세를 본다', '준비 45, 답 45초'], ['사진 묘사 3~4', '여기에 문법, 어휘, 일관성이 더해진다', '준비 45, 답 30초'], ['질문 응답 5~7', '내용이 질문에 맞고 완성됐는지도 본다', '준비 3, 답 15·15·30초'], ['정보 활용 8~10', '표를 읽는 시간이 45초 있다. 10번 질문만 두 번 들려준다', '준비 3, 답 15·15·30초'], ['의견 제시 11', '혼자 5점이다. 나머지는 3점씩이다', '준비 45, 답 60초']]} /></Section>
        <Section title="무엇부터 연습하나" of="이 앱의 제안"><Rows rows={[['1. 의견 제시', '140과 160의 차이가 여기서 드러난다', '가장 먼저'], ['2. 질문 응답, 정보 활용', '여섯 문항이다. 3초 안에 입을 떼는 연습을 한다', '매일 한 세트'], ['3. 사진 묘사', '말하는 순서를 몸에 익힌다', '이틀에 하나'], ['4. 문장 읽기', '내용을 만들 필요가 없어 고칠 것이 분명하다', '녹음해서 듣기']]} /></Section>
      </div>
    </>
  )
}

export function GuideHome({ track }: { track: 'teps' | 'speaking' }) {
  return (
    <div className="stack wide guide-home">
      <Bar to={`#/${track}`} title={track === 'teps' ? '텝스 공부법' : '토스 공부법'} />
      {track === 'teps' ? <TepsHome /> : <SpeakHome />}
      <Lessons track={track} />
      <Skills list={track === 'teps' ? TEPS_SKILLS : SPEAK_SKILLS} />
    </div>
  )
}
