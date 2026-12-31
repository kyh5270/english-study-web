import AxeBuilder from '@axe-core/playwright'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { openLock } from './base'

const TOKEN = 'github_pat_test123'
const starOf = (page: Page) => page.locator('button.icon[aria-label="별표"]:visible').first()
test('아이폰에서 한 기록이 PC에 이어지고, 지운 표시는 되살아나지 않는다', async ({ browser }) => {
  const file = { text: null as string | null, sha: 0 }
  const errors: string[] = []
  const device = async (width: number, height: number) => {
    const context: BrowserContext = await browser.newContext({ baseURL: 'http://localhost:4173/english-study-web/', locale: 'ko-KR', viewport: { width, height }, serviceWorkers: 'block' })
    await context.route('https://api.github.com/**', async (route) => {
      const request = route.request()
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, content-type', 'access-control-allow-methods': '*, PUT' }
      const send = (body: unknown, status = 200) => route.fulfill({ status, headers, contentType: 'application/json', body: typeof body === 'string' ? body : JSON.stringify(body) })
      const path = new URL(request.url()).pathname
      if (request.method() === 'OPTIONS') return send('')
      if (request.headers()['authorization'] !== `Bearer ${TOKEN}`) return send({}, 401)
      if (path === '/user') return send({ login: 'me' })
      if (path === '/repos/me/english-study-records') return send({ private: true })
      if (path.includes('/git/blobs/')) return send(file.text!)
      if (request.method() !== 'PUT') return file.text === null ? send({}, 404) : send({ sha: String(file.sha) })
      const body = request.postDataJSON() as { content: string; sha?: string }
      if (body.sha !== (file.text === null ? undefined : String(file.sha))) return send({}, 409)
      file.text = Buffer.from(body.content, 'base64').toString()
      file.sha += 1
      return send({})
    })
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push(e.message))
    await openLock(page)
    return page
  }
  const phone = await device(402, 660)
  const pc = await device(1440, 900)
  const link = async (page: Page, key: string) => {
    await page.goto('#/settings')
    const box = page.getByRole('region', { name: '기기 간 이어 하기' })
    await box.getByLabel('연결 키', { exact: true }).fill(key)
    await box.getByRole('button', { name: '이 기기 연결' }).click()
    return box
  }
  await phone.goto('#/words/talk')
  await phone.locator('.entries button').first().click()
  const star = starOf(phone)
  await star.click()
  await expect(star).toHaveAttribute('aria-pressed', 'true')
  await expect(await link(phone, 'github_pat_wrong')).toContainText('연결 키가 맞지 않거나')
  await expect(await link(phone, TOKEN)).toContainText('맞췄다')
  const box = await link(pc, TOKEN)
  await expect(box).toContainText('me 계정의 비공개 저장소에 연결했다')
  for (const page of [phone, pc]) {
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()).violations.map((v) => v.id)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  }
  await pc.goto('#/words/talk')
  await pc.locator('.entries button').first().click()
  const same = starOf(pc)
  await expect(same).toHaveAttribute('aria-pressed', 'true')
  await same.click()
  await expect(same).toHaveAttribute('aria-pressed', 'false')
  await pc.goto('#/settings')
  await box.getByRole('button', { name: '지금 맞추기' }).click()
  await expect.poll(() => file.text).toContain('"gone":[{"id":"star|')
  await phone.reload({ waitUntil: 'domcontentloaded' })
  await phone.goto('#/words/talk')
  await phone.locator('.entries button').first().click()
  await expect(starOf(phone)).toHaveAttribute('aria-pressed', 'false')
  expect(errors).toEqual([])
  await phone.context().close()
  await pc.context().close()
})
