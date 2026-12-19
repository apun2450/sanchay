import { describe, expect, it } from 'vitest'
import { approx, categoryBudgetUse, coachInsights, daysInMonth, filtered, goalError, goalProgress, milestones, money, monthPace, monthlyTrend, noSpendStreak, parsePaise, periodRecords, runningBalances, shiftMonth, spending, toCsv, totals, transactionError, trendLength, validDate } from '../src/finance'
import type { Draft, Ledger, Transaction } from '../src/finance'

const today = '2026-03-04'
const cash: Transaction = { id: '1', kind: 'income', paise: 30, category: 'Pocket money', date: today, note: '' }
const food: Transaction = { id: '2', kind: 'expense', paise: 10, category: 'Food & drinks', date: '2026-02-26', note: 'Canteen lunch' }
const bus: Transaction = { id: '3', kind: 'expense', paise: 20, category: 'Transport', date: '2026-03-01', note: 'Bus' }

describe('record validation', () => {
  it.each([['0.10', 10], ['0.2', 20], ['.01', 1], [' 20 ', 2000], ['999999.99', 99999999], ['₹4', 400], ['1,250.50', 125050], ['1,00,000', 10000000]])('parses %s into integer paise', (input, expected) => {
    expect(parsePaise(input)).toBe(expected)
  })
  it.each(['', ' ', '0', '0.00', '-1', '1.001', '1e2', '₹', 'NaN', '1000000', '1,2', '12.3.4', '+5'])('rejects %s', input => {
    expect(parsePaise(input)).toBeNull()
  })
  it('checks actual calendar dates', () => {
    expect(validDate('2024-02-29')).toBe(true)
    for (const date of ['2026-02-29', '2026-04-31', '0000-01-01', '2026-03-00', '2026-3-04', '']) expect(validDate(date)).toBe(false)
  })
  it('requires a date, an amount and a matching category', () => {
    const draft: Draft = { kind: 'income', date: today, amount: '1', category: 'Pocket money', note: '' }
    expect(transactionError(draft)).toBe('')
    expect(transactionError({ ...draft, date: '' })).toMatch(/date/)
    expect(transactionError({ ...draft, category: '' })).toMatch(/category/)
    expect(transactionError({ ...draft, category: bus.category })).toMatch(/category/)
    expect(transactionError({ ...draft, amount: '' })).toMatch(/amount/)
  })
})

describe('totals, filters and categories', () => {
  it('adds and subtracts paise exactly and formats negative rupees', () => {
    expect(totals([cash, food, bus])).toEqual({ income: 30, expenses: 30, balance: 0 })
    expect(totals([bus]).balance).toBe(-20)
    expect(money(-20)).toBe('−₹0.20')
    expect(money(123456789)).toBe('₹12,34,567.89')
  })
  it('combines case-insensitive search, category and inclusive dates', () => {
    expect(filtered([cash, food, bus], { category: food.category, from: food.date, to: food.date, query: ' LUNCH ' })).toEqual([food])
  })
  it('uses a rolling seven-day week including today across month boundaries', () => {
    const old = { ...food, id: 'old', date: '2026-02-25' }
    const future = { ...food, id: 'future', date: '2026-03-05' }
    const records = [food, bus, cash, old, future]
    expect(periodRecords(records, today, 'week')).toEqual([cash, bus, food])
    expect(periodRecords(records, today, 'month')).toEqual([cash, bus])
    expect(periodRecords(records, today, 'all')).toEqual(records)
  })
  it('uses only expenses as the percentage denominator and handles zero expenses', () => {
    expect(spending([cash])).toEqual([])
    const shares = spending([cash, food, bus])
    expect(shares.map(share => share.category)).toEqual([bus.category, food.category])
    expect(shares[0].percentage).toBeCloseTo(66.666)
    expect(shares.reduce((sum, share) => sum + share.percentage, 0)).toBeCloseTo(100)
  })
})

