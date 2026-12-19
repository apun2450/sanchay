import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

async function fitsWidth(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
}

const balance = (page: Page) => page.locator('.balance-figure').getAttribute('aria-label')

async function openPage(page: Page, name: string) {
  const mobile = page.viewportSize()!.width <= 760
  const nav = page.getByRole('navigation', { name: 'Main' }).filter({ visible: true })
  await nav.getByRole('button', { name, exact: true }).click()
  if (mobile) await expect(nav).toHaveClass(/tabbar/)
}

async function newEntry(page: Page, entry: { kind?: 'Income' | 'Expense'; amount: string; category: string; note?: string; date?: string }) {
  await page.getByRole('button', { name: 'New entry' }).filter({ visible: true }).first().click()
  const dialog = page.getByRole('dialog', { name: 'New entry' })
  await expect(dialog).toBeVisible()
  if (entry.kind) await dialog.getByRole('radio', { name: entry.kind, exact: true }).click()
  await dialog.getByLabel('Amount').fill(entry.amount)
  await dialog.getByRole('radio', { name: entry.category, exact: true }).check()
  if (entry.date) await dialog.locator('input[type="date"]').fill(entry.date)
  if (entry.note) await dialog.getByLabel(/^Note/).fill(entry.note)
  await dialog.getByRole('button', { name: /^Add (income|expense)$/ }).click()
  await expect(dialog).toHaveCount(0)
}

