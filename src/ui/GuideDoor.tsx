/** 과목 첫 화면에서 공부법과 세부 약점으로 들어가는 자리 */
export const GuideDoor = ({ track }: { track: 'teps' | 'speaking' }) => (
  <section className="study-doors" aria-label="공부법">
    <a className="door-card" href={`#/${track}/guide`}><strong>{track === 'teps' ? '텝스 공부법' : '토스 공부법'}</strong><span>시간 나누기, 유형별 풀이, 외울 말</span></a>
    {track === 'teps' && <a className="door-card soft" href="#/teps/weak"><strong>세부 약점</strong><span>자주 틀리는 항목만 골라 풀기</span></a>}
  </section>
)
