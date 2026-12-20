import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

async function scan(page: Page, label: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  const summary = violations.map(v => `${label}: ${v.id} (${v.impact}) ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`)
  expect(summary, summary.join('\n')).toEqual([])
}

for (const width of [390, 1280]) {
  test(`no axe violations on any page or dialog at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Spending pace' })).toBeVisible()
    for (const hash of ['#/', '#/history', '#/plan', '#/coach']) {
      await page.goto('/' + hash)
      await page.waitForTimeout(300)
      await scan(page, hash)
    }
    await page.goto('/')
    await page.getByRole('button', { name: 'New entry' }).filter({ visible: true }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.waitForTimeout(400)
    await scan(page, 'entry dialog')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'About Sanchay and credits' }).click()
    await page.waitForTimeout(400)
    await scan(page, 'about dialog')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Switch to my data' }).click()
    await page.waitForTimeout(300)
    await scan(page, 'empty personal ledger')
  })
}

test('works offline after the first visit and is installable', async ({ page, context }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Spending pace' })).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Spending pace' })).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Spending pace' })).toBeVisible()
  await context.setOffline(false)
  const manifest = await page.evaluate(async () => (await fetch('/manifest.webmanifest')).json())
  expect(manifest.display).toBe('standalone')
  expect(manifest.icons.some((icon: { purpose?: string }) => icon.purpose === 'maskable')).toBe(true)
})

test('dark mode follows the device, can be switched, is remembered and passes axe', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.setViewportSize({ width: 390, height: 900 })
  await page.goto('/')
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  expect(await bg()).toBe('rgb(16, 15, 14)')
  for (const hash of ['#/', '#/history', '#/plan', '#/coach']) {
    await page.goto('/' + hash)
    await page.waitForTimeout(300)
    await scan(page, 'dark ' + hash)
  }
  await page.goto('/')
  await page.getByRole('button', { name: 'New entry' }).filter({ visible: true }).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.waitForTimeout(400)
  await scan(page, 'dark entry dialog')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Use light mode' }).click()
  expect(await bg()).toBe('rgb(246, 244, 241)')
  await page.reload()
  expect(await bg()).toBe('rgb(246, 244, 241)')
  await expect(page.getByRole('button', { name: 'Use dark mode' })).toBeVisible()
})
