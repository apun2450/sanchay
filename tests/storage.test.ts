import { expect, it } from 'vitest'
import { backupJson, demoLedger, emptyLedger, LEGACY_KEY, loadSession, parseBackup, PREVIOUS_KEY, saveSession, STORAGE_KEY } from '../src/storage'
import { totals } from '../src/finance'

const today = '2026-06-14'
function storage() {
  const entries = new Map<string, string>()
  return { getItem: (key: string) => entries.get(key) ?? null, setItem: (key: string, value: string) => { entries.set(key, value) } }
}

it('round-trips both ledgers, mode, goal, budget and changed records', () => {
  const store = storage()
  const { session } = loadSession(store, today)
  const first = session.demo.records[0]
  session.mode = 'personal'
  session.personal = { records: [{ ...first, paise: 345, note: "Edited" }], goal: session.demo.goal, budget: 10000, categoryBudgets: { Transport: 500 } }
  session.demo.records.pop()
  expect(saveSession(store, session)).toBe(true)
  expect(loadSession(store, '2026-06-15')).toEqual({ session, warning: '' })
})

it('handles corrupted JSON and invalid stored transactions without crashing', () => {
  const store = storage()
  store.setItem(STORAGE_KEY, '{')
  expect(loadSession(store, today).warning).toBeTruthy()
  const { session } = loadSession(storage(), today)
  session.demo.records[0].paise = -1
  saveSession(store, session)
  const loaded = loadSession(store, today)
  expect(loaded.warning).toBeTruthy()
  expect(loaded.session.demo).toEqual(demoLedger(today))
})

it('reports denied reads and failed writes', () => {
  const blocked = { getItem() { throw new Error('denied') }, setItem() { throw new Error('denied') } }
  const { session, warning } = loadSession(blocked, today)
  expect(warning).toBeTruthy()
  expect(saveSession(blocked, session)).toBe(false)
})

it('builds a reproducible, valid fictional dataset that never runs into the future', () => {
  for (const day of ['2026-03-01', '2026-03-31', '2024-02-29', today, '2027-01-01']) {
    const ledger = demoLedger(day)
    expect(ledger).toEqual(demoLedger(day))
    expect(ledger.records.every(record => record.date <= day)).toBe(true)
    expect(new Set(ledger.records.map(r => r.id)).size).toBe(ledger.records.length)
    // This month's allowance is always present, so "this month" has income even on the 1st.
    expect(ledger.records.some(r => r.kind === 'income' && r.date === day.slice(0, 8) + '01')).toBe(true)
    // The demo must load back through validation.
    const store = storage()
    saveSession(store, { mode: 'demo', demo: ledger, personal: emptyLedger() })
    expect(loadSession(store, day)).toEqual({ session: { mode: 'demo', demo: ledger, personal: emptyLedger() }, warning: '' })
    expect(totals(ledger.records).balance).toBeGreaterThan(0)
    expect(totals(ledger.records).balance).toBeLessThan(ledger.goal!.target)
  }
})

it('migrates data saved by the first release and keeps the personal ledger', () => {
  const store = storage()
  const old = { mode: 'personal', demo: { records: [], goal: null, budget: null }, personal: { records: [{ id: 'x', kind: 'income', date: '2026-01-02', category: 'Gifts', paise: 500, note: 'Old' }], goal: null, budget: 1000 } }
  store.setItem(LEGACY_KEY, JSON.stringify(old))
  const { session, warning } = loadSession(store, today)
  expect(warning).toBe('')
  expect(session.mode).toBe('personal')
  expect(session.personal).toEqual({ records: old.personal.records, goal: null, budget: 1000, categoryBudgets: {} })
  expect(session.demo).toEqual(demoLedger(today))
})

it('rejects unknown categories in category limits', () => {
  const store = storage()
  saveSession(store, { mode: 'personal', demo: emptyLedger(), personal: { ...emptyLedger(), categoryBudgets: { Allowance: 100 } } })
  expect(loadSession(store, today).warning).toBeTruthy()
})

it('round-trips a backup file and rejects anything that is not a valid backup', () => {
  const ledger = demoLedger(today)
  expect(parseBackup(backupJson(ledger, today))).toEqual(ledger)
  expect(parseBackup(backupJson(emptyLedger(), today))).toEqual(emptyLedger())
  expect(parseBackup('not json')).toBeNull()
  expect(parseBackup(JSON.stringify(ledger))).toBeNull() // a bare ledger is not a backup file
  expect(parseBackup(JSON.stringify({ format: 'other-app', ledger }))).toBeNull()
  const broken = JSON.parse(backupJson(ledger, today))
  broken.ledger.records[0].paise = -5
  expect(parseBackup(JSON.stringify(broken))).toBeNull()
})

it('renames the old Allowance category to Pocket money when loading saved data', () => {
  const ledger = { ...emptyLedger(), records: [{ id: 'x', kind: 'income' as const, date: today, category: 'Allowance', paise: 5000, note: '' }] }
  expect(parseBackup(JSON.stringify({ format: 'sanchay-backup', version: 1, ledger }))?.records[0].category).toBe('Pocket money')
})

it('keeps data and backups saved while the app was called Sanchay', () => {
  const old = storage()
  const { session } = loadSession(storage(), today)
  session.mode = 'personal'
  session.personal = { ...emptyLedger(), budget: 5000 }
  old.setItem(PREVIOUS_KEY, JSON.stringify(session))
  expect(loadSession(old, today).session).toEqual(session)
  expect(JSON.parse(backupJson(emptyLedger(), today)).format).toBe('arthya-backup')
})
