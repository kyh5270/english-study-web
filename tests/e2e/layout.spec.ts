import { expect, test } from './base'
import type { Page } from '@playwright/test'

/** 브라우저 막대를 뺀 실제 보이는 크기. 아이폰 사파리는 실제 기기 캡처에서 쟀고, 나머지는 어림한 값이다. */
const SIZES = [
  ['아이폰 사파리', 402, 660], ['아이폰 크롬과 브레이브', 402, 700], ['아이폰 설치형', 402, 874], ['아이폰 가로', 874, 340], ['작은 아이폰', 375, 550], ['글자를 키운 작은 아이폰', 320, 568],
  ['아이패드 세로', 834, 1100], ['아이패드 가로', 1210, 740], ['아이패드 화면 나누기', 420, 1000], ['PC', 1440, 900], ['작은 PC 창', 1100, 600],
] as const
const PAGES = ['', 'speaking', 'teps', 'talk', 'writing', 'review', 'records', 'settings', 'calendar', 'listen', 'words/talk', 'words/teps/study', 'teps/drill/R4', 'talk/daily-01', 'writing/report-01', 'teps/guide', 'speaking/guide', 'teps/weak', 'teps/guide/teps-r3', 'teps/guide/teps-r3/try', 'teps/guide/teps-r3/trap', 'teps/guide/grammar-tense/words', 'teps/guide/teps-r1/words', 'teps/guide/vocab-idiom/words', 'speaking/guide/speak-picture/words', 'speaking/guide/speak-read/words', 'speaking/guide/speak-opinion/try', 'teps/guide/teps-g3/check']

/** 글자나 단추의 가운데에 다른 것이 올라와 있으면 가려진 것이다. 스스로 흐르는 안쪽 영역은 뺀다. */
const covered = (page: Page) => page.evaluate(() => {
  const out: string[] = []
  for (const el of document.querySelectorAll<HTMLElement>('main h1, main h2, main p, main button, main a, main input')) {
    const box = el.getBoundingClientRect()
    if (box.width < 4 || box.height < 4 || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.closest('.sr, svg')) continue
    if (box.right > innerWidth + 1 || box.left < -1) { let host = el.parentElement; while (host && !/auto|scroll|hidden|clip/.test(getComputedStyle(host).overflowX)) host = host.parentElement; if (!host || host === document.body || host === document.documentElement) out.push(`옆으로 넘침: ${el.innerText.slice(0, 30)}`); continue }
    const x = box.left + box.width / 2, y = box.top + box.height / 2
    if (y < 0 || y >= innerHeight) continue
    const inner = el.closest('.listening, .tray .options')?.getBoundingClientRect()
    if (inner && (y < inner.top || y > inner.bottom)) continue
    const top = document.elementFromPoint(x, y)
    if (top && !el.contains(top) && !top.contains(el)) out.push(`가려짐: ${(el.innerText || el.ariaLabel || el.tagName).slice(0, 30)} ← ${top.outerHTML.slice(0, 60)}`)
  }
  return out
})

/** 내용이 늦게 채워지면 끝이 달라지므로 잴 때마다 다시 끝까지 내린다. */
const atEnd = async (page: Page) => { await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); return covered(page) }

for (const [name, width, height] of SIZES) {
  test(`${name}에서 끝까지 내리면 가려지거나 넘치는 것이 없다`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const path of PAGES) {
      await page.goto(`#/${path}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect.poll(() => atEnd(page), { message: path || 'today' }).toEqual([])
    }
  })
  test(`${name}에서 답을 확인한 뒤와 끝낸 뒤에도 가려지거나 넘치는 것이 없다`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const part of ['R4', 'G1']) {
      await page.goto(`#/teps/drill/${part}/short`)
      await expect(page.locator('.marks').first()).toBeVisible()
      const total = await page.locator('.marks i').count()
      expect(total).toBeGreaterThanOrEqual(3)
      for (let i = 0; i < total; i++) {
        const lift = page.getByRole('button', { name: '보기 열기' })
        if (await lift.isVisible()) await lift.click()
        await expect(page.getByRole('button', { name: '정답 확인' })).toBeVisible()
        for (const o of await page.locator('.option').all()) expect(await o.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0)
        await page.getByRole('group', { name: '보기' }).getByRole('button').nth(i).click()
        await page.getByRole('button', { name: '정답 확인' }).click()
        const next = page.getByRole('button', { name: '다음', exact: true })
        await expect(next).toBeInViewport({ ratio: 1 })
        await expect.poll(() => atEnd(page), { message: `${part} ${i}` }).toEqual([])
        await next.click()
      }
      await expect(page.getByRole('link', { name: /^이어서 / })).toBeVisible()
      await expect.poll(() => atEnd(page), { message: `${part} 완료` }).toEqual([])
    }
  })
  test(`${name}에서 랜덤 듣기가 한 화면에 들어온다`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('#/listen')
    const next = page.getByRole('button', { name: '다음', exact: true })
    for (let i = 0; i < 25; i++) {
      await next.click()
      expect(await covered(page), await page.locator('.listening').innerText()).toEqual([])
      await expect(page.getByRole('button', { name: /듣기 시작|멈추기/ })).toBeInViewport({ ratio: 1 })
    }
    await page.getByRole('button', { name: '차량 모드' }).click()
    for (let i = 0; i < 25; i++) {
      await next.click()
      await expect(page.getByRole('button', { name: '이것만 반복' })).toBeInViewport({ ratio: 1 })
      await expect(page.getByRole('button', { name: '차량 모드 끝내기' })).toBeInViewport({ ratio: 1 })
      await expect(page.getByRole('button', { name: /듣기 시작|멈추기/ })).toBeInViewport({ ratio: 1 })
    }
  })
}