describe('goals and no-spend streak', () => {
  const goal = { name: 'New bag', target: 1000, date: '2026-03-07' }
  it('rounds up daily paise and includes a balance deficit in the savings gap', () => {
    expect(goalProgress(goal, 200, today)).toMatchObject({ percentage: 20, remaining: 800, days: 3, daily: 267 })
    expect(goalProgress(goal, -200, today)).toMatchObject({ percentage: 0, remaining: 1200, daily: 400 })
  })
  it('covers goals due today, overdue and reached', () => {
    expect(goalProgress({ ...goal, date: today }, 200, today)).toMatchObject({ overdue: false, daily: 800 })
    expect(goalProgress(goal, 200, '2026-03-08')).toMatchObject({ overdue: true, daily: null })
    expect(goalProgress(goal, 1200, '2026-03-08')).toMatchObject({ reached: true, overdue: false, percentage: 100, daily: 0 })
  })
  it('counts back from today and ignores future expenses', () => {
    expect(noSpendStreak([], today)).toBe(0)
    expect(noSpendStreak([cash], today)).toBe(1)
    expect(noSpendStreak([food, bus, cash, { ...bus, date: '2026-03-05' }], today)).toBe(3)
    expect(noSpendStreak([{ ...bus, date: today }], today)).toBe(0)
  })
})

describe('entry and goal validation', () => {
  const draft: Draft = { kind: 'expense', date: today, amount: '10', category: 'Transport', note: '' }
  it('rejects future dates and dates before 2000 when today is given', () => {
    expect(transactionError(draft, today)).toBe('')
    expect(transactionError({ ...draft, date: '2026-03-05' }, today)).toMatch(/future/)
    expect(transactionError({ ...draft, date: '1999-12-31' }, today)).toMatch(/date/)
  })
  it('needs a name, a valid target and a date from today, unless the date is unchanged', () => {
    expect(goalError('Bike', '5000', today, today)).toBe('')
    expect(goalError('  ', '5000', today, today)).toMatch(/name/)
    expect(goalError('Bike', '0', today, today)).toMatch(/target/)
    expect(goalError('Bike', '5000', '2026-02-30', today)).toMatch(/date/)
    expect(goalError('Bike', '5000', '2026-03-01', today)).toMatch(/today/)
    expect(goalError('Bike', '5000', '2026-03-01', today, '2026-03-01')).toBe('')
  })
})

describe('calendar helpers', () => {
  it('handles month lengths, leap years and year boundaries', () => {
    expect(daysInMonth('2024-02-10')).toBe(29)
    expect(daysInMonth('2026-02-10')).toBe(28)
    expect(daysInMonth('2026-12-31')).toBe(31)
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
  })
})

describe('passbook, pace and trends', () => {
  const a: Transaction = { id: 'a', kind: 'income', paise: 10000, category: 'Pocket money', date: '2026-03-01', note: '', createdAt: 1 }
  const b: Transaction = { id: 'b', kind: 'expense', paise: 2500, category: 'Transport', date: '2026-03-01', note: '', createdAt: 2 }
  const c: Transaction = { id: 'c', kind: 'expense', paise: 1000, category: 'Food & drinks', date: '2026-03-03', note: '', createdAt: 0 }
  it('computes the balance after each entry in the order entries happened', () => {
    const balances = runningBalances([c, b, a])
    expect([balances.get('a'), balances.get('b'), balances.get('c')]).toEqual([10000, 7500, 6500])
  })
  it('projects month-end spending and a safe daily amount', () => {
    const pace = monthPace([a, b, c], today, 10000)
    expect(pace.spent).toBe(3500)
    expect(pace.elapsed).toBe(4)
    expect(pace.length).toBe(31)
    expect(pace.projected).toBe(Math.round(3500 / 4 * 31))
    // What is left of the budget, shared over today and the 27 days after it.
    expect(pace.dailyAllowance).toBe(Math.floor((10000 - 3500) / 28))
    // Spending already logged today comes out of what is left, so the advice never exceeds it.
    const spentToday = monthPace([a, b, c, { ...c, id: 'd', date: today, paise: 1400 }], today, 10000)
    expect(spentToday.dailyAllowance).toBe(Math.floor((10000 - 4900) / 28))
    expect(pace.points.map(p => p.total)).toEqual([2500, 2500, 3500, 3500])
    expect(monthPace([a], today, null).dailyAllowance).toBeNull()
  })
  it('sums each month and sizes the trend from the first entry', () => {
    const trend = monthlyTrend([a, b, { ...c, date: '2026-01-15' }], today, 3)
    expect(trend.map(m => m.month)).toEqual(['2026-01', '2026-02', '2026-03'])
    expect(trend[0]).toMatchObject({ income: 0, expenses: 1000, saved: -1000 })
    expect(trend[2]).toMatchObject({ income: 10000, expenses: 2500 })
    expect(trendLength([a], today)).toBe(3)
    expect(trendLength([{ ...a, date: '2025-01-01' }], today)).toBe(6)
  })
  it('tracks category limits for the current month only', () => {
    const use = categoryBudgetUse([b, { ...b, id: 'old', date: '2026-02-01' }], today, { Transport: 2000 })
    expect(use.find(u => u.category === 'Transport')).toMatchObject({ spent: 2500, limit: 2000, over: true })
    expect(use.find(u => u.category === 'School')).toMatchObject({ limit: null, over: false })
  })
  it('places milestones at exact paise and rounds estimates to rupees', () => {
    expect(milestones({ name: 'x', target: 1001, date: today }, 251).map(m => [m.amount, m.reached])).toEqual([[251, true], [501, false], [751, false], [1001, false]])
    expect(approx(7863)).toBe('₹79')
  })
  it('exports CSV with escaped notes and signed amounts', () => {
    const csv = toCsv([{ ...c, note: 'Tea, "chai"' }, a])
    expect(csv.split('\n')).toEqual(['Date,Type,Category,Amount (INR),Note', '2026-03-03,expense,Food & drinks,-10.00,"Tea, ""chai"""', '2026-03-01,income,Pocket money,100.00,'])
  })
})

