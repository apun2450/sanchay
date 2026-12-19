import { categories, MAX_PAISE, MAX_RECORDS, monthStart, shiftDay, shiftMonth, validCategory, validDate } from './finance'
import type { CategoryBudgets, Kind, Ledger, Transaction } from './finance'

export const STORAGE_KEY = 'arthya.ledger.v2'
/** The same format, saved while the app was called Sanchay. Read when nothing is saved under the new key. */
export const PREVIOUS_KEY = 'sanchay.ledger.v2'
/** The key used by the first release (MoneyWise). Read once and migrated forward. */
export const LEGACY_KEY = 'moneywise.ledger.v1'
export type Session = { mode: 'demo' | 'personal'; demo: Ledger; personal: Ledger }
export const emptyLedger = (): Ledger => ({ records: [], goal: null, budget: null, categoryBudgets: {} })

type Sample = [kind: Kind, day: number, category: string, rupees: number, note: string]

/**
 * A fictional student, three months of history ending today. Every date is relative to `today`
 * so the demo always looks current, and nothing is random so judges see the same numbers.
 */
export function demoLedger(today: string): Ledger {
  const month = today.slice(0, 7)
  const monthly: Sample[] = [
    ['income', 1, 'Pocket money', 3000, 'Monthly pocket money'],
    ['expense', 2, 'Transport', 300, 'Metro card recharge'],
    ['expense', 3, 'Food & drinks', 60, 'Canteen samosa and chai'],
    ['expense', 4, 'School', 180, 'Physics practical notebook'],
    ['expense', 6, 'Food & drinks', 90, 'Canteen lunch'],
    ['expense', 7, 'Entertainment', 250, 'Movie with friends'],
    ['expense', 9, 'Food & drinks', 45, 'Juice after practice'],
    ['expense', 10, 'Shopping', 349, 'Phone cover'],
    ['expense', 12, 'Food & drinks', 80, 'Canteen lunch'],
    ['income', 14, 'Earned', 1000, 'Maths tutoring for neighbour'],
    ['expense', 15, 'Transport', 120, 'Auto to coaching'],
    ['expense', 16, 'Food & drinks', 150, 'Pizza slice with friends'],
    ['expense', 18, 'Entertainment', 99, 'Music app subscription'],
    ['expense', 20, 'Food & drinks', 70, 'Canteen lunch'],
    ['expense', 21, 'School', 120, 'Printouts for project'],
    ['expense', 23, 'Food & drinks', 55, 'Chips and cold drink'],
    ['expense', 24, 'Shopping', 199, 'Earphones replacement tips'],
    ['expense', 26, 'Food & drinks', 85, 'Canteen lunch'],
    ['expense', 27, 'Entertainment', 150, 'Bowling'],
    ['expense', 28, 'Food & drinks', 40, 'Tea and biscuits'],
  ]
  const thisMonthExtras: Sample[] = [
    ['expense', 5, 'Food & drinks', 35, 'Vada pav'],
    ['expense', 8, 'Food & drinks', 30, 'Lemon soda'],
    ['expense', 11, 'Food & drinks', 65, 'Momos after school'],
    ['expense', 13, 'Entertainment', 120, 'Gaming café'],
    ['expense', 17, 'Food & drinks', 40, 'Cold coffee'],
  ]
  const records: Transaction[] = []
  for (const offset of [-2, -1, 0]) {
    const key = shiftMonth(month, offset)
    const rows = offset === 0 ? [...monthly, ...thisMonthExtras] : monthly
    rows.forEach(([kind, day, category, rupees, note], index) => {
      const date = key + '-' + String(day).padStart(2, '0')
      if (date > today || !validDate(date)) return
      records.push({ id: `demo-${key}-${index}`, kind, date, category, paise: rupees * 100, note, createdAt: index })
    })
  }
  if (records.every(record => record.date !== monthStart(today) || record.kind !== 'income')) {
    // Always keep this month's allowance so the "This month" view has income on day one.
    records.push({ id: 'demo-allowance', kind: 'income', date: monthStart(today), category: 'Pocket money', paise: 300000, note: 'Monthly pocket money', createdAt: 0 })
  }
  records.push({ id: 'demo-gift', kind: 'income', date: shiftDay(today, -40), category: 'Gifts', paise: 100000, note: 'Birthday money from Nani', createdAt: 0 })
  return {
    goal: { name: 'Bicycle for school', target: 1200000, date: shiftDay(today, 75) },
    budget: 300000,
    categoryBudgets: { 'Food & drinks': 80000, Entertainment: 60000, Shopping: 60000 },
    records,
  }
}

