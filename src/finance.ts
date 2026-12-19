export const categories = {
  income: ['Allowance', 'Gifts', 'Earned', 'Other income'],
  expense: ['Food & drinks', 'Transport', 'Shopping', 'School', 'Entertainment', 'Other expense'],
} as const

export type Kind = keyof typeof categories
export type Transaction = { id: string; kind: Kind; date: string; category: string; paise: number; note: string }
export type Goal = { name: string; target: number; date: string }
export type Ledger = { records: Transaction[]; goal: Goal | null; budget: number | null }
export type Draft = { kind: Kind; date: string; category: string; amount: string; note: string }
export type Filters = { category: string; from: string; to: string; query: string }

// Keeps amounts and all supported ledger totals within safe integer precision.
export const MAX_PAISE = 99_999_999
export const MAX_RECORDS = 100_000
const DAY_MS = 86_400_000
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export function money(paise: number) {
  const magnitude = Math.abs(paise)
  const rupees = currency.format(Math.floor(magnitude / 100))
  const fraction = magnitude % 100
  return (paise < 0 ? '−' : '') + rupees + (fraction ? '.' + String(fraction).padStart(2, '0') : '')
}

export function dateKey(date = new Date()) {
  return [String(date.getFullYear()).padStart(4, '0'), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '0001-01-01') return false
  const time = Date.parse(value + 'T00:00:00Z')
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
}

export function shiftDay(value: string, days: number) {
  return new Date(Date.parse(value + 'T00:00:00Z') + days * DAY_MS).toISOString().slice(0, 10)
}

export function displayDate(value: string, year = false) {
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: year ? 'numeric' : undefined, timeZone: 'UTC' })
    .format(new Date(value + 'T00:00:00Z'))
}

export function parsePaise(input: string) {
  const amount = input.trim()
  if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(amount)) return null
  const [whole, fraction = ''] = amount.split('.')
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return Number.isSafeInteger(paise) && paise > 0 && paise <= MAX_PAISE ? paise : null
}

export function validCategory(kind: Kind, category: string) {
  return (categories[kind] as readonly string[]).includes(category)
}

export function transactionError(draft: Draft) {
  if (!validDate(draft.date)) return 'Enter a valid transaction date.'
  if (!validCategory(draft.kind, draft.category)) return 'Choose a category.'
  if (parsePaise(draft.amount) === null) return 'Enter an amount from ₹0.01 to ₹9,99,999.99 with up to two decimal places.'
  return ''
}

export function totals(records: Transaction[]) {
  let income = 0
  let expenses = 0
  for (const record of records) {
    if (record.kind === 'income') income += record.paise
    else expenses += record.paise
  }
  return { income, expenses, balance: income - expenses }
}

const colours = ['#2b7767', '#dc9664', '#b0b96d', '#769ac5', '#a37db6', '#d7878b']

export function spending(records: Transaction[]) {
  const expenses = records.filter(record => record.kind === 'expense')
  const total = totals(expenses).expenses
  if (!total) return []
  return categories.expense.map((category, index) => {
    const paise = expenses.reduce((sum, record) => record.category === category ? sum + record.paise : sum, 0)
    return { category, paise, percentage: paise / total * 100, colour: colours[index] }
  }).filter(item => item.paise > 0).sort((a, b) => b.paise - a.paise)
}

export function filtered(records: Transaction[], { category, from, to, query }: Filters) {
  const search = query.trim().toLowerCase()
  return records.filter(record =>
    (!category || record.category === category) &&
    (!from || record.date >= from) &&
    (!to || record.date <= to) &&
    (!search || [record.note, record.category, record.date, record.kind, money(record.paise)].some(value => value.toLowerCase().includes(search))),
  ).sort((a, b) => b.date.localeCompare(a.date))
}

export function periodRecords(records: Transaction[], today: string, period: 'month' | 'week' | 'all') {
  if (period === 'all') return records
  const from = period === 'week' ? shiftDay(today, -6) : today.slice(0, 7) + '-01'
  return filtered(records, { from, to: today, category: '', query: '' })
}

export function goalProgress(goal: Goal, balance: number, today: string) {
  const days = Math.round((Date.parse(goal.date) - Date.parse(today)) / DAY_MS)
  const remaining = Math.max(0, goal.target - balance)
  const percentage = Math.max(0, Math.min(100, balance / goal.target * 100))
  const reached = remaining === 0
  const overdue = !reached && days < 0
  return { days, remaining, percentage, reached, overdue, daily: overdue ? null : Math.ceil(remaining / Math.max(1, days)) }
}

export function noSpendStreak(records: Transaction[], today: string) {
  const expenseDays = new Set(records.filter(record => record.kind === 'expense' && record.date <= today).map(record => record.date))
  const first = records.reduce((oldest, record) => record.date < oldest ? record.date : oldest, today)
  if (!records.some(record => record.date <= today)) return 0
  let lastExpense: string | undefined
  for (const date of expenseDays) {
    if (!lastExpense || date > lastExpense) lastExpense = date
  }
  return Math.round((Date.parse(today) - Date.parse(lastExpense ?? shiftDay(first, -1))) / DAY_MS)
}
