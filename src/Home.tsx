import { useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronRight, CircleAlert, CircleCheck, Lightbulb, Plus, TriangleAlert } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { approx, byNewest, coachInsights, displayDate, goalProgress, milestones, money, monthLabel, monthPace, periodRecords, runningBalances, shiftDay, totals } from './finance'
import type { Goal, Insight, Kind, Ledger, Transaction } from './finance'
import { CategoryBars, PaceChart } from './Charts'
import { SegmentedControl } from './vyrn/ui/segmented-control'
import { CategoryIcon, TransactionList } from './ui'

type Period = 'month' | 'week' | 'all'
const periodItems = [{ value: 'month', label: 'Month' }, { value: 'week', label: '7 days' }, { value: 'all', label: 'All' }]

export function Balance({ value }: { value: number }) {
  const rupees = Math.floor(Math.abs(value) / 100)
  const paise = Math.abs(value) % 100
  return <span className={'balance-figure' + (value < 0 ? ' negative' : '')} role="text" aria-label={money(value)}>
    <span aria-hidden="true">{value < 0 ? '−' : ''}₹{rupees.toLocaleString('en-IN')}</span>
    {paise ? <span aria-hidden="true" className="balance-paise">.{String(paise).padStart(2, '0')}</span> : null}
  </span>
}

/** Rounded up to the next whole rupee: saving this much is always enough. */
const ceilRupee = (paise: number) => Math.ceil(paise / 100) * 100

export function GoalPanel({ goal, balance, today, onEdit, detailed = false }: { goal: Goal | null; balance: number; today: string; onEdit: () => void; detailed?: boolean }) {
  if (!goal) return <section className="card goal goal-empty" aria-labelledby="goal-heading">
    <h2 id="goal-heading">Savings goal</h2>
    <p>Pick something you want, its price and a date. Sanchay works out how much to put aside each day.</p>
    <button type="button" className="btn primary" onClick={onEdit}>Set a savings goal</button>
  </section>
  const progress = goalProgress(goal, balance, today)
  const stops = milestones(goal, balance)
  const next = stops.find(stop => !stop.reached)
  const percent = Math.floor(progress.percentage)
  const daily = progress.daily === null ? null : ceilRupee(progress.daily)
  return <section className="card goal" aria-labelledby="goal-heading">
    <div className="goal-head">
      <div>
        <p className="goal-label">Saving for</p>
        <h2 id="goal-heading">{goal.name}</h2>
      </div>
      <button type="button" className="goal-edit" onClick={onEdit} aria-label="Edit savings goal">Edit</button>
    </div>
    <p className="goal-figure"><strong>{money(Math.max(0, balance))}</strong><span>of {money(goal.target)}</span></p>
    <div className="goal-bar" role="progressbar" aria-label="Savings goal progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={`${percent}% saved, ${progress.reached ? 'target reached' : money(progress.remaining) + ' to go'}`}>
      <div style={{ width: `${progress.percentage}%` }} />
    </div>
    <p className="goal-bar-labels" aria-hidden="true"><span>{percent}% saved</span><span>{progress.reached ? 'Target reached' : money(progress.remaining) + ' to go'}</span></p>

    <div className={'goal-daily' + (progress.overdue ? ' overdue' : '')} role="status">
      {progress.reached ? <p><strong>Goal reached.</strong> Your balance covers {goal.name}. Time to pick the next one.</p>
        : progress.overdue ? <p><strong>The date has passed</strong> ({displayDate(goal.date, true)}) with {money(progress.remaining)} still to go. Pick a new date to get a new daily amount.</p>
        : <>
          <p className="daily"><span className="daily-figure">{money(daily!)}</span><span className="daily-unit">a day</span></p>
          <p>{progress.days === 0
            ? <>is still needed <strong>today</strong>, the target date.</>
            : <>for {progress.days} {progress.days === 1 ? 'day' : 'days'} gets you there by <strong className="nowrap">{displayDate(goal.date, true)}</strong>. That’s about <span className="nowrap">{money(Math.min(ceilRupee(progress.remaining), daily! * 7))} a week</span>.</>}</p>
        </>}
    </div>

    {detailed && <ol className="stops" aria-label="Savings milestones">
      {stops.map(stop => <li key={stop.mark} className={stop.reached ? 'reached' : stop === next ? 'next' : ''}>
        <CircleCheck size={20} aria-hidden="true" />
        <span className="stop-mark">{stop.mark}%</span>
        <span className="stop-amount">{money(stop.amount)}</span>
        <span className="stop-state">{stop.reached ? 'Reached' : `${money(stop.toGo)} to go`}</span>
      </li>)}
    </ol>}
  </section>
}

