import { useState } from 'react'
import { ArrowRight, CircleCheck, Flag, Lightbulb, Plus, TriangleAlert } from 'lucide-react'
import { categories, coachInsights, displayDate, goalProgress, milestones, money, monthLabel, periodRecords, shiftDay, totals } from './finance'
import type { Goal, Insight, Kind, Ledger, Transaction } from './finance'
import { CategoryBars, PaceChart } from './Charts'
import { NumberTicker } from './vyrn/ui/number-ticker'
import { SegmentedControl } from './vyrn/ui/segmented-control'
import { CategoryIcon, TransactionRow } from './ui'

type Period = 'month' | 'week' | 'all'
const periodItems = [{ value: 'month', label: 'Month' }, { value: 'week', label: '7 days' }, { value: 'all', label: 'All time' }]

export function Balance({ value }: { value: number }) {
  // NumberTicker rolls whole rupees; paise are shown statically so the amount is always exact.
  const negative = value < 0
  const rupees = Math.floor(Math.abs(value) / 100)
  const paise = Math.abs(value) % 100
  return <span className="balance-figure" aria-label={money(value)}>
    <span aria-hidden="true">{negative ? '−' : ''}₹</span>
    <NumberTicker aria-hidden="true" value={rupees} locale="en-IN" format={{ maximumFractionDigits: 0 }} trigger="mount" />
    {paise ? <span aria-hidden="true" className="balance-paise">.{String(paise).padStart(2, '0')}</span> : null}
  </span>
}