describe('money coach', () => {
  const ledger = (records: Transaction[], extra: Partial<Ledger> = {}): Ledger => ({ records, goal: null, budget: null, categoryBudgets: {}, ...extra })
  const allowance: Transaction = { id: 'i', kind: 'income', paise: 300000, category: 'Pocket money', date: '2026-03-01', note: '' }
  it('asks for entries when the ledger is empty', () => {
    expect(coachInsights(ledger([]), today)[0].id).toBe('start')
  })
  it('warns first about a negative balance, then a broken budget', () => {
    const spend: Transaction = { id: 's', kind: 'expense', paise: 400000, category: 'Shopping', date: '2026-03-02', note: '' }
    const ids = coachInsights(ledger([allowance, spend], { budget: 100000 }), today).map(i => i.id)
    expect(ids[0]).toBe('negative')
    expect(ids[1]).toBe('budget-over')
  })
  it('forecasts overspending before it happens', () => {
    const spend: Transaction = { id: 's', kind: 'expense', paise: 40000, category: 'Shopping', date: '2026-03-02', note: '' }
    const insight = coachInsights(ledger([allowance, spend], { budget: 200000 }), today).find(i => i.id === 'budget-pace')!
    expect(insight.title).toBe('On pace to overspend by ₹1,100')
  })
  it('judges goal progress against the actual saving rate', () => {
    const goal = { name: 'Bike', target: 5000000, date: '2026-03-14' }
    expect(coachInsights(ledger([allowance], { goal }), today).some(i => i.id === 'goal-late')).toBe(true)
    expect(coachInsights(ledger([allowance], { goal: { ...goal, target: 200000 } }), today).some(i => i.id === 'goal-done')).toBe(true)
    expect(coachInsights(ledger([allowance], { goal: { ...goal, date: '2026-03-01' } }), today).some(i => i.id === 'goal-overdue')).toBe(true)
  })
  it('only reports each insight once and sorts by priority', () => {
    const list = coachInsights(ledger([allowance, cash, food, bus], { budget: 100, categoryBudgets: { Transport: 1 }, goal: { name: 'x', target: 99999, date: '2026-04-01' } }), today)
    expect(new Set(list.map(i => i.id)).size).toBe(list.length)
    expect(list.map(i => i.priority)).toEqual([...list.map(i => i.priority)].sort((x, y) => y - x))
  })
})

it('marks notes that look like spreadsheet formulas as text in CSV', () => {
  const base = { id: 'f', kind: 'expense' as const, category: 'Other', date: '2026-12-01', paise: 1000 }
  const csv = toCsv([{ ...base, note: '=HYPERLINK("http://x","y")' }, { ...base, id: 'g', note: '@sum' }, { ...base, id: 'h', note: 'Tea -2' }])
  expect(csv).toContain(`"'=HYPERLINK(""http://x"",""y"")"`)
  expect(csv).toContain(`,'@sum`)
  expect(csv).toContain(',Tea -2')
})

