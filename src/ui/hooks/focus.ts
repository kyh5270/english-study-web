/** 내용이 바뀐 자리로 초점을 옮긴다. 화면 낭독기와 키보드 사용자가 읽던 곳을 잃지 않는다. 요소에는 tabIndex={-1}을 준다. */
export const focusHere = (el: HTMLElement | null) => {
  if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true })
}
/** 글을 쓸 칸은 자판에 가리지 않게 브라우저가 보이는 곳으로 옮기게 둔다. */
export const focusField = (el: HTMLElement | null) => el?.focus()
export const showHere = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' })