const tones: Record<Insight['tone'], [LucideIcon, string]> = {
  alert: [TriangleAlert, 'Needs attention'],
  warn: [CircleAlert, 'Worth watching'],
  good: [CircleCheck, 'Going well'],
  info: [Lightbulb, 'Tip'],
}
export function Notes({ insights }: { insights: Insight[] }) {
  return <ol className="notes">
    {insights.map(insight => {
      const [Icon, label] = tones[insight.tone]
      return <li key={insight.id} className={'note ' + insight.tone}>
        <Icon size={20} aria-hidden="true" />
        <div>
          <span className="sr-only">{label}: </span>
          <h3>{insight.title}</h3>
          <p>{insight.body}</p>
        </div>
      </li>
    })}
  </ol>
}

function In({ children }: { children: ReactNode }) { return <span className="fig in">{children}</span> }
function Out({ children, over = false }: { children: ReactNode; over?: boolean }) { return <span className={'fig ' + (over ? 'over' : 'out')}>{children}</span> }

/** The month in one or two plain sentences. */
function Summary({ ledger, today }: { ledger: Ledger; today: string }) {
  const month = totals(periodRecords(ledger.records, today, 'month'))
  const pace = monthPace(ledger.records, today, ledger.budget)
  const end = displayDate(today.slice(0, 8) + String(pace.length).padStart(2, '0'))
  if (!month.income && !month.expenses) return <p className="lead-copy">Nothing logged yet this month. Add what you get and what you spend, and this page will show where it went.</p>
  const kept = month.income > 0 ? Math.round(month.balance / month.income * 100) : null
  let budget: ReactNode = null
  if (ledger.budget !== null) {
    if (pace.spent > ledger.budget) budget = <> You are <Out over>{money(pace.spent - ledger.budget)}</Out> over your {money(ledger.budget)} budget.</>
    else if (pace.elapsed >= 3 && pace.projected > ledger.budget) budget = <> At this rate you’ll spend about {approx(pace.projected)} by {end}, which is <strong>{approx(pace.projected - ledger.budget)} more than your budget</strong>.</>
    else if (pace.elapsed >= 3) budget = <> At this rate you’ll finish about <In>{approx(ledger.budget - pace.projected)}</In> under your {money(ledger.budget)} budget.</>
  }
  return <p className="lead-copy">
    {kept === null ? 'No money has come in yet this month.' : kept >= 0 ? <>You kept <strong>{kept}%</strong> of what came in this month.</> : <>You have spent more than you received this month.</>}
    {budget}
  </p>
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
  const recent = [...ledger.records].sort(byNewest).slice(0, 6)
  const balances = runningBalances(ledger.records)
  const insights = coachInsights(ledger, today)
  const monthName = monthLabel(today.slice(0, 7), true)
  const periodNote = period === 'month' ? monthName : period === 'week' ? displayDate(shiftDay(today, -6)) + ' to ' + displayDate(today) : 'All time'

  if (!ledger.records.length && !demo) return <div className="home">
    <div className="col-main">
      <section className="card welcome">
        <h1>Start your ledger</h1>
        <p>Log your pocket money and what you spend. Sanchay keeps it on this device and turns it into a plan.</p>
        <ol className="steps">
          <li><span className="step-no">1</span><div><strong>Add the money you have now</strong><p>Pocket money, gifts or earnings.</p></div><button type="button" className="btn primary" onClick={() => onAdd({ kind: 'income', category: 'Pocket money' })}><Plus size={16} aria-hidden="true" />Add income</button></li>
          <li><span className="step-no">2</span><div><strong>Set a savings goal</strong><p>A bicycle, a course or a trip, with a price and a date.</p></div><button type="button" className="btn" onClick={onGoal}>Set goal</button></li>
          <li><span className="step-no">3</span><div><strong>Log what you spend</strong><p>Tap + whenever you buy something.</p></div><button type="button" className="btn" onClick={() => onAdd()}>Add expense</button></li>
        </ol>
      </section>
    </div>
    <aside className="col-side"><GoalPanel goal={ledger.goal} balance={balance} today={today} onEdit={onGoal} /></aside>
  </div>

  return <div className="home">
    <div className="col-main">
      <section className={'card balance-card' + (balance < 0 ? ' negative' : '')} aria-labelledby="balance-heading">
        <h1 className="sr-only">Home</h1>
        <h2 className="balance-label" id="balance-heading">Balance</h2>
        <Balance value={balance} />
        <dl className="month-strip">
          <div><dt>In this month</dt><dd className="in">+{money(month.income)}</dd></div>
          <div><dt>Spent this month</dt><dd>{money(month.expenses)}</dd></div>
        </dl>
        <Summary ledger={ledger} today={today} />
      </section>

      <section className="quicklog" aria-labelledby="quick-heading">
        <h2 id="quick-heading">Quick add</h2>
        <div className="quick-row">
          {(['Food & drinks', 'Transport', 'Shopping', 'Entertainment'] as const).map(category => <button key={category} type="button" className="quick" onClick={() => onAdd({ kind: 'expense', category })}>
            <CategoryIcon category={category} size={18} /><span>{category}</span>
          </button>)}
          <button type="button" className="quick income" onClick={() => onAdd({ kind: 'income', category: 'Pocket money' })}><CategoryIcon category="Pocket money" size={18} /><span>Pocket money</span></button>
        </div>
      </section>

      <section className="card card-pace" aria-labelledby="pace-heading">
        <header className="card-head"><div><h2 id="pace-heading">Spending pace</h2><p>{monthName}, running total by day</p></div></header>
        <PaceChart records={ledger.records} today={today} budget={ledger.budget} />
      </section>

      <section className="card card-where" aria-labelledby="where-heading">
        <header className="card-head">
          <div><h2 id="where-heading">Where it went</h2><p>{periodNote}: {money(totals(scope).expenses)} spent</p></div>
          <SegmentedControl label="Breakdown period" size="sm" items={periodItems} value={period} onValueChange={value => setPeriod(value as Period)} />
        </header>
        <CategoryBars records={scope} budgets={ledger.categoryBudgets} showLimits={period === 'month'} />
      </section>

      <section className="card card-recent" aria-labelledby="recent-heading">
        <header className="card-head">
          <div><h2 id="recent-heading">Recent</h2></div>
          <button type="button" className="link" onClick={() => navigate('history')}>See all<ChevronRight size={16} aria-hidden="true" /></button>
        </header>
        {recent.length ? <TransactionList records={recent} balances={balances} today={today} onOpen={onOpen} /> : <p className="quiet">No entries yet.</p>}
      </section>
    </div>

    <aside className="col-side">
      <GoalPanel goal={ledger.goal} balance={balance} today={today} onEdit={onGoal} />
      <section className="card card-notes" aria-labelledby="coach-heading">
        <header className="card-head"><div><h2 id="coach-heading">Coach</h2><p>Based on your own entries</p></div></header>
        <Notes insights={insights.slice(0, 3)} />
        {insights.length > 3 && <button type="button" className="link more" onClick={() => navigate('coach')}>See {insights.length - 3} more<ChevronRight size={16} aria-hidden="true" /></button>}
      </section>
    </aside>
  </div>
}