const validMoney = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= MAX_PAISE

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function validCategoryBudgets(value: unknown): value is CategoryBudgets {
  return isObject(value) && Object.entries(value).every(([category, amount]) =>
    (categories.expense as readonly string[]).includes(category) && validMoney(amount))
}

/** Category names from earlier versions, mapped to their current names. */
const renamed = (category: string) => category === 'Allowance' ? 'Pocket money' : category

/** Returns a clean ledger, or null when any part of the stored value is invalid. */
function readLedger(value: unknown): Ledger | null {
  if (!isObject(value) || !Array.isArray(value.records) || value.records.length > MAX_RECORDS) return null
  const ids = new Set<string>()
  const validRecords = value.records.every(record => {
    if (!isObject(record) || typeof record.id !== 'string' || !record.id || ids.has(record.id)) return false
    ids.add(record.id)
    return (record.kind === 'income' || record.kind === 'expense') &&
      typeof record.category === 'string' && validCategory(record.kind, renamed(record.category)) &&
      typeof record.date === 'string' && validDate(record.date) &&
      typeof record.note === 'string' && record.note.length <= 140 && validMoney(record.paise) &&
      (record.createdAt === undefined || (typeof record.createdAt === 'number' && Number.isFinite(record.createdAt)))
  })
  const goal = value.goal
  const categoryBudgets = value.categoryBudgets ?? {}
  const ok = validRecords && (value.budget === null || validMoney(value.budget)) && validCategoryBudgets(categoryBudgets) &&
    (goal === null || (isObject(goal) && typeof goal.name === 'string' && goal.name.trim().length > 0 &&
      goal.name.length <= 60 && validMoney(goal.target) && typeof goal.date === 'string' && validDate(goal.date)))
  if (!ok) return null
  return {
    records: (value.records as Transaction[]).map(({ id, kind, date, category, paise, note, createdAt }) => ({ id, kind, date, category: renamed(category), paise, note, ...(createdAt === undefined ? {} : { createdAt }) })),
    goal: goal === null ? null : { name: (goal as Record<string, string>).name, target: (goal as Record<string, number>).target, date: (goal as Record<string, string>).date },
    budget: value.budget as number | null,
    categoryBudgets: { ...(categoryBudgets as CategoryBudgets) },
  }
}

export function parseSession(raw: string): Session | null {
  const saved: unknown = JSON.parse(raw)
  if (!isObject(saved) || (saved.mode !== 'demo' && saved.mode !== 'personal')) return null
  const demo = readLedger(saved.demo)
  const personal = readLedger(saved.personal)
  return demo && personal ? { mode: saved.mode, demo, personal } : null
}

export function loadSession(storage: Pick<Storage, 'getItem'>, today: string): { session: Session; warning: string } {
  const fallback: Session = { mode: 'demo', demo: demoLedger(today), personal: emptyLedger() }
  try {
    const raw = storage.getItem(STORAGE_KEY) ?? storage.getItem(PREVIOUS_KEY)
    if (raw !== null) {
      const session = parseSession(raw)
      if (session) return { session, warning: '' }
    } else {
      const legacy = storage.getItem(LEGACY_KEY)
      if (legacy === null) return { session: fallback, warning: '' }
      const session = parseSession(legacy)
      // Keep the user's own data from the first release; refresh the demo to the richer one.
      if (session) return { session: { ...session, demo: demoLedger(today) }, warning: '' }
    }
  } catch {
    // A malformed payload or denied browser storage uses the in-memory fallback.
  }
  return { session: fallback, warning: 'Saved data could not be read, so Arthya started fresh. Saving a change will replace the unreadable data.' }
}

export function saveSession(storage: Pick<Storage, 'setItem'>, session: Session) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(session))
    return true
  } catch {
    return false
  }
}

/** A downloadable copy of one ledger. Plain JSON so it can be read, kept anywhere and restored. */
export const BACKUP_FORMAT = 'arthya-backup'
/** Backups downloaded while the app was called Sanchay have the same content. */
const PREVIOUS_BACKUP_FORMAT = 'sanchay-backup'

export function backupJson(ledger: Ledger, today: string) {
  return JSON.stringify({ format: BACKUP_FORMAT, version: 1, exported: today, ledger }, null, 2)
}

/** Reads a backup file. Everything is validated exactly as saved data is; anything invalid gives null. */
export function parseBackup(raw: string): Ledger | null {
  try {
    const saved: unknown = JSON.parse(raw)
    if (!isObject(saved) || (saved.format !== BACKUP_FORMAT && saved.format !== PREVIOUS_BACKUP_FORMAT)) return null
    return readLedger(saved.ledger)
  } catch {
    return null
  }
}
