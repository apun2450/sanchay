import { useMemo, useState } from 'react'
import { Download, Pencil, Search, X } from 'lucide-react'
import { approx, categories, categoryBudgetUse, coachInsights, filtered, money, monthLabel, monthPace, noSpendStreak, runningBalances, toCsv, totals, trendLength, validDate } from './finance'
import type { Filters, Ledger, Transaction } from './finance'
import { TrendChart } from './Charts'
import { GoalPanel, Notes } from './Home'
import { Progress } from './vyrn/ui/progress'
import { SegmentedControl } from './vyrn/ui/segmented-control'
import { CategoryIcon, TransactionList } from './ui'

export const blankFilters: Filters = { category: '', from: '', to: '', query: '', kind: '' }
/** Long histories render in pages so the list stays quick with thousands of entries. */
const PAGE = 200
const kindItems = [{ value: '', label: 'All' }, { value: 'expense', label: 'Spent' }, { value: 'income', label: 'Received' }]

export function History({ ledger, today, filters, setFilters, onOpen }: {
  ledger: Ledger
  today: string
  filters: Filters
  setFilters: (next: Filters) => void
  onOpen: (record: Transaction) => void
}) {
  const update = <K extends keyof Filters>(key: K, value: Filters[K]) => setFilters({ ...filters, [key]: value })
  const dateError = (filters.from && !validDate(filters.from)) || (filters.to && !validDate(filters.to)) || (filters.from && filters.to && filters.from > filters.to)
  const matches = useMemo(() => dateError ? [] : filtered(ledger.records, filters), [dateError, ledger.records, filters])
  const filterKey = JSON.stringify(filters)
  const [shown, setShown] = useState({ key: filterKey, count: PAGE })
  const count = shown.key === filterKey ? shown.count : PAGE
  const sums = totals(matches)
  const balances = useMemo(() => runningBalances(ledger.records), [ledger.records])
  const active = Boolean(filters.query || filters.category || filters.from || filters.to || filters.kind)

  function exportCsv() {
    const blob = new Blob([toCsv(matches)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = Object.assign(document.createElement('a'), { href: url, download: `sanchay-${today}.csv` })
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <div className="page page-narrow">
    <header className="page-head">
      <div><h1>History</h1><p>Every entry, newest first. Open one to edit or delete it.</p></div>
      <button type="button" className="btn" onClick={exportCsv} disabled={!matches.length}><Download size={15} aria-hidden="true" />Export CSV</button>
    </header>
    <section className="filters" aria-label="Search and filters">
      <label className="search"><Search size={17} aria-hidden="true" /><span className="sr-only">Search notes, categories, amounts and dates</span>
        <input type="search" placeholder="Search entries" value={filters.query} onChange={event => update('query', event.target.value)} />
      </label>
      <div className="filter-row">
        <SegmentedControl label="Entry type" size="sm" items={kindItems} value={filters.kind ?? ''} onValueChange={value => setFilters({ ...filters, kind: value as Filters['kind'], category: '' })} />
        <label className="field-select"><span className="sr-only">Category</span>
          <select value={filters.category} onChange={event => update('category', event.target.value)}>
            <option value="">All categories</option>
            {Object.entries(categories).filter(([kind]) => !filters.kind || kind === filters.kind).map(([kind, options]) =>
              <optgroup key={kind} label={kind === 'income' ? 'Income' : 'Spending'}>{options.map(category => <option key={category}>{category}</option>)}</optgroup>)}
          </select>
        </label>
        <label className="field-date"><span>From</span><input type="date" value={filters.from} onChange={event => update('from', event.target.value)} /></label>
        <label className="field-date"><span>To</span><input type="date" value={filters.to} onChange={event => update('to', event.target.value)} /></label>
      </div>
    </section>
    <div className="tally">
      <p aria-live="polite"><strong>{matches.length} {matches.length === 1 ? 'entry' : 'entries'}</strong>{matches.length ? <><span className="in">In +{money(sums.income)}</span><span>Spent {money(sums.expenses)}</span></> : null}</p>
      {active && <button type="button" className="link" onClick={() => setFilters(blankFilters)}><X size={14} aria-hidden="true" />Clear filters</button>}
    </div>
    {dateError ? <p className="form-error" role="alert">Enter valid dates with the start on or before the end.</p>
      : !matches.length ? <div className="empty"><p>{ledger.records.length ? 'No entries match these filters.' : 'Nothing logged yet. Add your first entry with the + button.'}</p></div>
      : <section className="card" aria-label="Entries">
        <TransactionList records={matches.slice(0, count)} balances={balances} today={today} onOpen={onOpen} />
        {matches.length > count && <div className="more-row">
          <p>Showing {count} of {matches.length}</p>
          <button type="button" className="btn" onClick={() => setShown({ key: filterKey, count: count + PAGE })}>Show {Math.min(PAGE, matches.length - count)} more</button>
        </div>}
      </section>}
    {matches.length > 0 && <p className="footnote">“Balance” is your whole balance just after that entry.</p>}
  </div>
}

export function Plan({ ledger, today, onGoal, onBudget }: { ledger: Ledger; today: string; onGoal: () => void; onBudget: () => void }) {
  const { balance } = totals(ledger.records)
  const pace = monthPace(ledger.records, today, ledger.budget)
  const uses = categoryBudgetUse(ledger.records, today, ledger.categoryBudgets).filter(use => use.limit !== null)
  const streak = noSpendStreak(ledger.records, today)
  const over = ledger.budget !== null && pace.spent > ledger.budget
  const hasBudgets = ledger.budget !== null || uses.length > 0
  return <div className="page">
    <header className="page-head"><div><h1>Plan</h1><p>Your savings goal and monthly budgets.</p></div></header>
    <div className="two-col">
      <GoalPanel goal={ledger.goal} balance={balance} today={today} onEdit={onGoal} detailed />
      <div className="stack">
        <section className="card budget-card" aria-labelledby="budget-heading">
          <header className="card-head">
            <div><h2 id="budget-heading">Monthly budget</h2><p>{monthLabel(today.slice(0, 7), true)}. Resets on the 1st.</p></div>
            <button type="button" className="btn small" onClick={onBudget} aria-label={hasBudgets ? 'Edit monthly budgets' : 'Set monthly budgets'}><Pencil size={14} aria-hidden="true" />{hasBudgets ? 'Edit' : 'Set'}</button>
          </header>
          {ledger.budget !== null ? <div className="budget">
            <p className="budget-figure"><strong>{money(pace.spent)}</strong> spent of {money(ledger.budget)}</p>
            <Progress label="Monthly budget used" value={Math.min(pace.spent, ledger.budget)} max={ledger.budget} size="lg" sheen={false} tone={over ? 'destructive' : pace.spent / ledger.budget > 0.85 ? 'warning' : 'success'} />
            <p className={'budget-note' + (over ? ' out' : '')}>{over ? `${money(pace.spent - ledger.budget)} over budget` : `${money(ledger.budget - pace.spent)} left: about ${approx(pace.dailyAllowance ?? 0)} a day for ${pace.remainingDays} ${pace.remainingDays === 1 ? 'day' : 'days'}`}</p>
          </div> : !uses.length && <div className="quiet-box"><p>Set a spending limit for the month, and for any category. The coach warns you before you overspend.</p><button type="button" className="btn primary" onClick={onBudget}>Set budgets</button></div>}
          {uses.length > 0 && <table className="limits">
            <caption className="sr-only">Category limits this month</caption>
            <thead><tr><th scope="col">Category</th><th scope="col">Spent</th><th scope="col">Limit</th></tr></thead>
            <tbody>{uses.map(use => <tr key={use.category} className={use.over ? 'over' : ''}>
              <th scope="row"><span><CategoryIcon category={use.category} size={14} />{use.category}</span>
                <Progress label={`${use.category} limit used`} value={Math.min(use.spent, use.limit!)} max={use.limit!} size="sm" sheen={false} tone={use.over ? 'destructive' : use.ratio! > 0.85 ? 'warning' : 'success'} /></th>
              <td>{money(use.spent)}</td>
              <td>{money(use.limit!)}</td>
            </tr>)}</tbody>
          </table>}
        </section>
        <section className="card streak" aria-labelledby="streak-heading">
          <p className="streak-figure" aria-hidden="true">{streak}</p>
          <div><h2 id="streak-heading">No-spend streak</h2><p><strong>{streak} {streak === 1 ? 'day' : 'days'}</strong> in a row without logging an expense, counting today.</p></div>
        </section>
      </div>
    </div>
  </div>
}

const rules = [
  ['Budget pace', 'Projects month-end spending from your daily average so far and compares it with your budget.'],
  ['Category limits', 'Flags any category that has passed its monthly limit.'],
  ['Goal schedule', 'Compares what you actually saved per day (over up to the last 90 days) with what the goal needs.'],
  ['Month on month', 'Spots a category that rose by 25% or more against the same days of last month.'],
  ['Habits', 'Finds small purchases that add up, weekend-heavy spending, your savings rate and no-spend streaks.'],
]

export function Coach({ ledger, today }: { ledger: Ledger; today: string }) {
  const insights = coachInsights(ledger, today)
  const months = trendLength(ledger.records, today)
  return <div className="page">
    <header className="page-head"><div><h1>Coach</h1><p>Tips worked out from your own entries, on this device.</p></div></header>
    <div className="two-col">
      <section className="card" aria-labelledby="all-notes"><h2 id="all-notes" className="sr-only">All notes</h2><Notes insights={insights} /></section>
      <div className="stack">
        <section className="card" aria-labelledby="trend-heading">
          <header className="card-head"><div><h2 id="trend-heading">Month by month</h2><p>Money in and money spent, last {months} months, with {monthLabel(today.slice(0, 7), true)} up to today</p></div></header>
          <TrendChart records={ledger.records} today={today} months={months} />
        </section>
        <section className="card" aria-labelledby="rules-heading">
          <header className="card-head"><div><h2 id="rules-heading">How the coach decides</h2><p>Fixed rules. No AI model, and nothing is sent anywhere.</p></div></header>
          <dl className="rules">{rules.map(([name, text]) => <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}</dl>
        </section>
      </div>
    </div>
  </div>
}
