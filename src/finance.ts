export const categories = {
  income: ['Pocket money', 'Gifts', 'Earned', 'Other income'],
  expense: ['Food & drinks', 'Transport', 'Shopping', 'School', 'Entertainment', 'Other expense'],
} as const

export type Kind = keyof typeof categories
export type Transaction = { id: string; kind: Kind; date: string; category: string; paise: number; note: string; createdAt?: number }
export type Goal = { name: string; target: number; date: string }
export type CategoryBudgets = Partial<Record<string, number>>
export type Ledger = { records: Transaction[]; goal: Goal | null; budget: number | null; categoryBudgets: CategoryBudgets }
export type Draft = { kind: Kind; date: string; category: string; amount: string; note: string }
export type Filters = { category: string; from: string; to: string; query: string; kind?: '' | Kind }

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

// Building an Intl formatter is far slower than using one, and search formats every record.
const dayMonth = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const dayMonthYear = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export function displayDate(value: string, year = false) {
  return (year ? dayMonthYear : dayMonth).format(new Date(value + 'T00:00:00Z'))
}

export const MIN_DATE = '2000-01-01'

export function parsePaise(input: string) {
  // Accept friendly input such as "₹1,250.50" while still rejecting signs, exponents and extra decimals.
  const amount = input.trim().replace(/^₹\s*/, '').replace(/,(?=\d{2,3}(?:\D|$))/g, '')
  if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(amount)) return null
  const [whole, fraction = ''] = amount.split('.')
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return Number.isSafeInteger(paise) && paise > 0 && paise <= MAX_PAISE ? paise : null
}

export function validCategory(kind: Kind, category: string) {
  return (categories[kind] as readonly string[]).includes(category)
}

export function transactionError(draft: Draft, today?: string) {
  if (!validDate(draft.date) || draft.date < MIN_DATE) return 'Enter a valid transaction date.'
  if (today && draft.date > today) return 'Transactions can’t be dated in the future.'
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


export function spending(records: Transaction[]) {
  const expenses = records.filter(record => record.kind === 'expense')
  const total = totals(expenses).expenses
  if (!total) return []
  return categories.expense.map((category, index) => {
    const paise = expenses.reduce((sum, record) => record.category === category ? sum + record.paise : sum, 0)
    return { category, paise, percentage: paise / total * 100, count: expenses.filter(record => record.category === category).length, index }
  }).filter(item => item.paise > 0).sort((a, b) => b.paise - a.paise)
}

export function filtered(records: Transaction[], { category, from, to, query, kind = '' }: Filters) {
  const search = query.trim().toLowerCase().replace(/[₹,]/g, '')
  return records.filter(record =>
    (!kind || record.kind === kind) &&
    (!category || record.category === category) &&
    (!from || record.date >= from) &&
    (!to || record.date <= to) &&
    (!search || [record.note, record.category, record.date, record.kind, money(record.paise).replace(/[₹,]/g, ''), displayDate(record.date, true)].some(value => value.toLowerCase().includes(search))),
  ).sort(byNewest)
}

export const byNewest = (a: Transaction, b: Transaction) => b.date.localeCompare(a.date) || (b.createdAt ?? 0) - (a.createdAt ?? 0) || b.id.localeCompare(a.id)

export function periodRecords(records: Transaction[], today: string, period: 'month' | 'week' | 'all') {
  if (period === 'all') return records
  const from = period === 'week' ? shiftDay(today, -6) : today.slice(0, 7) + '-01'
  return filtered(records, { from, to: today, category: '', query: '' })
}

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS)

export function goalError(name: string, amount: string, date: string, today: string, previousDate?: string) {
  if (!name.trim()) return 'Give your goal a name.'
  if (parsePaise(amount) === null) return 'Enter a target from ₹0.01 to ₹9,99,999.99 with up to two decimal places.'
  if (!validDate(date)) return 'Choose a valid target date.'
  if (date < today && date !== previousDate) return 'Choose a target date from today onwards.'
  return ''
}

export function goalProgress(goal: Goal, balance: number, today: string) {
  const days = daysBetween(today, goal.date)
  const remaining = Math.max(0, goal.target - balance)
  const percentage = Math.max(0, Math.min(100, balance / goal.target * 100))
  const reached = remaining === 0
  const overdue = !reached && days < 0
  const daily = overdue ? null : Math.ceil(remaining / Math.max(1, days))
  return { days, remaining, percentage, reached, overdue, daily, weekly: daily === null ? null : Math.min(remaining, daily * 7) }
}

