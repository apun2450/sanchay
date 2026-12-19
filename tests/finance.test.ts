import { describe, expect, it } from 'vitest'
import { filtered, goalProgress, money, noSpendStreak, parsePaise, periodRecords, spending, totals, transactionError, validDate } from '../src/finance'
import type { Draft, Transaction } from '../src/finance'

const today = '2026-03-04'
const cash: Transaction = { id: '1', kind: 'income', paise: 30, category: 'Allowance', date: today, note: '' }
const food: Transaction = { id: '2', kind: 'expense', paise: 10, category: 'Food & drinks', date: '2026-02-26', note: 'Canteen lunch' }
const bus: Transaction = { id: '3', kind: 'expense', paise: 20, category: 'Transport', date: '2026-03-01', note: 'Bus' }

describe('record validation', () => {
  it.each([['0.10', 10], ['0.2', 20], ['.01', 1], [' 20 ', 2000], ['999999.99', 99999999]])('parses %s into integer paise', (input, expected) => {
    expect(parsePaise(input)).toBe(expected)
  })
  it.each(['', ' ', '0', '0.00', '-1', '1.001', '1e2', '₹4', 'NaN', '1000000'])('rejects %s', input => {
    expect(parsePaise(input)).toBeNull()
  })
  it('checks actual calendar dates', () => {
    expect(validDate('2024-02-29')).toBe(true)
    for (const date of ['2026-02-29', '2026-04-31', '0000-01-01', '2026-03-00', '2026-3-04', '']) expect(validDate(date)).toBe(false)
  })
  it('requires a date, an amount and a matching category', () => {
    const draft: Draft = { kind: 'income', date: today, amount: '1', category: 'Allowance', note: '' }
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
