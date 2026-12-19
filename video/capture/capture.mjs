// Records real interactions with the production build of Sanchay (vite preview on :4173).
// Each shot is captured with the Chrome DevTools screencast (lossless-ish JPEG frames with
// timestamps), then turned into a constant-frame-rate MP4 by build-clips.mjs.
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const OUT = process.argv[2] || 'frames'
const ONLY = process.argv[3]
const URL = 'http://localhost:4173/'
const sleep = ms => new Promise(r => setTimeout(r, ms))

const CURSOR = `
(() => {
  if (window.__cursor) return; window.__cursor = 1
  const add = () => {
    const c = document.createElement('div')
    c.id = '__cur'
    c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2.5 L4 19.5 L8.6 15.3 L11.6 21.8 L14.4 20.6 L11.5 14.3 L17.6 14.1 Z" fill="#15191a" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>'
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: 2147483647, pointerEvents: 'none', transform: 'translate(-100px,-100px)', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.25))' })
    const ring = document.createElement('div')
    Object.assign(ring.style, { position: 'fixed', left: '-22px', top: '-22px', width: '44px', height: '44px', borderRadius: '50%', background: 'rgba(31,122,77,.28)', zIndex: 2147483646, pointerEvents: 'none', transform: 'scale(0)', opacity: '0', transition: 'transform .35s ease-out, opacity .45s ease-out' })
    document.documentElement.append(ring, c)
    let x = -100, y = -100
    addEventListener('mousemove', e => { x = e.clientX; y = e.clientY; c.style.transform = 'translate(' + (x - 4) + 'px,' + (y - 2) + 'px)' }, true)
    addEventListener('mousedown', () => {
      ring.style.transition = 'none'; ring.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(.3)'; ring.style.opacity = '1'
      requestAnimationFrame(() => requestAnimationFrame(() => { ring.style.transition = 'transform .4s ease-out, opacity .5s ease-out'; ring.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(1.1)'; ring.style.opacity = '0' }))
    }, true)
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', add); else add()
})()`

async function setup(opts = {}) {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--lang=en-IN'] })
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1440, height: 900 }, deviceScaleFactor: opts.dsf || 1.5, hasTouch: false, locale: 'en-IN', timezoneId: 'Asia/Kolkata' })
  await ctx.addInitScript(CURSOR)
  const page = await ctx.newPage()
  await page.goto(URL)
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
  const cdp = await ctx.newCDPSession(page)
  let mouse = { x: 720, y: 450 }
  let frames = [], dir, t0, recording = false
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
    if (!recording) return
    const f = path.join(dir, String(frames.length).padStart(5, '0') + '.jpg')
    fs.writeFileSync(f, Buffer.from(data, 'base64'))
    frames.push({ f: path.basename(f), t: metadata.timestamp })
  })
  const api = {
    browser, ctx, page,
    async start(name) {
      dir = path.join(OUT, name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true })
      frames = []; recording = true; t0 = Date.now() / 1000
      const vp = page.viewportSize(); const dsf = opts.dsf || 1.5
      await api.restart()
      await page.mouse.move(mouse.x, mouse.y)
      await sleep(400)
      api.marks = []
    },
    async restart() {
      // After a navigation (reload) the screencast stalls, so restart it.
      await cdp.send('Page.stopScreencast').catch(() => {})
      const vp = page.viewportSize(); const dsf = opts.dsf || 1.5
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 94, maxWidth: Math.round(vp.width * dsf), maxHeight: Math.round(vp.height * dsf), everyNthFrame: 1 })
    },
    mark(label) { api.marks.push({ label, t: Date.now() / 1000 - t0 }) },
    async stop() {
      await sleep(300)
      recording = false
      await cdp.send('Page.stopScreencast')
      fs.writeFileSync(path.join(dir, 'frames.json'), JSON.stringify({ t0, tEnd: Date.now() / 1000, frames, marks: api.marks }))
      console.log('shot', path.basename(dir), frames.length, 'frames', (frames.at(-1).t - frames[0].t).toFixed(1) + 's')
    },
    async moveTo(x, y, ms = 600) {
      const sx = mouse.x, sy = mouse.y, n = Math.max(8, Math.round(ms / 16))
      for (let i = 1; i <= n; i++) {
        const k = i / n, e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
        await page.mouse.move(sx + (x - sx) * e, sy + (y - sy) * e)
        await sleep(ms / n)
      }
      mouse = { x, y }
    },
    async hover(loc, ms = 600, dx = 0.5, dy = 0.5) {
      await loc.scrollIntoViewIfNeeded()
      const b = await loc.boundingBox()
      await api.moveTo(b.x + b.width * dx, b.y + b.height * dy, ms)
    },
    async click(loc, ms = 600) {
      await api.hover(loc, ms)
      await sleep(120)
      await page.mouse.down(); await sleep(70); await page.mouse.up()
      await sleep(250)
    },
    async type(loc, text, delay = 95) { await loc.pressSequentially(text, { delay }) },
    async clear(loc) { await loc.focus(); await page.keyboard.press('Control+A'); await sleep(120); await page.keyboard.press('Backspace') },
    async scrollBy(dy, ms = 900) {
      const n = Math.round(ms / 16)
      let done = 0
      for (let i = 1; i <= n; i++) {
        const k = i / n, e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
        const target = Math.round(dy * e)
        await page.evaluate(d => window.scrollBy(0, d), target - done)
        done = target
        await sleep(ms / n)
      }
    },
    async scrollToEl(loc, offset = 90, ms = 900) {
      const b = await loc.evaluate(el => el.getBoundingClientRect().top)
      await api.scrollBy(b - offset, ms)
    },
  }
  return api
}