export const MILESTONES = [25, 50, 75, 100] as const

export function milestones(goal: Goal, balance: number) {
  return MILESTONES.map(mark => {
    const amount = Math.ceil(goal.target * mark / 100)
    return { mark, amount, reached: balance >= amount, toGo: Math.max(0, amount - balance) }
  })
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

export const monthKey = (date: string) => date.slice(0, 7)
export const monthStart = (date: string) => date.slice(0, 7) + '-01'
export function daysInMonth(date: string) {
  const [year, month] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}
export function shiftMonth(month: string, delta: number) {
  const [year, value] = month.split('-').map(Number)
  const date = new Date(Date.UTC(year, value - 1 + delta, 1))
  return date.toISOString().slice(0, 7)
}
export function monthLabel(month: string, long = false) {
  return new Intl.DateTimeFormat('en-IN', { month: long ? 'long' : 'short', year: long ? 'numeric' : undefined, timeZone: 'UTC' }).format(new Date(month + '-01T00:00:00Z'))
}

/** Ledger balance after each entry, in passbook order (oldest first, then order of entry). */
export function runningBalances(records: Transaction[]) {
  const ordered = [...records].sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt ?? 0) - (b.createdAt ?? 0) || a.id.localeCompare(b.id))
  const result = new Map<string, number>()
  let balance = 0
  for (const record of ordered) {
    balance += record.kind === 'income' ? record.paise : -record.paise
    result.set(record.id, balance)
  }
  return result
}

/** Months to show in a trend: from the first entry's month (at least 3, at most `max`). */
export function trendLength(records: Transaction[], today: string, max = 6) {
  const first = records.reduce((oldest, record) => record.date < oldest ? record.date : oldest, today)
  const [fy, fm] = first.split('-').map(Number)
  const [ty, tm] = today.split('-').map(Number)
  return Math.max(3, Math.min(max, (ty - fy) * 12 + (tm - fm) + 1))
}

/** Income and expenses for each of the last `count` calendar months, oldest first. */
export function monthlyTrend(records: Transaction[], today: string, count = 6) {
  const current = monthKey(today)
  return Array.from({ length: count }, (_, index) => {
    const month = shiftMonth(current, index - count + 1)
    const { income, expenses } = totals(records.filter(record => monthKey(record.date) === month && record.date <= today))
    return { month, income, expenses, saved: income - expenses }
  })
}

/** Cumulative spending by day for the current month, up to today. */
export function monthPace(records: Transaction[], today: string, budget: number | null) {
  const start = monthStart(today)
  const length = daysInMonth(today)
  const elapsed = Number(today.slice(8, 10))
  const byDay = new Array<number>(length).fill(0)
  for (const record of records) {
    if (record.kind === 'expense' && record.date >= start && record.date <= today) byDay[Number(record.date.slice(8, 10)) - 1] += record.paise
  }
  let running = 0
  const points = byDay.slice(0, elapsed).map((paise, index) => { running += paise; return { day: index + 1, spent: paise, total: running } })
  const projected = elapsed ? Math.round(running / elapsed * length) : 0
  const remainingDays = length - elapsed + 1
  const dailyAllowance = budget === null ? null : Math.max(0, Math.floor((budget - running + (points.at(-1)?.spent ?? 0)) / remainingDays))
  return { points, length, elapsed, spent: running, projected, budget, dailyAllowance, remainingDays }
}

export function categoryBudgetUse(records: Transaction[], today: string, budgets: CategoryBudgets) {
  const month = monthKey(today)
  return categories.expense.map(category => {
    const spent = records.reduce((sum, record) => record.kind === 'expense' && record.category === category && monthKey(record.date) === month && record.date <= today ? sum + record.paise : sum, 0)
    const limit = budgets[category] ?? null
    return { category, spent, limit, over: limit !== null && spent > limit, ratio: limit ? spent / limit : null }
  })
}

export type Insight = { id: string; tone: 'good' | 'warn' | 'alert' | 'info'; title: string; body: string; priority: number }

const pct = (value: number) => Math.round(value) + '%'
/** Rounded to whole rupees, for estimates where paise would be false precision. */
export const approx = (paise: number) => money(Math.round(paise / 100) * 100)

