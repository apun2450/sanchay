import { useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowRight, Plus } from 'lucide-react'
import { approx, byNewest, coachInsights, displayDate, goalProgress, milestones, money, monthLabel, monthPace, periodRecords, runningBalances, shiftDay, totals } from './finance'
import type { Goal, Insight, Kind, Ledger, Transaction } from './finance'
import { CategoryBars, PaceChart } from './Charts'
import { NumberTicker } from './vyrn/ui/number-ticker'
import { SegmentedControl } from './vyrn/ui/segmented-control'
import { CategoryIcon, Passbook } from './ui'

type Period = 'month' | 'week' | 'all'
const periodItems = [{ value: 'month', label: 'Month' }, { value: 'week', label: '7 days' }, { value: 'all', label: 'All' }]

export function Balance({ value }: { value: number }) {
  // NumberTicker rolls whole rupees; paise are shown statically so the amount is always exact.
  const rupees = Math.floor(Math.abs(value) / 100)
  const paise = Math.abs(value) % 100
  return <span className={'balance-figure' + (value < 0 ? ' negative' : '')} role="text" aria-label={money(value)}>
    <span aria-hidden="true" className="balance-sign">{value < 0 ? '−' : ''}₹</span>
    <NumberTicker aria-hidden="true" value={rupees} locale="en-IN" format={{ maximumFractionDigits: 0 }} trigger="mount" />
    {paise ? <span aria-hidden="true" className="balance-paise">.{String(paise).padStart(2, '0')}</span> : null}
  </span>
}

/** Rounded up to the next whole rupee: saving this much is always enough. */
const ceilRupee = (paise: number) => Math.ceil(paise / 100) * 100

/** The goal as a savings bond: a measuring scale with milestone stamps and the daily amount. */
export function GoalPanel({ goal, balance, today, onEdit, detailed = false }: { goal: Goal | null; balance: number; today: string; onEdit: () => void; detailed?: boolean }) {
  if (!goal) return <section className="bond bond-empty" aria-labelledby="goal-heading">
    <p className="kicker">Savings goal</p>
    <h2 id="goal-heading">Give your savings a purpose.</h2>
    <p className="bond-copy">Name something you want, its price and a date. Sanchay works out exactly how much to put aside each day.</p>
    <button type="button" className="btn on-dark" onClick={onEdit}>Set a savings goal</button>
  </section>
  const progress = goalProgress(goal, balance, today)
  const stops = milestones(goal, balance)
  const next = stops.find(stop => !stop.reached)
  const percent = Math.floor(progress.percentage)
  const daily = progress.daily === null ? null : ceilRupee(progress.daily)
  return <section className="bond" aria-labelledby="goal-heading">
    <div className="bond-head">
      <p className="kicker">Saving for</p>
      <button type="button" className="bond-edit" onClick={onEdit} aria-label="Edit savings goal">Edit</button>
    </div>
    <h2 id="goal-heading">{goal.name}</h2>
    <p className="bond-figure"><strong>{money(Math.max(0, balance))}</strong> <span>of {money(goal.target)}</span></p>

    <div className="scale" role="progressbar" aria-label="Savings goal progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={`${percent}% saved, ${progress.reached ? 'target reached' : money(progress.remaining) + ' to go'}`}>
      <div className="scale-ticks" aria-hidden="true">{Array.from({ length: 21 }, (_, i) => <i key={i} className={i % 5 === 0 ? 'major' : ''} />)}</div>
      <div className="scale-bar" aria-hidden="true"><div style={{ width: `${progress.percentage}%` }} /></div>
      <div className="scale-marker" aria-hidden="true" style={{ left: `${progress.percentage}%` }}><span>{percent}%</span></div>
    </div>
    <div className="scale-labels" aria-hidden="true"><span>₹0</span><span>{money(goal.target)}</span></div>

    <div className={'bond-daily' + (progress.overdue ? ' overdue' : '')} role="status">
      {progress.reached ? <p><strong>Goal reached.</strong> Your balance covers {goal.name}. Time to choose the next one.</p>
        : progress.overdue ? <p><strong>The date passed</strong> on {displayDate(goal.date, true)} with {money(progress.remaining)} still to go. Choose a new date for a fresh daily amount.</p>
        : <>
          <p className="daily"><span className="daily-figure">{money(daily!)}</span><span className="daily-unit">a day</span></p>
          <p className="daily-copy">{progress.days === 0
            ? <>is still needed <strong>today</strong>, the target date.</>
            : <>for {progress.days} {progress.days === 1 ? 'day' : 'days'} gets you there by <strong className="nowrap">{displayDate(goal.date, true)}</strong>. About <span className="nowrap">{money(Math.min(ceilRupee(progress.remaining), daily! * 7))} a week</span>.</>}</p>
        </>}
    </div>

    {detailed && <ol className="stops" aria-label="Savings milestones">
      {stops.map(stop => <li key={stop.mark} className={stop.reached ? 'reached' : stop === next ? 'next' : ''}>
        <span className="stop-mark">{stop.mark}%</span>
        <span className="stop-amount">{money(stop.amount)}</span>
        {stop.reached ? <span className="stamp">Reached</span> : <span className="stop-state">{stop === next ? money(stop.toGo) + ' to go' : 'Ahead'}</span>}
      </li>)}
    </ol>}
  </section>
}

