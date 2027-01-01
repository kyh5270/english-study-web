/** 사용자의 현지 날짜를 YYYY-MM-DD로 나타낸다. */
export function dayKey(at: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${at.getFullYear()}-${p(at.getMonth() + 1)}-${p(at.getDate())}`
}
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}
export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
}
export function yearDays(year: number): string[] {
  const first = `${year}-01-01`
  return Array.from({ length: daysBetween(first, `${year + 1}-01-01`) }, (_, i) => addDays(first, i))
}
/** 월요일부터 시작하는 이번 주 7일 */
export function weekOf(day: string): string[] {
  const back = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7
  return Array.from({ length: 7 }, (_, i) => addDays(day, i - back))
}
/** 올해가 아니면 연도를 붙인다. */
export const dateText = (at: number, now = new Date()): string => new Date(at).toLocaleDateString('ko-KR', { ...(new Date(at).getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }), month: 'long', day: 'numeric' })