for (const width of [320, 390, 768, 1440]) {
  test(`every page and the entry sheet fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await expect(page.getByRole('note')).toContainText('Demo mode')
    await expect(page.getByRole('heading', { name: 'Spending pace' })).toBeVisible()
    await fitsWidth(page)
    for (const name of ['History', 'Plan', 'Coach', 'Home']) {
      await openPage(page, name)
      await fitsWidth(page)
    }
    await page.getByRole('button', { name: 'New entry' }).filter({ visible: true }).first().click()
    const dialog = page.getByRole('dialog', { name: 'New entry' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByLabel('Amount')).toBeFocused()
    const box = await dialog.boundingBox()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1)
    const submit = await dialog.getByRole('button', { name: 'Add expense' }).boundingBox()
    expect(submit!.height).toBeGreaterThanOrEqual(36) // a stacked footer once squashed it to 20px
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
  })
}

test('entries are validated before they are saved', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Spending pace' })).toBeVisible()
  await page.keyboard.press('n')
  const dialog = page.getByRole('dialog', { name: 'New entry' })
  await dialog.getByRole('button', { name: 'Add expense' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Choose a category')
  // The sheet scrolls on short screens; the message must not be hidden below the fold.
  await expect(dialog.getByRole('alert')).toBeInViewport()
  await dialog.getByRole('radio', { name: 'Transport' }).check()
  await dialog.getByRole('button', { name: 'Add expense' }).click()
  await expect(dialog.getByRole('alert')).toContainText('amount')
  for (const bad of ['0', '-5', '1.234', 'abc', '1000000']) {
    await dialog.getByLabel('Amount').fill(bad)
    await dialog.getByRole('button', { name: 'Add expense' }).click()
    await expect(dialog.getByRole('alert')).toContainText('amount')
  }
  await dialog.getByLabel('Amount').fill('25')
  await dialog.locator('input[type="date"]').fill('2099-01-01')
  await dialog.getByRole('button', { name: 'Add expense' }).click()
  await expect(dialog.getByRole('alert')).toContainText('future')
  // Switching type clears a category that belongs to the other type.
  await dialog.getByRole('radio', { name: 'Income', exact: true }).click()
  await expect(dialog.getByRole('radio', { name: 'Transport' })).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: 'Add income' })).toBeVisible()
})

test('personal ledger: add, persist, search, filter, edit, delete with undo', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Switch to my data' }).click()
  await expect(page.getByRole('heading', { name: 'Start your ledger' })).toBeVisible()

  await newEntry(page, { kind: 'Income', amount: '1,250.50', category: 'Pocket money', note: 'Pocket money' })
  expect(await balance(page)).toBe('₹1,250.50')
  await newEntry(page, { amount: '30', category: 'Food & drinks', note: 'Canteen meal' })
  expect(await balance(page)).toBe('₹1,220.50')
  await expect(page.getByText(/You kept/)).toBeVisible()

  await page.reload()
  expect(await balance(page)).toBe('₹1,220.50')

  await openPage(page, 'History')
  await expect(page.getByRole('heading', { name: 'History', level: 1 })).toBeVisible()
  await expect(page.getByText('2 entries')).toBeVisible()
  await page.getByRole('searchbox', { name: /Search notes/ }).fill('CANTEEN')
  await expect(page.getByText('1 entry', { exact: true })).toBeVisible()
  await page.getByRole('searchbox', { name: /Search notes/ }).fill('')
  await page.getByRole('radio', { name: 'Received' }).click()
  await expect(page.getByText('1 entry', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Edit Pocket money/ })).toBeVisible()
  await page.getByRole('radio', { name: 'All', exact: true }).click()
  await page.getByLabel('Category').selectOption('Food & drinks')
  await page.getByLabel('From', { exact: true }).fill('2000-01-01')
  await page.getByLabel('To', { exact: true }).fill('2000-01-02')
  await expect(page.getByText('No entries match these filters.')).toBeVisible()
  await page.getByLabel('To', { exact: true }).fill('1999-01-01')
  await expect(page.getByRole('alert')).toContainText('start on or before the end')
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(page.getByText('2 entries')).toBeVisible()

  await page.getByRole('button', { name: /^Edit Canteen meal/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit entry' })
  await expect(dialog.getByLabel('Amount')).toHaveValue('30')
  await dialog.getByLabel('Amount').fill('45.25')
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('−₹45.25', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: /^Edit Canteen meal/ }).click()
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('1 entry', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('2 entries')).toBeVisible()
  await page.reload()
  await openPage(page, 'History')
  await expect(page.getByText('2 entries')).toBeVisible()
  await page.getByRole('button', { name: /^Edit Canteen meal/ }).click()
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('1 entry', { exact: true })).toBeVisible()
  await openPage(page, 'Home')
  expect(await balance(page)).toBe('₹1,250.50')

  // The demo and personal ledgers never mix.
  await page.getByRole('button', { name: 'View demo' }).click()
  await expect(page.getByRole('note')).toContainText('Demo mode')
  await expect(page.getByText('Pocket money', { exact: true }).first()).toBeVisible()
  await openPage(page, 'History')
  await page.getByRole('searchbox', { name: /Search notes/ }).fill('Canteen meal')
  await expect(page.getByText('No entries match these filters.')).toBeVisible()
})

test('savings goal, milestones and budgets update and persist', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Switch to my data' }).click()
  await newEntry(page, { kind: 'Income', amount: '3000', category: 'Pocket money' })
  await page.getByRole('button', { name: 'Set a savings goal' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Goal name').fill('Science kit')
  await dialog.getByLabel('Target amount').fill('6000')
  await dialog.getByLabel('Target date').fill('2001-01-01')
  await dialog.getByRole('button', { name: 'Save goal' }).click()
  await expect(dialog.getByRole('alert')).toContainText('from today')
  const target = await page.evaluate(() => {
    const d = new Date(); d.setDate(d.getDate() + 30)
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
  })
  await dialog.getByLabel('Target date').fill(target)
  await dialog.getByRole('button', { name: 'Save goal' }).click()
  await expect(page.getByRole('heading', { name: 'Science kit', exact: true })).toBeVisible()
  await expect(page.getByRole('progressbar', { name: 'Savings goal progress' })).toHaveAttribute('aria-valuenow', '50')
  // ₹3,000 still to save over 30 days is exactly ₹100 a day.
  await expect(page.locator('.daily-figure')).toHaveText('₹100')

  await openPage(page, 'Plan')
  const stops = page.getByRole('list', { name: 'Savings milestones' })
  await expect(stops.getByText('Reached')).toHaveCount(2)
  await expect(stops.getByText('₹1,500 to go')).toBeVisible()

  await page.getByRole('button', { name: 'Set monthly budgets' }).click()
  await dialog.getByLabel('Total monthly spending limit').fill('100')
  await dialog.getByLabel('Food & drinks limit').fill('500')
  await dialog.getByRole('button', { name: 'Save budgets' }).click()
  await expect(dialog.getByRole('alert')).toContainText('more than the monthly budget')
  await dialog.getByLabel('Food & drinks limit').fill('50')
  await dialog.getByRole('button', { name: 'Save budgets' }).click()
  await newEntry(page, { amount: '120', category: 'Food & drinks' })
  await expect(page.getByText('₹20 over budget')).toBeVisible()

  await page.reload()
  await openPage(page, 'Plan')
  await expect(page.getByText('₹20 over budget')).toBeVisible()
  await openPage(page, 'Coach')
  await expect(page.getByRole('heading', { name: 'Monthly budget exceeded' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Food & drinks is over its limit' })).toBeVisible()
})

test('the fictional demo can be reset without touching personal data', async ({ page }) => {
  await page.goto('/')
  const before = await balance(page)
  await newEntry(page, { amount: '500', category: 'Shopping', note: 'Demo edit' })
  expect(await balance(page)).not.toBe(before)
  await page.getByRole('button', { name: 'Reset demo' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Reset demo' }).click()
  expect(await balance(page)).toBe(before)
  await expect(page.getByText('Demo edit')).toHaveCount(0)
  await page.reload()
  expect(await balance(page)).toBe(before)
})

test('corrupted storage falls back safely and reports it', async ({ page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('sanchay.ledger.v2', '{broken'); sessionStorage.setItem('seeded', '1') } })
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('could not be read')
  await expect(page.getByRole('note')).toContainText('Demo mode')
})

test('long histories load in pages and filters still cover every entry', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return
    const empty = { records: [], goal: null, budget: null, categoryBudgets: {} }
    const records = Array.from({ length: 450 }, (_, i) => ({
      id: 'r' + i, kind: 'expense', category: i % 2 ? 'Transport' : 'Food & drinks', paise: 1000, note: 'Entry ' + i, createdAt: i,
      date: new Date(Date.UTC(2024, 0, 1) + Math.floor(i / 3) * 86_400_000).toISOString().slice(0, 10),
    }))
    localStorage.setItem('sanchay.ledger.v2', JSON.stringify({ mode: 'personal', demo: empty, personal: { ...empty, records } }))
    sessionStorage.setItem('seeded', '1')
  })
  await page.goto('/#/history')
  await expect(page.getByText('450 entries')).toBeVisible()
  await expect(page.getByText('Showing 200 of 450')).toBeVisible()
  await page.getByRole('button', { name: 'Show 200 more' }).click()
  await expect(page.getByText('Showing 400 of 450')).toBeVisible()
  await page.getByRole('button', { name: 'Show 50 more' }).click()
  await expect(page.getByText(/^Showing/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Edit Entry 0 / })).toBeVisible()
  // A new filter starts again from the first page.
  await page.getByLabel('Category').selectOption('Transport')
  await expect(page.getByText('225 entries')).toBeVisible()
  await expect(page.getByText('Showing 200 of 225')).toBeVisible()
})

test('a backup can be downloaded and restored after the browser data is lost', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Switch to my data' }).click()
  const toastBox = await page.getByText('Now showing your own ledger').boundingBox()
  expect(toastBox!.width).toBeGreaterThan(200) // toasts keep a readable width on phones
  await newEntry(page, { kind: 'Income', amount: '700', category: 'Gifts', note: 'Diwali gift' })
  await page.getByRole('button', { name: 'About Sanchay and credits' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download backup' }).click()
  const file = await (await download).path()

  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.getByRole('button', { name: 'About Sanchay and credits' }).click()
  await page.getByLabel('Restore from backup').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"nope":1}') })
  await expect(page.getByText('That file is not a Sanchay backup')).toBeVisible()
  await page.getByLabel('Restore from backup').setInputFiles(file)
  await expect(page.getByRole('dialog', { name: 'Restore this backup?' })).toContainText('1 entry')
  await page.getByRole('button', { name: 'Restore', exact: true }).click()
  expect(await balance(page)).toBe('₹700')
  await expect(page.getByRole('note')).toContainText('Your data')
})
