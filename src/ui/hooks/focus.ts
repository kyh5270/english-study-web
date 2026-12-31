/** 내용이 바뀐 자리로 초점을 옮긴다. 화면 낭독기와 키보드 사용자가 읽던 곳을 잃지 않는다. 요소에는 tabIndex={-1}을 준다. */
export const focusHere = (el: HTMLElement | null) => {
  if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true })
}
