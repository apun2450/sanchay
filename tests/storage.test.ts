import { expect, it } from 'vitest'
import { demoLedger, loadSession, saveSession, STORAGE_KEY } from '../src/storage'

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

it('builds a reproducible fictional dataset dated within the current month', () => {
  for (const day of ['2026-04-01', today]) {
    const ledger = demoLedger(day)
    expect(ledger).toEqual(demoLedger(day))
    expect(ledger.records.every(record => record.date.startsWith(day.slice(0, 7)) && record.date <= day)).toBe(true)
  }
})
