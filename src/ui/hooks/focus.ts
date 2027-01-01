/** 내용이 바뀐 자리로 초점을 옮긴다. 화면 낭독기와 키보드 사용자가 읽던 곳을 잃지 않는다. 요소에는 tabIndex={-1}을 준다. */
export const focusHere = (el: HTMLElement | null) => {
  if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true })
}
/** 누른 단추가 사라져 초점을 잃었을 때만 결과로 옮긴다. 그사이 다른 일을 하고 있으면 건드리지 않는다. */
export const focusLost = (el: HTMLElement | null) => {
  if (document.activeElement === document.body) el?.focus({ preventScroll: true })
}
/** 글을 쓸 칸은 자판에 가리지 않게 브라우저가 보이는 곳으로 옮기게 둔다. */
export const focusField = (el: HTMLElement | null) => el?.focus()
/** 누른 자리에서 떨어진 곳에 새 칸이 열릴 때 그리로 데려간다. */
export const goHere = (el: HTMLElement | null) => {
  el?.focus({ preventScroll: true })
  el?.scrollIntoView({ block: 'center' })
}
/** 녹음을 끝내는 단추처럼 누른 단추와 자리를 바꾼 것은 초점을 이어받고 가려지지 않게 한다. */
export const takeOver = (el: HTMLElement | null) => {
  el?.focus({ preventScroll: true })
  el?.scrollIntoView({ block: 'nearest' })
}
export const showHere = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' })