/** Deterministic, explainable coaching built only from the user's own ledger. */
export function coachInsights(ledger: Ledger, today: string): Insight[] {
  const out: Insight[] = []
  const past = ledger.records.filter(record => record.date <= today)
  const { balance } = totals(past)
  const month = monthKey(today)
  const thisMonth = past.filter(record => monthKey(record.date) === month)
  const lastMonthKey = shiftMonth(month, -1)
  const elapsed = Number(today.slice(8, 10))
  const lastMonthSameDay = shiftDay(lastMonthKey + '-01', Math.min(elapsed, daysInMonth(lastMonthKey + '-01')) - 1)
  const lastMonthToDate = past.filter(record => monthKey(record.date) === lastMonthKey && record.date <= lastMonthSameDay)
  const monthTotals = totals(thisMonth)
  const pace = monthPace(past, today, ledger.budget)

  if (!past.length) {
    return [{ id: 'start', tone: 'info', priority: 1, title: 'Log your first week', body: 'Record every rupee in and out for seven days. Your coach needs a few entries before it can spot patterns.' }]
  }
  if (balance < 0) out.push({ id: 'negative', tone: 'alert', priority: 100, title: 'Your balance is below zero', body: `It is ${money(balance)}, so some money you spent was never logged as coming in. Add any missing income, or pause non-essential spending until the balance is back above zero.` })

  if (ledger.budget !== null && pace.elapsed >= 3) {
    const over = pace.projected - ledger.budget
    if (pace.spent > ledger.budget) out.push({ id: 'budget-over', tone: 'alert', priority: 90, title: 'Monthly budget exceeded', body: `You’ve spent ${money(pace.spent)} against a ${money(ledger.budget)} budget, ${money(pace.spent - ledger.budget)} over${pace.length > pace.elapsed ? ` with ${pace.length - pace.elapsed} ${pace.length - pace.elapsed === 1 ? 'day' : 'days'} still to go` : ''}.` })
    else if (over > 0) out.push({ id: 'budget-pace', tone: 'warn', priority: 80, title: `On pace to overspend by ${approx(over)}`, body: `At your current rate you’ll spend about ${approx(pace.projected)} this month. Keep daily spending under ${approx(pace.dailyAllowance ?? 0)} to stay within ${money(ledger.budget)}.` })
    else out.push({ id: 'budget-ok', tone: 'good', priority: 20, title: 'Spending is on track', body: `Projected month-end spending is ${approx(pace.projected)}, ${approx(-over)} under your budget. You can spend up to ${approx(pace.dailyAllowance ?? 0)} a day and still finish on target.` })
  }

  for (const use of categoryBudgetUse(past, today, ledger.categoryBudgets)) {
    if (use.over && use.limit !== null) out.push({ id: 'cat-' + use.category, tone: 'warn', priority: 70, title: `${use.category} is over its limit`, body: `${money(use.spent)} spent against a ${money(use.limit)} limit this month (${pct(use.ratio! * 100)}).` })
  }

  if (ledger.goal) {
    const progress = goalProgress(ledger.goal, balance, today)
    if (!progress.reached && !progress.overdue) {
      const first = past.reduce((oldest, record) => record.date < oldest ? record.date : oldest, today)
      const windowDays = Math.max(1, Math.min(90, daysBetween(first, today) + 1))
      const window = past.filter(record => record.date > shiftDay(today, -windowDays))
      const netDaily = totals(window).balance / windowDays
      const span = windowDays >= 60 ? 'three months' : windowDays + ' days'
      const needed = progress.daily ?? 0
      if (netDaily <= 0) out.push({ id: 'goal-stalled', tone: 'warn', priority: 75, title: `${ledger.goal.name} has stalled`, body: `Over the last ${span} you spent at least as much as you received. You need to set aside ${approx(needed)} a day to reach ${money(ledger.goal.target)} by ${displayDate(ledger.goal.date, true)}.` })
      else {
        const eta = Math.ceil(progress.remaining / netDaily)
        const late = eta - progress.days
        if (late > 0) out.push({ id: 'goal-late', tone: 'warn', priority: 65, title: `${ledger.goal.name}: about ${late} ${late === 1 ? 'day' : 'days'} behind`, body: `You’ve saved about ${approx(netDaily)} a day over the last ${span}, but you need ${approx(needed)} a day. Find ${approx(Math.max(100, needed - netDaily))} more each day, or about ${approx(Math.max(700, (needed - netDaily) * 7))} a week, to finish on time.` })
        else out.push({ id: 'goal-ahead', tone: 'good', priority: 30, title: `${ledger.goal.name} is on schedule`, body: `At your recent pace of ${approx(netDaily)} a day you’d reach the target around ${displayDate(shiftDay(today, eta), true)}${late < 0 ? `, ${-late} days early` : ''}.` })
      }
    } else if (progress.reached) out.push({ id: 'goal-done', tone: 'good', priority: 40, title: 'Goal reached', body: `Your balance covers ${ledger.goal.name}. Set a new goal so your savings keep a purpose.` })
    else out.push({ id: 'goal-overdue', tone: 'warn', priority: 60, title: 'Goal date has passed', body: `${money(progress.remaining)} is still to go for ${ledger.goal.name}. Choose a realistic new date to get a fresh daily target.` })
  }

  const now = spending(thisMonth)
  const before = spending(lastMonthToDate)
  for (const share of now.slice(0, 3)) {
    const previous = before.find(item => item.category === share.category)?.paise ?? 0
    if (previous >= 5000 && share.paise >= previous * 1.25 && share.paise - previous >= 10000) {
      out.push({ id: 'rise-' + share.category, tone: 'warn', priority: 55, title: `${share.category} is up ${pct((share.paise / previous - 1) * 100)}`, body: `${money(share.paise)} so far this month versus ${money(previous)} by the same day last month. That’s ${money(share.paise - previous)} extra.` })
      break
    }
  }
  const top = now[0]
  if (top && top.count >= 3) {
    const avg = Math.round(top.paise / top.count)
    out.push({ id: 'top', tone: 'info', priority: 35, title: `${top.category} takes ${pct(top.percentage)} of spending`, body: `${top.count} purchases averaging ${approx(avg)}. Skipping two of them next month keeps about ${approx(avg * 2)} for your savings.` })
  }

  const small = thisMonth.filter(record => record.kind === 'expense' && record.paise <= 10000)
  const smallTotal = totals(small).expenses
  if (small.length >= 5 && monthTotals.expenses && smallTotal / monthTotals.expenses >= 0.2) out.push({ id: 'small', tone: 'info', priority: 45, title: 'Small buys add up', body: `${small.length} purchases of ₹100 or less total ${money(smallTotal)}, ${pct(smallTotal / monthTotals.expenses * 100)} of this month’s spending.` })

  const recent = past.filter(record => record.kind === 'expense' && record.date > shiftDay(today, -28))
  let weekend = 0, weekday = 0
  for (const record of recent) {
    const day = new Date(record.date + 'T00:00:00Z').getUTCDay()
    if (day === 0 || day === 6) weekend += record.paise
    else weekday += record.paise
  }
  if (weekend && weekday && weekend / 8 > (weekday / 20) * 1.5) out.push({ id: 'weekend', tone: 'info', priority: 40, title: 'Weekends cost more', body: `Over the last four weeks you spent about ${approx(weekend / 8)} a day on weekends versus ${approx(weekday / 20)} on weekdays. Plan one free weekend activity.` })

  if (monthTotals.income > 0) {
    const rate = monthTotals.balance / monthTotals.income * 100
    if (rate >= 20) out.push({ id: 'rate', tone: 'good', priority: 25, title: `You’re keeping ${pct(rate)} of this month’s income`, body: `${money(monthTotals.balance)} of ${money(monthTotals.income)} received is still unspent. Saving 20% or more is a strong habit.` })
    else if (rate < 0) out.push({ id: 'rate-negative', tone: 'warn', priority: 50, title: 'Spending more than you receive this month', body: `${money(monthTotals.expenses)} out versus ${money(monthTotals.income)} in. You’re drawing ${money(-monthTotals.balance)} from earlier savings.` })
  }

  const streak = noSpendStreak(past, today)
  if (streak >= 2) out.push({ id: 'streak', tone: 'good', priority: 15, title: `${streak}-day no-spend streak`, body: 'Every day without a purchase moves your goal closer. Keep it going.' })

  if (!out.length) out.push({ id: 'steady', tone: 'info', priority: 1, title: 'Keep logging', body: 'Set a monthly budget and a savings goal to unlock pace forecasts and personalised targets.' })
  return out.sort((a, b) => b.priority - a.priority)
}

export function toCsv(records: Transaction[]) {
  const escape = (raw: string) => {
    // A note starting with = + - @ would run as a formula in Excel or Sheets, so it is marked as text.
    const value = /^[=+\-@\t\r]/.test(raw) ? "'" + raw : raw
    return /[",\n\r]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value
  }
  const rows = [...records].sort(byNewest).map(record => [record.date, record.kind, record.category, (record.kind === 'expense' ? '-' : '') + (record.paise / 100).toFixed(2), escape(record.note)].join(','))
  return ['Date,Type,Category,Amount (INR),Note', ...rows].join('\n')
}