export function GoalPanel({ goal, balance, today, onEdit, detailed = false }: { goal: Goal | null; balance: number; today: string; onEdit: () => void; detailed?: boolean }) {
  if (!goal) return <section className="goal goal-empty" aria-labelledby="goal-heading">
    <p className="eyebrow light">Savings goal</p>
    <h2 id="goal-heading">Give your savings a purpose</h2>
    <p>Pick something you want, a price and a date. Sanchay tells you exactly how much to put aside each day.</p>
    <button type="button" className="goal-button" onClick={onEdit}><Flag size={16} aria-hidden="true" />Set a savings goal</button>
  </section>
  const progress = goalProgress(goal, balance, today)
  const stops = milestones(goal, balance)
  const next = stops.find(stop => !stop.reached)
  return <section className="goal" aria-labelledby="goal-heading">
    <div className="goal-top">
      <p className="eyebrow light">Saving for</p>
      <button type="button" className="goal-edit" onClick={onEdit} aria-label="Edit savings goal">Edit</button>
    </div>
    <h2 id="goal-heading">{goal.name}</h2>
    <p className="goal-amounts"><strong>{money(Math.max(0, balance))}</strong> of {money(goal.target)}</p>
    <div className="goal-track" role="progressbar" aria-label="Savings goal progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(progress.percentage)} aria-valuetext={`${Math.floor(progress.percentage)}% saved`}>
      <div className="goal-fill" style={{ width: `${progress.percentage}%` }} />
      {stops.slice(0, 3).map(stop => <span key={stop.mark} className={'goal-tick' + (stop.reached ? ' reached' : '')} style={{ left: `${stop.mark}%` }} />)}
    </div>
    <div className="goal-legend"><span>{Math.floor(progress.percentage)}% saved</span><span>{progress.reached ? 'Target reached' : money(progress.remaining) + ' to go'}</span></div>
    <div className={'goal-callout' + (progress.overdue ? ' overdue' : '')}>
      {progress.reached ? <>
        <CircleCheck size={18} aria-hidden="true" /><p><strong>You reached your savings goal.</strong> Time to choose the next one.</p>
      </> : progress.overdue ? <>
        <TriangleAlert size={18} aria-hidden="true" /><p><strong>Target date passed</strong> on {displayDate(goal.date, true)}. Pick a new date to get a fresh daily amount.</p>
      </> : <>
        <p className="daily"><span className="daily-figure">{money(Math.ceil(progress.daily! / 100) * 100)}</span><span>a day</span></p>
        <p>{progress.days === 0 ? 'is still needed today, the target date.' : <>for {progress.days} {progress.days === 1 ? 'day' : 'days'} reaches it by <strong>{displayDate(goal.date, true)}</strong>. That's about {money(Math.min(Math.ceil(progress.remaining / 100) * 100, Math.ceil(progress.daily! / 100) * 700))} a week.</>}</p>
      </>}
    </div>
    {detailed && <ol className="milestones" aria-label="Savings milestones">
      {stops.map(stop => <li key={stop.mark} className={stop.reached ? 'reached' : stop === next ? 'next' : ''}>
        <span className="milestone-mark">{stop.mark}%</span>
        <span className="milestone-amount">{money(stop.amount)}</span>
        <span className="milestone-state">{stop.reached ? 'Reached' : stop === next ? money(stop.toGo) + ' away' : 'Ahead'}</span>
      </li>)}
    </ol>}
  </section>
}

const toneIcon = { good: CircleCheck, warn: TriangleAlert, alert: TriangleAlert, info: Lightbulb }
export function InsightList({ insights }: { insights: Insight[] }) {
  return <ol className="insights">
    {insights.map(insight => {
      const Icon = toneIcon[insight.tone]
      return <li key={insight.id} className={'insight ' + insight.tone}>
        <Icon size={18} aria-hidden="true" />
        <div><h3>{insight.title}</h3><p>{insight.body}</p></div>
        <span className="sr-only">{insight.tone === 'good' ? 'Positive' : insight.tone === 'info' ? 'Tip' : 'Needs attention'}</span>
      </li>
    })}
  </ol>
}

export function Home({ ledger, today, demo, onAdd, onOpen, onGoal, navigate }: {
  ledger: Ledger
  today: string
  demo: boolean
  onAdd: (preset?: { kind: Kind; category?: string }) => void
  onOpen: (record: Transaction) => void
  onGoal: () => void
  navigate: (page: 'history' | 'coach' | 'plan') => void
}) {
  const [period, setPeriod] = useState<Period>('month')
  const { balance } = totals(ledger.records)
  const month = totals(periodRecords(ledger.records, today, 'month'))
  const scope = periodRecords(ledger.records, today, period)
  const recent = [...ledger.records].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? 0) - (a.createdAt ?? 0)).slice(0, 6)
  const insights = coachInsights(ledger, today)
  const savedRate = month.income > 0 ? Math.round(month.balance / month.income * 100) : null
  const periodNote = period === 'month' ? monthLabel(today.slice(0, 7), true) : period === 'week' ? displayDate(shiftDay(today, -6)) + ' – ' + displayDate(today) : 'Since your first entry'

  if (!ledger.records.length && !demo) return <div className="page">
    <section className="welcome">
      <p className="eyebrow">Your ledger is empty</p>
      <h1>Every rupee you save starts with one you notice.</h1>
      <p className="lede">Log your pocket money and what you spend. Sanchay turns it into a plan you can follow.</p>
      <ol className="steps">
        <li><span>1</span><div><strong>Add your pocket money</strong><p>Start with what you have right now.</p></div><button type="button" className="btn-primary" onClick={() => onAdd({ kind: 'income', category: 'Allowance' })}><Plus size={16} aria-hidden="true" />Add income</button></li>
        <li><span>2</span><div><strong>Set a savings goal</strong><p>A bicycle, a course, a trip: give it a price and a date.</p></div><button type="button" className="btn-quiet" onClick={onGoal}>Set goal</button></li>
        <li><span>3</span><div><strong>Log what you spend</strong><p>Tap the + button whenever money leaves your pocket.</p></div><button type="button" className="btn-quiet" onClick={() => onAdd()}>Add expense</button></li>
      </ol>
    </section>
    <GoalPanel goal={ledger.goal} balance={balance} today={today} onEdit={onGoal} />
  </div>

  return <div className="page">
    <h1 className="sr-only">Overview</h1>
    <div className="hero">
      <section className="balance" aria-labelledby="balance-label">
        <p className="eyebrow" id="balance-label">Balance</p>
        <Balance value={balance} />
        <dl className="flow">
          <div><dt>In this month</dt><dd className="in">+{money(month.income)}</dd></div>
          <div><dt>Out this month</dt><dd className="out">−{money(month.expenses)}</dd></div>
          <div><dt>Kept</dt><dd>{savedRate === null ? '—' : savedRate + '%'}</dd></div>
        </dl>
        <div className="quick" aria-label="Quick log">
          <p className="eyebrow">Quick log</p>
          <div className="quick-row">
            {categories.expense.slice(0, 5).map(category => <button key={category} type="button" className="quick-chip" onClick={() => onAdd({ kind: 'expense', category })}>
              <CategoryIcon category={category} size={16} /><span>{category}</span>
            </button>)}
            <button type="button" className="quick-chip income" onClick={() => onAdd({ kind: 'income', category: 'Allowance' })}><CategoryIcon category="Allowance" size={16} /><span>Pocket money</span></button>
          </div>
        </div>
      </section>
      <GoalPanel goal={ledger.goal} balance={balance} today={today} onEdit={onGoal} />
    </div>

    <div className="grid-2">
      <section className="section" aria-labelledby="pace-heading">
        <header className="section-head">
          <div><h2 id="pace-heading">Spending pace</h2><p>{monthLabel(today.slice(0, 7), true)}, day by day</p></div>
        </header>
        <PaceChart records={ledger.records} today={today} budget={ledger.budget} />
      </section>
      <section className="section" aria-labelledby="where-heading">
        <header className="section-head">
          <div><h2 id="where-heading">Where it went</h2><p>{periodNote} · {money(totals(scope).expenses)}</p></div>
          <SegmentedControl label="Breakdown period" size="sm" items={periodItems} value={period} onValueChange={value => setPeriod(value as Period)} />
        </header>
        <CategoryBars records={scope} budgets={ledger.categoryBudgets} showLimits={period === 'month'} />
      </section>
    </div>

    <div className="grid-2">
      <section className="section" aria-labelledby="coach-heading">
        <header className="section-head">
          <div><h2 id="coach-heading">Money coach</h2><p>Worked out from your own entries</p></div>
          <button type="button" className="link" onClick={() => navigate('coach')}>All insights <ArrowRight size={15} aria-hidden="true" /></button>
        </header>
        <InsightList insights={insights.slice(0, 3)} />
      </section>
      <section className="section" aria-labelledby="recent-heading">
        <header className="section-head">
          <div><h2 id="recent-heading">Recent entries</h2><p>Tap one to edit or delete</p></div>
          <button type="button" className="link" onClick={() => navigate('history')}>History <ArrowRight size={15} aria-hidden="true" /></button>
        </header>
        {recent.length ? <ul className="tx-list">{recent.map(record => <TransactionRow key={record.id} record={record} today={today} onOpen={onOpen} />)}</ul>
          : <p className="empty-note">No entries yet.</p>}
      </section>
    </div>
  </div>
}
