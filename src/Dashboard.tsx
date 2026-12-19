import { ArrowDownLeft, ArrowUpRight, BadgeCheck, Flame, Goal as GoalIcon, Lightbulb, Pencil, Wallet, WalletCards } from 'lucide-react'
import { displayDate, goalProgress, money, noSpendStreak, spending, totals } from './finance'
import type { Goal, Ledger, Transaction } from './finance'

export function Summary({ records, allRecords }: { records: Transaction[]; allRecords: Transaction[] }) {
  const { income, expenses } = totals(records)
  const { balance } = totals(allRecords)
  return <section className="summary-grid" aria-label="Balance, income and expenses">
    <div className="metric balance">
      <div className="metric-icon"><Wallet size={21} /></div>
      <div className="metric-content"><span>Current balance</span><strong>{money(balance)}</strong><small>Across all transactions</small></div>
    </div>
    <div className="metric card">
      <div className="metric-icon income"><ArrowDownLeft size={23} /></div>
      <div className="metric-content"><span>Income</span><strong>{money(income)}</strong><small>Money in</small></div>
    </div>
    <div className="metric card">
      <div className="metric-icon expense"><ArrowUpRight size={23} /></div>
      <div className="metric-content"><span>Expenses</span><strong>{money(expenses)}</strong><small>Money out</small></div>
    </div>
  </section>
}

export function SpendingChart({ records }: { records: Transaction[] }) {
  const items = spending(records)
  const { expenses } = totals(records)
  let offset = 0
  const segments = items.map(item => {
    const start = offset
    offset += item.percentage
    return item.colour + ' ' + start + '% ' + offset + '%'
  })
  const gradient = items.length ? 'conic-gradient(' + segments.join(', ') + ')' : undefined
  return <section className="card panel spending-panel">
    <header className="panel-heading"><h2>Spending breakdown</h2><p>Where your money went</p></header>
    <div className="chart-layout">
      <div className="donut" style={{ backgroundImage: gradient }} aria-hidden="true">
        <div className="donut-centre"><span>Total spent</span><strong>{money(expenses)}</strong></div>
      </div>
      {items.length ? <ul className="chart-legend" aria-label={'Total spent ' + money(expenses)}>
        {items.map(item => <li key={item.category}>
          <i style={{ background: item.colour }} /><span>{item.category}</span><strong>{item.percentage.toFixed(1).replace(/\.0$/, '')}%</strong>
        </li>)}
      </ul> : <p className="muted" role="status">No expenses in this period.</p>}
    </div>
  </section>
}

export function GoalCard({ goal, balance, today, onEdit }: { goal: Goal | null; balance: number; today: string; onEdit: () => void }) {
  const progress = goal && goalProgress(goal, balance, today)
  const percent = progress ? Math.floor(progress.percentage) : 0
  return <section className="card panel goal-panel">
    <header className="panel-heading goal-heading">
      <div className="goal-icon"><GoalIcon size={22} /></div>
      <div><h2>Savings goal</h2><p>Based on current balance</p></div>
      <button className="icon-button edit-goal" aria-label={goal ? 'Edit savings goal' : 'Set savings goal'} onClick={onEdit}><Pencil size={17} /></button>
    </header>
    {goal && progress ? <>
      <div className="goal-body">
        <h3>{goal.name}</h3>
        <span className="due">Due {displayDate(goal.date, true)}</span>
        <div className="goal-amount"><strong>{money(balance)}</strong><span> / {money(goal.target)}</span></div>
        <progress aria-label="Savings progress" max={100} value={progress.percentage} />
        <div className="progress-label"><span>{percent}% saved</span><span>{progress.reached ? 'Target reached' : money(progress.remaining) + ' to go'}</span></div>
      </div>
      <div className={'goal-alert' + (progress.overdue ? ' overdue' : '')}>
        {progress.reached ? <BadgeCheck size={19} /> : <Lightbulb size={19} />}
        <span>{progress.reached ? 'You reached your savings goal.' : progress.overdue
          ? 'Target date passed. Update the date to set a new daily amount.'
          : <>Save <strong>{money(progress.daily!)}/day</strong> {progress.days === 0 ? 'to reach your goal today.' : 'to reach your goal on time.'}</>}</span>
      </div>
    </> : <div className="goal-empty"><p>Set an amount and a target date to see your progress and daily savings amount.</p><button className="button secondary" onClick={onEdit}>Set a goal</button></div>}
  </section>
}

export function Planning({ ledger, monthRecords, today, onBudget }: {
  ledger: Ledger; monthRecords: Transaction[]; today: string; onBudget: () => void
}) {
  const expenses = totals(monthRecords).expenses
  const { balance } = totals(ledger.records)
  const largest = spending(monthRecords)[0]
  const streak = noSpendStreak(ledger.records, today)
  const progress = ledger.goal && goalProgress(ledger.goal, balance, today)
  let tip = 'Log a few expenses to see which category uses the biggest share of your money.'
  if (largest) tip = largest.category + ' is ' + largest.percentage.toFixed(1) + '% of spending this month. Check its latest entries for one purchase you could skip next time.'
  if (ledger.budget && expenses > ledger.budget) tip = 'You’re ' + money(expenses - ledger.budget) + ' over your monthly budget. Check ' + largest.category.toLowerCase() + ' for your largest opportunity to cut back.'
  if (balance < 0) tip = 'Your balance is ' + money(-balance) + ' below zero. Review recent expenses before planning your next purchase.'
  return <section className="planning-grid" aria-label="Budget and insights">
    <article className="card panel">
      <header className="small-card-heading"><WalletCards size={20} /><h2>Monthly budget</h2><button className="icon-button" aria-label={ledger.budget ? 'Edit monthly budget' : 'Set monthly budget'} onClick={onBudget}><Pencil size={17} /></button></header>
      {ledger.budget ? <>
        <p className="small-stat">{money(expenses)} <span>/ {money(ledger.budget)}</span></p>
        <progress aria-label="Monthly budget used" className={expenses > ledger.budget ? 'over-budget' : ''} max={ledger.budget} value={Math.min(expenses, ledger.budget)} />
        <p className="muted">{expenses > ledger.budget ? money(expenses - ledger.budget) + ' over budget' : money(ledger.budget - expenses) + ' left this month'}</p>
      </> : <p className="muted">Set a spending limit for the month.</p>}
    </article>
    <article className="card panel">
      <header className="small-card-heading"><Flame size={20} /><h2>No-spend streak</h2></header>
      <p className="small-stat">{streak} <span>{streak === 1 ? 'day' : 'days'}</span></p>
      <p className="muted">Consecutive days without a logged expense, including today.</p>
    </article>
    <article className="card panel milestones">
      <header className="small-card-heading"><BadgeCheck size={20} /><h2>Savings milestones</h2></header>
      {progress ? <ul>{[25, 50, 75, 100].map(mark => <li key={mark} className={progress.percentage >= mark ? 'reached' : ''}>
        {mark}%<span className="sr-only">{progress.percentage >= mark ? ' reached' : ' pending'}</span>
      </li>)}</ul> : <p className="muted">Set a goal to see your milestones.</p>}
    </article>
    <article className="card panel coach">
      <header className="small-card-heading"><Lightbulb size={20} /><h2>Money coach</h2><span>Rule-based</span></header>
      <p>{tip}</p>
    </article>
  </section>
}
