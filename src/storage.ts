import { MAX_PAISE, MAX_RECORDS, shiftDay, validCategory, validDate } from './finance'
import type { Kind, Ledger } from './finance'

export const STORAGE_KEY = 'moneywise.ledger.v1'
export type Session = { mode: 'demo' | 'personal'; demo: Ledger; personal: Ledger }
export const emptyLedger = (): Ledger => ({ records: [], goal: null, budget: null })

export function demoLedger(today: string): Ledger {
  const first = today.slice(0, 7) + '-01'
  const samples: [Kind, number, string, number, string][] = [
    ['expense', 0, 'Food & drinks', 16500, 'Lunch at the canteen'],
    ['expense', 1, 'Transport', 12000, 'Bus pass top-up'],
    ['income', 2, 'Allowance', 300000, 'Monthly pocket money'],
    ['expense', 3, 'Shopping', 34000, 'Art supplies'],
    ['expense', 4, 'Food & drinks', 42500, 'Snacks with friends'],
    ['expense', 5, 'Entertainment', 25000, 'Cinema ticket'],
    ['expense', 6, 'Transport', 26000, 'Metro rides'],
    ['expense', 7, 'Food & drinks', 18500, 'Canteen lunches'],
    ['expense', 8, 'School', 14000, 'Notebook and pens'],
    ['income', 9, 'Gifts', 125000, 'Birthday money'],
    ['income', 10, 'Earned', 100000, 'Tutoring'],
    ['expense', 11, 'Food & drinks', 12500, 'After-school snacks'],
  ]
  return {
    goal: { name: 'New headphones', target: 600000, date: shiftDay(today, 30) },
    budget: 300000,
    records: samples.map(([kind, days, category, paise, note], index) => ({
      id: 'demo-' + index, kind, date: [shiftDay(today, -days), first].sort()[1], category, paise, note,
    })),
  }
}

const validMoney = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= MAX_PAISE

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function validLedger(value: unknown): value is Ledger {
  if (!isObject(value) || !Array.isArray(value.records) || value.records.length > MAX_RECORDS) return false
  const ids = new Set<string>()
  const validRecords = value.records.every(record => {
    if (!isObject(record) || typeof record.id !== 'string' || !record.id || ids.has(record.id)) return false
    ids.add(record.id)
    return (record.kind === 'income' || record.kind === 'expense') &&
      typeof record.category === 'string' && validCategory(record.kind, record.category) &&
      typeof record.date === 'string' && validDate(record.date) &&
      typeof record.note === 'string' && record.note.length <= 140 && validMoney(record.paise)
  })
  const goal = value.goal
  return validRecords && (value.budget === null || validMoney(value.budget)) &&
    (goal === null || (isObject(goal) && typeof goal.name === 'string' && goal.name.trim().length > 0 &&
      goal.name.length <= 60 && validMoney(goal.target) && typeof goal.date === 'string' && validDate(goal.date)))
}

export function loadSession(storage: Pick<Storage, 'getItem'>, today: string): { session: Session; warning: string } {
  const fallback: Session = { mode: 'demo', demo: demoLedger(today), personal: emptyLedger() }
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (raw === null) return { session: fallback, warning: '' }
    const saved: unknown = JSON.parse(raw)
    if (isObject(saved) && (saved.mode === 'demo' || saved.mode === 'personal') && validLedger(saved.demo) && validLedger(saved.personal)) {
      return { session: { mode: saved.mode, demo: saved.demo, personal: saved.personal }, warning: '' }
    }
  } catch {
    // A malformed payload or denied browser storage uses the in-memory fallback.
  }
  return { session: fallback, warning: 'Saved data could not be read. Changes in this session may replace the unreadable data.' }
}

export function saveSession(storage: Pick<Storage, 'setItem'>, session: Session) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(session))
    return true
  } catch {
    return false
  }
}