const marks: Record<Insight['tone'], [string, string]> = { alert: ['!', 'Needs attention'], warn: ['!', 'Watch'], good: ['✓', 'Going well'], info: ['→', 'Tip'] }
export function Notes({ insights }: { insights: Insight[] }) {
  return <ol className="notes">
    {insights.map(insight => <li key={insight.id} className={'note ' + insight.tone}>
      <span className="note-mark" aria-hidden="true">{marks[insight.tone][0]}</span>
      <div>
        <p className="note-tag">{marks[insight.tone][1]}</p>
        <h3>{insight.title}</h3>
        <p>{insight.body}</p>
      </div>
    </li>)}
  </ol>
}

function In({ children }: { children: ReactNode }) { return <span className="fig in">{children}</span> }
function Out({ children }: { children: ReactNode }) { return <span className="fig out">{children}</span> }

/** The month in one or two plain sentences. */
function Summary({ ledger, today }: { ledger: Ledger; today: string }) {
  const month = totals(periodRecords(ledger.records, today, 'month'))
  const pace = monthPace(ledger.records, today, ledger.budget)
  const end = displayDate(today.slice(0, 8) + String(pace.length).padStart(2, '0'))
  if (!month.income && !month.expenses) return <p className="lead-copy">Nothing logged yet this month. Add what you receive and spend, and this page will explain where it went.</p>
  const kept = month.income > 0 ? Math.round(month.balance / month.income * 100) : null
  let budget: ReactNode = null
  if (ledger.budget !== null) {
    if (pace.spent > ledger.budget) budget = <> You are <Out>{money(pace.spent - ledger.budget)}</Out> over your {money(ledger.budget)} budget.</>
    else if (pace.elapsed >= 3 && pace.projected > ledger.budget) budget = <> At this pace you’ll spend about <Out>{approx(pace.projected)}</Out> by {end}, {approx(pace.projected - ledger.budget)} over budget.</>
    else if (pace.elapsed >= 3) budget = <> At this pace you’ll finish about <In>{approx(ledger.budget - pace.projected)}</In> under your {money(ledger.budget)} budget.</>
  }
  return <p className="lead-copy">
    This month <In>{money(month.income)}</In> came in and <Out>{money(month.expenses)}</Out> went out
    {kept === null ? '.' : kept >= 0 ? <>, so you kept <strong>{kept}%</strong> of it.</> : <>, which is more than you received.</>}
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
  const scope = periodRecords(ledger.records, today, period)
  const recent = [...ledger.records].sort(byNewest).slice(0, 7)
  const balances = runningBalances(ledger.records)
  const insights = coachInsights(ledger, today)
  const periodNote = period === 'month' ? monthLabel(today.slice(0, 7), true) : period === 'week' ? displayDate(shiftDay(today, -6)) + ' – ' + displayDate(today) : 'All entries'

  if (!ledger.records.length && !demo) return <div className="home">
    <div className="col-main">
      <section className="lead welcome">
        <p className="kicker">A fresh passbook</p>
        <h1>Every rupee you save starts with one you notice.</h1>
        <p className="lead-copy">Log your pocket money and what you spend. Sanchay turns it into a plan you can follow, privately, on this device.</p>
        <ol className="steps">
          <li><span className="step-no">1</span><div><strong>Add the money you have now</strong><p>Pocket money, gifts or earnings.</p></div><button type="button" className="btn ink" onClick={() => onAdd({ kind: 'income', category: 'Allowance' })}><Plus size={16} aria-hidden="true" />Add income</button></li>
          <li><span className="step-no">2</span><div><strong>Set a savings goal</strong><p>A bicycle, a course, a trip: a price and a date.</p></div><button type="button" className="btn" onClick={onGoal}>Set goal</button></li>
          <li><span className="step-no">3</span><div><strong>Log what you spend</strong><p>Use + New entry, or press N on a keyboard.</p></div><button type="button" className="btn" onClick={() => onAdd()}>Add expense</button></li>
        </ol>
      </section>
    </div>
    <aside className="col-side"><GoalPanel goal={ledger.goal} balance={balance} today={today} onEdit={onGoal} /></aside>
  </div>

  return <div className="home">
    <div className="col-main">
      <section className="lead" aria-labelledby="lead-heading">
        <p className="kicker" id="lead-heading">Statement · {monthLabel(today.slice(0, 7), true)}</p>
        <h1 className="sr-only">Overview</h1>
        <div className="lead-balance"><span className="lead-label">In hand</span><Balance value={balance} /></div>
        <Summary ledger={ledger} today={today} />
      </section>

      <section className="quicklog" aria-labelledby="quick-heading">
        <h2 id="quick-heading" className="kicker">Log quickly</h2>
        <div className="quick-row">
          {(['Food & drinks', 'Transport', 'Shopping', 'Entertainment'] as const).map(category => <button key={category} type="button" className="quick" onClick={() => onAdd({ kind: 'expense', category })}>
            <CategoryIcon category={category} size={15} /><span>{category}</span>
          </button>)}
          <button type="button" className="quick income" onClick={() => onAdd({ kind: 'income', category: 'Allowance' })}><CategoryIcon category="Allowance" size={15} /><span>Pocket money</span></button>
        </div>
      </section>

      <section className="block block-pace" aria-labelledby="pace-heading">
        <header className="block-head"><h2 id="pace-heading">Spending pace</h2><p>{monthLabel(today.slice(0, 7), true)}, running total by day</p></header>
        <PaceChart records={ledger.records} today={today} budget={ledger.budget} />
      </section>

      <section className="block block-where" aria-labelledby="where-heading">
        <header className="block-head">
          <div><h2 id="where-heading">Where it went</h2><p>{periodNote} · {money(totals(scope).expenses)} spent</p></div>
          <SegmentedControl label="Breakdown period" size="sm" items={periodItems} value={period} onValueChange={value => setPeriod(value as Period)} />
        </header>
        <CategoryBars records={scope} budgets={ledger.categoryBudgets} showLimits={period === 'month'} />
      </section>

      <section className="block block-recent" aria-labelledby="recent-heading">
        <header className="block-head">
          <div><h2 id="recent-heading">Passbook</h2><p>Latest entries · select one to edit or delete</p></div>
          <button type="button" className="link" onClick={() => navigate('history')}>Full passbook <ArrowRight size={14} aria-hidden="true" /></button>
        </header>
        {recent.length ? <Passbook records={recent} balances={balances} today={today} onOpen={onOpen} caption="Latest entries" /> : <p className="quiet">No entries yet.</p>}
      </section>
    </div>

    <aside className="col-side">
      <GoalPanel goal={ledger.goal} balance={balance} today={today} onEdit={onGoal} />
      <section className="block block-notes" aria-labelledby="coach-heading">
        <header className="block-head">
          <div><h2 id="coach-heading">Coach’s notes</h2><p>Worked out from your own entries</p></div>
        </header>
        <Notes insights={insights.slice(0, 3)} />
        {insights.length > 3 && <button type="button" className="link" onClick={() => navigate('coach')}>{insights.length - 3} more {insights.length - 3 === 1 ? 'note' : 'notes'} <ArrowRight size={14} aria-hidden="true" /></button>}
      </section>
    </aside>
  </div>
}
