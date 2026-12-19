import { Download, Flame, Pencil, Search, X } from 'lucide-react'
import { approx, categories, categoryBudgetUse, coachInsights, filtered, money, monthLabel, monthPace, noSpendStreak, toCsv, totals, validDate } from './finance'
import type { Filters, Ledger, Transaction } from './finance'
import { TrendChart } from './Charts'
import { GoalPanel, InsightList } from './Home'
import { Progress } from './vyrn/ui/progress'
import { SegmentedControl } from './vyrn/ui/segmented-control'
import { CategoryIcon, relativeDay, TransactionRow } from './ui'

export const blankFilters: Filters = { category: '', from: '', to: '', query: '', kind: '' }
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
  const matches = dateError ? [] : filtered(ledger.records, filters)
  const sums = totals(matches)
  const active = Boolean(filters.query || filters.category || filters.from || filters.to || filters.kind)
  const groups: [string, Transaction[]][] = []
  for (const record of matches) {
    const last = groups.at(-1)
    if (last && last[0] === record.date) last[1].push(record)
    else groups.push([record.date, [record]])
  }

  function exportCsv() {
    const blob = new Blob([toCsv(matches)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = Object.assign(document.createElement('a'), { href: url, download: `sanchay-${today}.csv` })
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <div className="page page-narrow">
    <header className="page-head">
      <div><p className="eyebrow">Ledger</p><h1>History</h1></div>
      <button type="button" className="btn-quiet" onClick={exportCsv} disabled={!matches.length}><Download size={16} aria-hidden="true" />Export CSV</button>
    </header>
    <section className="filters" aria-label="Search and filters">
      <label className="search"><Search size={17} aria-hidden="true" /><span className="sr-only">Search</span>
        <input type="search" placeholder="Search notes, categories, amounts" value={filters.query} onChange={event => update('query', event.target.value)} />
      </label>
      <div className="filter-row">
        <SegmentedControl label="Entry type" size="sm" items={kindItems} value={filters.kind ?? ''} onValueChange={value => setFilters({ ...filters, kind: value as Filters['kind'], category: '' })} />
        <label className="select"><span className="sr-only">Category</span>
          <select value={filters.category} onChange={event => update('category', event.target.value)}>
            <option value="">All categories</option>
            {Object.entries(categories).filter(([kind]) => !filters.kind || kind === filters.kind).map(([kind, options]) =>
              <optgroup key={kind} label={kind === 'income' ? 'Income' : 'Spending'}>{options.map(category => <option key={category}>{category}</option>)}</optgroup>)}
          </select>
        </label>
        <label className="date-filter"><span>From</span><input type="date" value={filters.from} onChange={event => update('from', event.target.value)} /></label>
        <label className="date-filter"><span>To</span><input type="date" value={filters.to} onChange={event => update('to', event.target.value)} /></label>
      </div>
      <div className="filter-summary">
        <p aria-live="polite"><strong>{matches.length} {matches.length === 1 ? 'entry' : 'entries'}</strong>{matches.length ? <> · <span className="in">+{money(sums.income)}</span> · <span className="out">−{money(sums.expenses)}</span></> : null}</p>
        {active && <button type="button" className="link" onClick={() => setFilters(blankFilters)}><X size={15} aria-hidden="true" />Clear filters</button>}
      </div>
    </section>
    {dateError ? <p className="form-error" role="alert">Enter valid dates with the start on or before the end.</p>
      : !matches.length ? <div className="empty"><Search size={22} aria-hidden="true" /><p>{ledger.records.length ? 'No entries match these filters.' : 'Nothing logged yet. Use the + button to add your first entry.'}</p></div>
      : <div className="day-groups">{groups.map(([date, records]) => {
        const day = totals(records)
        return <section key={date} className="day-group" aria-label={relativeDay(date, today)}>
          <header><h2>{relativeDay(date, today)}</h2><span>{day.balance >= 0 ? '+' : '−'}{money(Math.abs(day.balance))}</span></header>
          <ul className="tx-list">{records.map(record => <TransactionRow key={record.id} record={record} today={today} onOpen={onOpen} showDate={false} />)}</ul>
        </section>
      })}</div>}
  </div>
}

export function Plan({ ledger, today, onGoal, onBudget }: { ledger: Ledger; today: string; onGoal: () => void; onBudget: () => void }) {
  const { balance } = totals(ledger.records)
  const pace = monthPace(ledger.records, today, ledger.budget)
  const uses = categoryBudgetUse(ledger.records, today, ledger.categoryBudgets).filter(use => use.limit !== null)
  const streak = noSpendStreak(ledger.records, today)
  const over = ledger.budget !== null && pace.spent > ledger.budget
  return <div className="page">
    <header className="page-head"><div><p className="eyebrow">Goals &amp; budgets</p><h1>Plan</h1></div></header>
    <div className="plan-grid">
      <GoalPanel goal={ledger.goal} balance={balance} today={today} onEdit={onGoal} detailed />
      <div className="plan-side">
        <section className="section" aria-labelledby="budget-heading">
          <header className="section-head">
            <div><h2 id="budget-heading">Monthly budget</h2><p>{monthLabel(today.slice(0, 7), true)}</p></div>
            <button type="button" className="icon-btn" onClick={onBudget} aria-label={ledger.budget || uses.length ? 'Edit monthly budgets' : 'Set monthly budgets'}><Pencil size={16} aria-hidden="true" /></button>
          </header>
          {ledger.budget !== null ? <div className="budget">
            <p className="budget-figure"><strong>{money(pace.spent)}</strong> of {money(ledger.budget)}</p>
            <Progress label="Monthly budget used" value={Math.min(pace.spent, ledger.budget)} max={ledger.budget} size="lg" tone={over ? 'destructive' : pace.spent / ledger.budget > 0.85 ? 'warning' : 'success'} />
            <p className={'budget-note' + (over ? ' over' : '')}>{over ? `${money(pace.spent - ledger.budget)} over budget` : `${money(ledger.budget - pace.spent)} left · about ${approx(pace.dailyAllowance ?? 0)} a day for ${pace.remainingDays} ${pace.remainingDays === 1 ? 'day' : 'days'}`}</p>
          </div> : <div className="empty-inline"><p>Set a spending limit for the month and per category. The coach will warn you before you overspend.</p><button type="button" className="btn-quiet" onClick={onBudget}>Set budgets</button></div>}
          {uses.length > 0 && <ul className="cat-budgets" aria-label="Category limits">
            {uses.map(use => <li key={use.category}>
              <div className="cat-budget-head"><span><CategoryIcon category={use.category} size={15} />{use.category}</span><span className={use.over ? 'out' : ''}>{money(use.spent)} / {money(use.limit!)}</span></div>
              <Progress label={`${use.category} limit used`} value={Math.min(use.spent, use.limit!)} max={use.limit!} size="sm" tone={use.over ? 'destructive' : use.ratio! > 0.85 ? 'warning' : 'success'} />
            </li>)}
          </ul>}
        </section>
        <section className="section streak" aria-labelledby="streak-heading">
          <Flame size={22} aria-hidden="true" />
          <div><h2 id="streak-heading">No-spend streak</h2><p><strong>{streak} {streak === 1 ? 'day' : 'days'}</strong> without logging an expense, counting today.</p></div>
        </section>
      </div>
    </div>
  </div>
}

export function Coach({ ledger, today }: { ledger: Ledger; today: string }) {
  const insights = coachInsights(ledger, today)
  return <div className="page">
    <header className="page-head"><div><p className="eyebrow">Money coach</p><h1>Insights</h1></div></header>
    <p className="lede narrow">Every insight is calculated on this device from your own entries, using fixed, explainable rules. Nothing is sent anywhere.</p>
    <div className="coach-grid">
      <section className="section" aria-labelledby="all-insights"><h2 id="all-insights" className="sr-only">All insights</h2><InsightList insights={insights} /></section>
      <section className="section" aria-labelledby="trend-heading">
        <header className="section-head"><div><h2 id="trend-heading">Six-month trend</h2><p>Income against spending by month</p></div></header>
        <TrendChart records={ledger.records} today={today} />
      </section>
    </div>
  </div>
}
