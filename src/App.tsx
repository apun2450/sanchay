import { useEffect, useState } from 'react'
import { ArrowDownLeft, ArrowRight, ArrowUpRight, CalendarDays, FlaskConical, Goal as GoalIcon, LayoutGrid, List, LockKeyhole, Pencil, Plus, RotateCcw, Search } from 'lucide-react'
import { categories, dateKey, displayDate, filtered, MAX_RECORDS, money, periodRecords, shiftDay, totals, validDate } from './finance'
import type { Filters, Ledger, Transaction } from './finance'
import { demoLedger, loadSession, saveSession } from './storage'
import type { Session } from './storage'
import { GoalCard, Planning, SpendingChart, Summary } from './Dashboard'
import { BudgetForm, GoalForm, Modal, TransactionForm } from './Forms'

const navigation = [
  { name: 'Overview', icon: LayoutGrid },
  { name: 'Transactions', icon: List },
  { name: 'Goals & budget', icon: GoalIcon },
] as const
type Page = typeof navigation[number]['name']
type Period = 'month' | 'week' | 'all'
type Popup = { kind: 'transaction'; record?: Transaction } | { kind: 'delete'; record: Transaction } | { kind: 'goal' | 'budget' | 'reset' }
const blankFilters: Filters = { category: '', from: '', to: '', query: '' }

function LedgerList({ records, onEdit }: { records: Transaction[]; onEdit: (record: Transaction) => void }) {
  if (!records.length) return <div className="empty-list"><List size={24} /><p>No transactions to show.</p></div>
  return <ul className="ledger-list">
    {records.map(record => {
      const Direction = record.kind === 'income' ? ArrowDownLeft : ArrowUpRight
      return <li key={record.id}>
        <div className={'transaction-icon ' + record.kind}><Direction size={18} /></div>
        <div className="transaction-name"><strong>{record.note || record.category}</strong><span>{record.note ? record.category : record.kind === 'income' ? 'Income' : 'Expense'}</span></div>
        <time dateTime={record.date}>{displayDate(record.date, true)}</time>
        <strong className={'transaction-amount ' + record.kind}>{record.kind === 'income' ? '+' : '−'}{money(record.paise)}</strong>
        <button className="icon-button" aria-label={'Edit ' + (record.note || record.category)} onClick={() => onEdit(record)}><Pencil size={16} /></button>
      </li>
    })}
  </ul>
}