const nav = page => page.getByRole('navigation', { name: 'Main' }).filter({ visible: true })
const dialog = (page, name) => page.getByRole('dialog', name ? { name } : undefined)
const iso = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')

async function freshDemo(s) {
  await s.page.evaluate(() => localStorage.clear())
  await s.page.reload(); await s.page.waitForLoadState('networkidle')
  await s.page.evaluate(() => document.fonts.ready)
}

const shots = {
  async home(s) {
    const { page } = s
    await freshDemo(s)
    await s.start('home')
    await sleep(1200)
    await s.hover(page.locator('.balance-figure'), 900)
    await sleep(1500)
    await s.scrollToEl(page.getByRole('heading', { name: 'Spending pace' }), 100, 1400)
    await sleep(500)
    const chart = page.locator('#pace-heading').locator('xpath=ancestor::section[1]').locator('svg').first()
    const b = await chart.boundingBox()
    await s.moveTo(b.x + b.width * 0.1, b.y + b.height * 0.6, 700)
    s.mark('pace-hover')
    for (const k of [0.25, 0.4, 0.55]) { await s.moveTo(b.x + b.width * k, b.y + b.height * 0.5, 650); await sleep(350) }
    await sleep(700)
    await s.scrollToEl(page.getByRole('heading', { name: 'Where it went' }), 100, 1200)
    s.mark('where')
    await sleep(600)
    const where = page.locator('#where-heading').locator('xpath=ancestor::section[1]')
    await s.click(where.getByRole('radio', { name: '7 days' }), 700)
    await sleep(1400)
    await s.click(where.getByRole('radio', { name: 'Month' }), 500)
    await sleep(1200)
    await s.scrollBy(-3000, 1300)
    await sleep(800)
    await s.stop()
  },
  async log(s) {
    const { page } = s
    await freshDemo(s)
    await s.start('log')
    await sleep(700)
    await s.click(page.locator('.quick', { hasText: 'Food & drinks' }), 800)
    const d = dialog(page, 'New entry')
    await d.waitFor()
    await sleep(500)
    await s.type(d.getByLabel('Amount'), '45', 160)
    await sleep(300)
    await s.click(d.getByLabel(/^Note/), 500)
    await s.type(d.getByLabel(/^Note/), 'Samosa')
    await sleep(300)
    await s.click(d.getByRole('button', { name: 'Add expense' }), 600)
    s.mark('expense-added')
    await sleep(1600)
    await s.click(page.getByRole('button', { name: 'New entry' }).filter({ visible: true }).first(), 700)
    await d.waitFor()
    await sleep(300)
    await s.click(d.getByRole('radio', { name: 'Income', exact: true }), 600)
    await s.click(d.getByLabel('Amount'), 400)
    await s.type(d.getByLabel('Amount'), '200', 160)
    await s.click(d.getByRole('radio', { name: 'Gifts', exact: true }), 600)
    await sleep(300)
    await s.click(d.getByRole('button', { name: 'Add income' }), 600)
    s.mark('income-added')
    await sleep(1400)
    await s.hover(page.locator('.balance-figure'), 700)
    await sleep(1200)
    await s.stop()
  },
  async validate(s) {
    const { page } = s
    await freshDemo(s)
    await s.start('validate')
    await sleep(500)
    await s.click(page.getByRole('button', { name: 'New entry' }).filter({ visible: true }).first(), 700)
    const d = dialog(page, 'New entry')
    await d.waitFor(); await sleep(400)
    await s.click(d.getByRole('button', { name: 'Add expense' }), 700)
    s.mark('no-category')
    await sleep(1500)
    await s.click(d.getByRole('radio', { name: 'Transport' }), 600)
    await s.click(d.getByLabel('Amount'), 500)
    await s.type(d.getByLabel('Amount'), '1.234', 150)
    await s.click(d.getByRole('button', { name: 'Add expense' }), 600)
    s.mark('bad-amount')
    await sleep(1500)
    await s.clear(d.getByLabel('Amount'))
    await s.type(d.getByLabel('Amount'), '25', 150)
    await s.hover(d.locator('input[type="date"]'), 600)
    await d.locator('input[type="date"]').fill('2099-01-01')
    await sleep(500)
    await s.click(d.getByRole('button', { name: 'Add expense' }), 600)
    s.mark('future')
    await sleep(1800)
    await page.keyboard.press('Escape')
    await sleep(600)
    await s.stop()
  },
  async persist(s) {
    const { page } = s
    await freshDemo(s)
    // add the samosa first (not recorded)
    await page.locator('.quick', { hasText: 'Food & drinks' }).click()
    const d = dialog(page, 'New entry')
    await d.getByLabel('Amount').fill('45'); await d.getByLabel(/^Note/).fill('Samosa')
    await d.getByRole('button', { name: 'Add expense' }).click()
    await sleep(8000) // let the toast go
    const recent = page.getByRole('button', { name: /^Edit Samosa/ }).first()
    await recent.scrollIntoViewIfNeeded()
    await page.evaluate(() => window.scrollBy(0, 120))
    await s.start('persist')
    await sleep(600)
    await s.hover(recent, 700)
    await sleep(900)
    await s.stop()
    // The reload is real; the screencast does not survive a navigation, so the
    // after-refresh view is recorded as its own clip (persist2).
    await page.reload(); await page.waitForLoadState('networkidle')
    await page.evaluate(() => document.fonts.ready)
    await page.getByRole('button', { name: /^Edit Samosa/ }).first().scrollIntoViewIfNeeded()
    await page.evaluate(() => window.scrollBy(0, 120))
    await s.start('persist2')
    await sleep(500)
    await s.hover(page.getByRole('button', { name: /^Edit Samosa/ }).first(), 700)
    await sleep(2200)
    await s.stop()
  },
  async history(s) {
    const { page } = s
    await freshDemo(s)
    await page.locator('.quick', { hasText: 'Food & drinks' }).click()
    const d0 = dialog(page, 'New entry')
    await d0.getByLabel('Amount').fill('45'); await d0.getByLabel(/^Note/).fill('Samosa')
    await d0.getByRole('button', { name: 'Add expense' }).click()
    await sleep(8000)
    await s.start('history')
    await sleep(500)
    await s.click(nav(page).getByRole('button', { name: 'History', exact: true }), 800)
    await sleep(1200)
    const search = page.getByRole('searchbox', { name: /Search notes/ })
    await s.click(search, 600)
    await s.type(search, 'samosa', 120)
    s.mark('searched')
    await sleep(1600)
    await s.clear(search)
    await sleep(500)
    await s.click(page.getByRole('radio', { name: 'Spent' }), 700)
    await sleep(700)
    await s.hover(page.getByLabel('Category'), 600)
    await page.getByLabel('Category').selectOption('Food & drinks')
    s.mark('filtered')
    await sleep(1800)
    await s.click(page.getByRole('button', { name: 'Clear filters' }), 600)
    await sleep(600)
    await s.click(page.getByRole('button', { name: /^Edit Samosa/ }).first(), 800)
    const d = dialog(page, 'Edit entry')
    await d.waitFor(); await sleep(500)
    await s.click(d.getByLabel('Amount'), 500)
    await s.clear(d.getByLabel('Amount'))
    await s.type(d.getByLabel('Amount'), '40', 170)
    await sleep(300)
    await s.click(d.getByRole('button', { name: 'Save changes' }), 600)
    s.mark('edited')
    await sleep(1500)
    await s.click(page.getByRole('button', { name: /^Edit Samosa/ }).first(), 700)
    await d.waitFor(); await sleep(500)
    await s.click(d.getByRole('button', { name: 'Delete' }), 700)
    s.mark('deleted')
    await sleep(1200)
    await s.click(page.getByRole('button', { name: 'Undo' }), 800)
    s.mark('undone')
    await sleep(1500)
    await s.stop()
  },
  async goal(s) {
    const { page } = s
    await freshDemo(s)
    await page.getByRole('button', { name: 'Switch to my data' }).click()
    await sleep(500)
    // starting money (not recorded)
    await page.getByRole('button', { name: 'New entry' }).filter({ visible: true }).first().click()
    const e = dialog(page, 'New entry')
    await e.getByRole('radio', { name: 'Income', exact: true }).click()
    await e.getByLabel('Amount').fill('3000')
    await e.getByRole('radio', { name: 'Pocket money', exact: true }).check()
    await e.getByRole('button', { name: 'Add income' }).click()
    await sleep(8000)
    await s.start('goal')
    await sleep(700)
    await s.click(page.getByRole('button', { name: 'Set a savings goal' }), 900)
    const d = dialog(page)
    await d.waitFor(); await sleep(500)
    await s.click(d.getByLabel('Goal name'), 500)
    await s.type(d.getByLabel('Goal name'), 'Science kit', 90)
    await s.click(d.getByLabel('Target amount'), 500)
    await s.type(d.getByLabel('Target amount'), '6000', 140)
    const t = new Date(); t.setDate(t.getDate() + 30)
    await s.hover(d.getByLabel('Target date'), 600)
    await d.getByLabel('Target date').fill(iso(t))
    await sleep(700)
    await s.click(d.getByRole('button', { name: 'Save goal' }), 600)
    s.mark('goal-saved')
    await sleep(800)
    const goal = page.getByRole('heading', { name: 'Science kit', exact: true })
    await s.scrollToEl(goal, 160, 900)
    await s.hover(page.locator('.daily-figure'), 700)
    await sleep(2200)
    await s.click(nav(page).getByRole('button', { name: 'Plan', exact: true }), 800)
    s.mark('plan')
    await sleep(500)
    await s.hover(page.getByRole('list', { name: 'Savings milestones' }), 900)
    await sleep(2200)
    await s.stop()
  },
  async insights(s) {
    const { page } = s
    await freshDemo(s)
    await s.start('insights')
    await sleep(500)
    await s.click(nav(page).getByRole('button', { name: 'Plan', exact: true }), 800)
    await sleep(600)
    await s.hover(page.locator('.daily-figure').first(), 800)
    await sleep(1500)
    await s.scrollToEl(page.getByRole('heading', { name: 'Monthly budget' }), 100, 1200)
    s.mark('budgets')
    await sleep(2000)
    await s.click(nav(page).getByRole('button', { name: 'Coach', exact: true }), 800)
    s.mark('coach')
    await sleep(800)
    await s.hover(page.locator('h3').first(), 700)
    await sleep(2200)
    await s.scrollToEl(page.getByRole('heading', { name: 'Month by month' }), 100, 1400)
    s.mark('trend')
    const sv = page.locator('#trend-heading').locator('xpath=ancestor::section[1]').locator('svg').first()
    const b = await sv.boundingBox()
    for (const k of [0.3, 0.55, 0.85]) { await s.moveTo(b.x + b.width * k, b.y + b.height * 0.55, 650); await sleep(600) }
    await sleep(800)
    await s.stop()
  },
  async about(s) {
    const { page } = s
    await freshDemo(s)
    await s.start('about')
    await sleep(400)
    await s.click(page.getByRole('button', { name: 'About Sanchay and credits' }), 900)
    await sleep(1500)
    const d = dialog(page)
    await s.hover(d.getByRole('heading', { name: 'Privacy' }), 700)
    await sleep(1200)
    await d.getByRole('heading', { name: 'Credits' }).evaluate(el => el.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    await sleep(2500)
    await s.stop()
  },
}

const mobileShots = {
  async mobile(s) {
    const { page } = s
    await freshDemo(s)
    await s.start('mobile')
    await sleep(900)
    await s.scrollBy(700, 1600)
    await sleep(600)
    await s.scrollBy(700, 1600)
    await sleep(600)
    await s.scrollBy(-1400, 1200)
    await sleep(400)
    await s.click(page.getByRole('button', { name: 'New entry' }).filter({ visible: true }).first(), 700)
    await sleep(1600)
    await page.keyboard.press('Escape')
    await sleep(500)
    await s.click(nav(page).getByRole('button', { name: 'History', exact: true }), 700)
    await sleep(1500)
    await s.click(nav(page).getByRole('button', { name: 'Plan', exact: true }), 700)
    await sleep(1500)
    await s.stop()
  },
}

const s = await setup()
for (const [name, fn] of Object.entries(shots)) if (!ONLY || ONLY.split(',').includes(name)) await fn(s)
await s.browser.close()
if (!ONLY || ONLY.split(',').includes('mobile')) {
  const m = await setup({ viewport: { width: 390, height: 844 }, dsf: 3 })
  await mobileShots.mobile(m)
  await m.browser.close()
}