export function App() {
  const [today, setToday] = useState(() => dateKey())
  const [initial] = useState(() => loadSession({ getItem: key => window.localStorage.getItem(key) }, today))
  const [session, setSession] = useState(initial.session)
  const [warning, setWarning] = useState(initial.warning)
  const [page, setPage] = useState<Page>('Overview')
  const [period, setPeriod] = useState<Period>('month')
  const [filters, setFilters] = useState<Filters>(blankFilters)
  const [modal, setModal] = useState<Popup | null>(null)
  const [status, setStatus] = useState('')
  const demo = session.mode === 'demo'
  const ledger = session[session.mode]
  const monthRecords = periodRecords(ledger.records, today, 'month')
  const scope = period === 'month' ? monthRecords : periodRecords(ledger.records, today, period)
  const { balance } = totals(ledger.records)

  useEffect(() => {
    const update = () => setToday(dateKey())
    const clock = window.setInterval(update, 30_000)
    window.addEventListener('focus', update)
    return () => { window.clearInterval(clock); window.removeEventListener('focus', update) }
  }, [])

  function commit(next: Session, message: string) {
    setSession(next)
    setWarning(saveSession({ setItem: (key, value) => window.localStorage.setItem(key, value) }, next) ? '' : 'Browser storage is unavailable. Changes may be lost when you close this page.')
    setStatus(message)
  }

  function commitLedger(next: Ledger, message: string) {
    commit({ ...session, [session.mode]: next }, message)
    setModal(null)
  }

  function navigate(next: Page) {
    setPage(next)
    window.scrollTo(0, 0)
  }

  function toggleDemo() {
    setFilters(blankFilters)
    commit({ ...session, mode: demo ? 'personal' : 'demo' }, demo ? 'Personal workspace opened.' : 'Fictional demo workspace opened.')
    navigate('Overview')
  }

  function edit(record: Transaction) { setModal({ kind: 'transaction', record }) }

  function saveRecord(record: Transaction) {
    const existing = ledger.records.some(item => item.id === record.id)
    if (!existing && ledger.records.length >= MAX_RECORDS) {
      setStatus('This workspace has reached its transaction limit.')
      setModal(null)
      return
    }
    const records = existing ? ledger.records.map(item => item.id === record.id ? record : item) : [record, ...ledger.records]
    commitLedger({ ...ledger, records }, existing ? 'Transaction updated.' : 'Transaction added.')
  }

  function updateFilter<K extends keyof Filters>(key: K, value: Filters[K]) { setFilters(current => ({ ...current, [key]: value })) }
  const dateError = (filters.from && !validDate(filters.from)) || (filters.to && !validDate(filters.to)) ||
    (filters.from && filters.to && filters.from > filters.to)
  const recent = filtered(ledger.records, blankFilters).slice(0, 5)
  const matches = dateError ? [] : filtered(ledger.records, filters)
  const title = page === 'Overview' ? 'Money overview' : page
  const subtitles = {
    Overview: 'Track your pocket money and savings.',
    Transactions: 'Find, add and manage your records.',
    'Goals & budget': 'Track your savings target and monthly spending limit.',
  }
  return <div className="app-shell">
    <a className="skip-link" href="#main">Skip to content</a>
    <aside className="sidebar" aria-label="MoneyWise workspace">
      <button className="brand" onClick={() => navigate('Overview')} aria-label="MoneyWise overview">
        <img width="39" height="39" src="/moneywise.svg" alt="" /><span>MoneyWise<small>Pocket money tracker</small></span>
      </button>
      <nav aria-label="Main navigation">
        {navigation.map(({ name, icon: Icon }) => <button key={name} aria-current={page === name ? 'page' : undefined}
          onClick={() => navigate(name)}><Icon size={19} /><span>{name}</span>{page === name && <i />}</button>)}
      </nav>
      <div className="sidebar-bottom">
        <button className="workspace-switch" onClick={toggleDemo}><FlaskConical size={17} />{demo ? 'Switch to my data' : 'Load fictional demo'}</button>
        <div className="sidebar-footer"><LockKeyhole size={14} /> Stored on this browser</div>
      </div>
    </aside>

    <main id="main" className="main">
      <div className="topline">
        <span className="edition">IAIB 2026</span>
        <span className="current-date"><CalendarDays size={16} /> {displayDate(today, true)}</span>
      </div>
      <header className="hero">
        <div><h1>{title}</h1><p>{subtitles[page]}</p></div>
        <button className="button primary add-button" onClick={() => setModal({ kind: 'transaction' })}><Plus size={20} /> Add transaction</button>
      </header>
      {warning && <p className="form-error storage-warning" role="alert">{warning}</p>}
      {demo && <div className="demo-banner">
        <FlaskConical size={17} />
        <span><strong>Fictional demo data</strong><span className="demo-description"> · Sample records for IAIB judging</span></span>
        <button onClick={() => setModal({ kind: 'reset' })}><RotateCcw size={14} /> Reset demo</button>
      </div>}

      {page === 'Overview' && <>
        <div className="section-toolbar">
          <div><h2>At a glance</h2><p>{period === 'month' ? new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(today)) : period === 'week' ? displayDate(shiftDay(today, -6)) + ' – ' + displayDate(today) : 'All recorded dates'}</p></div>
          <div className="segmented" aria-label="Dashboard period">
            {([['month', 'This month'], ['week', 'This week'], ['all', 'All time']] as const).map(([key, label]) =>
              <button key={key} type="button" aria-pressed={period === key} onClick={() => setPeriod(key)}>{label}</button>)}
          </div>
        </div>
        <Summary records={scope} allRecords={ledger.records} />
        <div className="analysis-grid">
          <SpendingChart records={scope} />
          <GoalCard goal={ledger.goal} balance={balance} today={today} onEdit={() => setModal({ kind: 'goal' })} />
        </div>
        <section className="card panel transactions-panel">
          <header className="panel-heading transactions-heading"><div><h2>Recent transactions</h2><p>Latest entries by date</p></div>
            <button className="text-button" onClick={() => navigate('Transactions')}>View all <ArrowRight size={16} /></button>
          </header>
          <LedgerList records={recent} onEdit={edit} />
        </section>
      </>}

      {page === 'Transactions' && <section className="card panel transactions-panel all-transactions">
        <header className="panel-heading"><h2>Transaction history</h2></header>
        <div className="filters">
          <label>Search<div className="search-input"><Search size={16} /><input type="search" placeholder="Search transactions" value={filters.query} onChange={event => updateFilter('query', event.target.value)} /></div></label>
          <div><label htmlFor="filter-category">Category</label><select id="filter-category" value={filters.category} onChange={event => updateFilter('category', event.target.value)}>
            <option value="">All categories</option>
            {Object.entries(categories).map(([kind, options]) => <optgroup key={kind} label={kind === 'income' ? 'Income' : 'Expenses'}>{options.map(category => <option key={category}>{category}</option>)}</optgroup>)}
          </select></div>
          <label>From<input type="date" value={filters.from} onChange={event => updateFilter('from', event.target.value)} /></label>
          <label>To<input type="date" value={filters.to} onChange={event => updateFilter('to', event.target.value)} /></label>
        </div>
        <div className="filter-summary"><span aria-live="polite">{matches.length} {matches.length === 1 ? 'transaction' : 'transactions'}</span>
          <button className="text-button" onClick={() => setFilters(blankFilters)}>Clear filters</button></div>
        {dateError ? <p className="form-error" role="alert">Enter valid dates with the start on or before the end.</p> : <LedgerList records={matches} onEdit={edit} />}
      </section>}

      {page === 'Goals & budget' && <div className="goals-view">
        <GoalCard goal={ledger.goal} balance={balance} today={today} onEdit={() => setModal({ kind: 'goal' })} />
        <Planning ledger={ledger} monthRecords={monthRecords} today={today} onBudget={() => setModal({ kind: 'budget' })} />
      </div>}

      <div className="sr-only" role="status">{status}</div>
      {modal?.kind === 'transaction' && <Modal title={modal.record ? 'Edit transaction' : 'Add transaction'} onClose={() => setModal(null)}>
        <TransactionForm today={today} record={modal.record} onSave={saveRecord} onDelete={() => modal.record && setModal({ kind: 'delete', record: modal.record })} />
      </Modal>}
      {modal?.kind === 'delete' && <Modal title="Delete transaction?" onClose={() => setModal(null)}>
        <p className="muted">Remove the {money(modal.record.paise)} {modal.record.category} record from {displayDate(modal.record.date, true)}?</p>
        <div className="modal-actions">
          <button className="button secondary" onClick={() => edit(modal.record)}>Cancel</button>
          <button className="button danger" onClick={() => commitLedger({ ...ledger, records: ledger.records.filter(item => item.id !== modal.record.id) }, 'Transaction deleted.')}>Delete</button>
        </div>
      </Modal>}
      {modal?.kind === 'goal' && <Modal title={ledger.goal ? 'Edit savings goal' : 'Set a savings goal'} onClose={() => setModal(null)}>
        <GoalForm goal={ledger.goal} onSave={goal => commitLedger({ ...ledger, goal }, 'Savings goal saved.')} onRemove={() => commitLedger({ ...ledger, goal: null }, 'Savings goal removed.')} />
      </Modal>}
      {modal?.kind === 'budget' && <Modal title="Monthly budget" onClose={() => setModal(null)}>
        <BudgetForm budget={ledger.budget} onSave={budget => commitLedger({ ...ledger, budget }, budget ? 'Monthly budget saved.' : 'Monthly budget removed.')} />
      </Modal>}
      {modal?.kind === 'reset' && <Modal title="Reset fictional demo?" onClose={() => setModal(null)}>
        <p className="muted">Restore the sample transactions, savings goal and monthly budget. This replaces edits made in the demo workspace.</p>
        <div className="modal-actions">
          <button className="button secondary" onClick={() => setModal(null)}>Cancel</button>
          <button className="button primary" onClick={() => {
            commit({ ...session, demo: demoLedger(today) }, 'Fictional demo reset.')
            setFilters(blankFilters)
            setModal(null)
          }}>Reset demo</button>
        </div>
      </Modal>}
    </main>
  </div>
}
