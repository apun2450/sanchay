import { useCallback, useEffect, useState } from 'react'
import { BookText, House, Info, Plus, Sparkles, Target } from 'lucide-react'
import { dateKey, displayDate, MAX_RECORDS, money } from './finance'
import type { CategoryBudgets, Filters, Goal, Kind, Ledger, Transaction } from './finance'
import { demoLedger, loadSession, parseSession, saveSession, STORAGE_KEY } from './storage'
import type { Session } from './storage'
import { Home } from './Home'
import { blankFilters, Coach, History, Plan } from './Pages'
import { BudgetForm, GoalForm, TransactionForm } from './Forms'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './vyrn/ui/dialog'
import { Button } from './vyrn/ui/button'
import { toast, Toaster } from './vyrn/ui/toast'

const pages = [
  { id: 'home', name: 'Home', icon: House },
  { id: 'history', name: 'Passbook', icon: BookText },
  { id: 'plan', name: 'Plan', icon: Target },
  { id: 'coach', name: 'Coach', icon: Sparkles },
] as const
type Page = typeof pages[number]['id']
type Popup =
  | { kind: 'transaction'; record?: Transaction; preset?: { kind: Kind; category?: string } }
  | { kind: 'goal' | 'budget' | 'reset' | 'about' }

const pageFromHash = (): Page => {
  const id = window.location.hash.replace(/^#\/?/, '')
  return pages.some(page => page.id === id) ? id as Page : 'home'
}

export function App() {
  const [today, setToday] = useState(() => dateKey())
  const [initial] = useState(() => loadSession({ getItem: key => window.localStorage.getItem(key) }, today))
  const [session, setSession] = useState(initial.session)
  const [warning, setWarning] = useState(initial.warning)
  const [page, setPage] = useState<Page>(pageFromHash)
  const [filters, setFilters] = useState<Filters>(blankFilters)
  const [modal, setModal] = useState<Popup | null>(null)
  const demo = session.mode === 'demo'
  const ledger = session[session.mode]

  useEffect(() => {
    const tick = () => setToday(dateKey())
    const clock = window.setInterval(tick, 30_000)
    const onHash = () => setPage(pageFromHash())
    // Another tab saved: adopt its data so two tabs never overwrite each other with stale copies.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || event.newValue === null) return
      try {
        const next = parseSession(event.newValue)
        if (next) setSession(next)
      } catch { /* ignore a malformed write from elsewhere */ }
    }
    window.addEventListener('focus', tick)
    window.addEventListener('hashchange', onHash)
    window.addEventListener('storage', onStorage)
    return () => {
      window.clearInterval(clock)
      window.removeEventListener('focus', tick)
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const openAdd = useCallback((preset?: { kind: Kind; category?: string }) => setModal({ kind: 'transaction', preset }), [])

  useEffect(() => {
    // "N" opens a new entry from anywhere, unless the user is typing.
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (event.key.toLowerCase() !== 'n' || event.metaKey || event.ctrlKey || event.altKey || modal) return
      if (target.closest('input, textarea, select, [contenteditable]')) return
      event.preventDefault()
      openAdd()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal, openAdd])

  function persist(next: Session) {
    setSession(next)
    const ok = saveSession({ setItem: (key, value) => window.localStorage.setItem(key, value) }, next)
    setWarning(ok ? '' : 'This browser is not letting Sanchay save. Your changes will be lost when you close the page.')
  }

  function updateLedger(next: Ledger) {
    persist({ ...session, [session.mode]: next })
  }

  function navigate(next: Page) {
    if (next !== page) window.history.pushState(null, '', next === 'home' ? '#/' : '#/' + next)
    setPage(next)
    window.scrollTo({ top: 0 })
  }

  function saveRecord(record: Transaction) {
    const existing = ledger.records.find(item => item.id === record.id)
    if (!existing && ledger.records.length >= MAX_RECORDS) {
      toast.error('This ledger is full', { description: 'Export and delete older entries to add more.' })
      return setModal(null)
    }
    const records = existing ? ledger.records.map(item => item.id === record.id ? record : item) : [record, ...ledger.records]
    updateLedger({ ...ledger, records })
    setModal(null)
    const label = `${record.kind === 'income' ? '+' : '−'}${money(record.paise)} · ${record.note || record.category}`
    toast.success(existing ? 'Entry updated' : record.kind === 'income' ? 'Income added' : 'Expense added', { description: label })
  }

  function deleteRecord(record: Transaction) {
    const mode = session.mode
    updateLedger({ ...ledger, records: ledger.records.filter(item => item.id !== record.id) })
    setModal(null)
    toast('Entry deleted', {
      description: `${money(record.paise)} · ${record.note || record.category}`,
      duration: 7000,
      action: { label: 'Undo', onClick: () => setSession(current => {
        const restored = { ...current, [mode]: { ...current[mode], records: current[mode].records.some(item => item.id === record.id) ? current[mode].records : [record, ...current[mode].records] } }
        saveSession({ setItem: (key, value) => window.localStorage.setItem(key, value) }, restored)
        return restored
      }) },
    })
  }

  function switchMode() {
    setFilters(blankFilters)
    persist({ ...session, mode: demo ? 'personal' : 'demo' })
    toast(demo ? 'Now showing your own ledger' : 'Now showing the demo ledger', { description: demo ? 'The demo is kept separately and untouched.' : 'Your own entries are kept separately and untouched.' })
    navigate('home')
  }

  const goal = (next: Goal | null) => { updateLedger({ ...ledger, goal: next }); setModal(null); toast.success(next ? 'Savings goal saved' : 'Savings goal removed') }
  const budgets = (budget: number | null, categoryBudgets: CategoryBudgets) => { updateLedger({ ...ledger, budget, categoryBudgets }); setModal(null); toast.success('Budgets saved') }

  return <div className="shell">
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="mast">
      <div className="mast-inner">
        <button type="button" className="wordmark" onClick={() => navigate('home')} aria-label="Sanchay home">
          <img src="/sanchay.svg" width="30" height="30" alt="" />
          <span className="wordmark-text">Sanchay</span>
          <span className="wordmark-hi" lang="hi" aria-hidden="true">सञ्चय</span>
        </button>
        <nav className="nav" aria-label="Main">
          {pages.map(({ id, name }) => <button key={id} type="button" aria-current={page === id ? 'page' : undefined} onClick={() => navigate(id)}>{name}</button>)}
        </nav>
        <div className="mast-tools">
          <time className="dateline" dateTime={today}>{new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(today + 'T00:00:00Z'))}</time>
          <button type="button" className="icon-btn" onClick={() => setModal({ kind: 'about' })} aria-label="About Sanchay and credits"><Info size={18} aria-hidden="true" /></button>
          <button type="button" className="btn ink add-desktop" onClick={() => openAdd()}><Plus size={16} aria-hidden="true" />New entry<kbd aria-hidden="true">N</kbd></button>
        </div>
      </div>
    </header>

    <div className={'ledger-strip' + (demo ? ' demo' : '')} role="note">
      <p>{demo ? <><strong>Demo ledger</strong><span className="strip-more"> · Riya, Class 11 · every name and amount is fictional</span></> : <><strong>Your ledger</strong><span className="strip-more"> · stored only in this browser</span></>}</p>
      <div>
        {demo && <button type="button" onClick={() => setModal({ kind: 'reset' })}>Reset demo</button>}
        <button type="button" onClick={switchMode}>{demo ? 'Switch to my data' : 'View demo'}</button>
      </div>
    </div>
    {warning && <p className="storage-warning" role="alert">{warning}</p>}

    <main id="main" tabIndex={-1}>
      {page === 'home' && <Home ledger={ledger} today={today} demo={demo} onAdd={openAdd} onOpen={record => setModal({ kind: 'transaction', record })} onGoal={() => setModal({ kind: 'goal' })} navigate={navigate} />}
      {page === 'history' && <History ledger={ledger} today={today} filters={filters} setFilters={setFilters} onOpen={record => setModal({ kind: 'transaction', record })} />}
      {page === 'plan' && <Plan ledger={ledger} today={today} onGoal={() => setModal({ kind: 'goal' })} onBudget={() => setModal({ kind: 'budget' })} />}
      {page === 'coach' && <Coach ledger={ledger} today={today} />}
      <footer className="footer">
        <p>Sanchay · सञ्चय · keeps everything in this browser. No account, no server, no tracking.</p>
        <button type="button" className="link" onClick={() => setModal({ kind: 'about' })}>About &amp; credits</button>
      </footer>
    </main>

    <nav className="tabbar" aria-label="Main">
      {pages.slice(0, 2).map(({ id, name, icon: Icon }) => <button key={id} type="button" aria-current={page === id ? 'page' : undefined} onClick={() => navigate(id)}><Icon size={21} aria-hidden="true" /><span>{name}</span></button>)}
      <button type="button" className="tab-add" onClick={() => openAdd()} aria-label="New entry"><Plus size={24} aria-hidden="true" /></button>
      {pages.slice(2).map(({ id, name, icon: Icon }) => <button key={id} type="button" aria-current={page === id ? 'page' : undefined} onClick={() => navigate(id)}><Icon size={21} aria-hidden="true" /><span>{name}</span></button>)}
    </nav>

    <Dialog open={modal !== null} onOpenChange={open => { if (!open) setModal(null) }}>
      {modal && <DialogContent size={modal.kind === 'about' ? 'lg' : 'md'} closeLabel="Close" className="sheet" aria-describedby={undefined}>
        {modal.kind === 'transaction' && <TransactionForm key={modal.record?.id ?? 'new'} record={modal.record} preset={modal.preset} today={today} onSave={saveRecord} onDelete={() => modal.record && deleteRecord(modal.record)} />}
        {modal.kind === 'goal' && <GoalForm goal={ledger.goal} today={today} onSave={goal} onRemove={() => goal(null)} />}
        {modal.kind === 'budget' && <BudgetForm budget={ledger.budget} categoryBudgets={ledger.categoryBudgets} onSave={budgets} />}
        {modal.kind === 'reset' && <>
          <DialogHeader><DialogTitle className="dialog-title">Reset the fictional demo?</DialogTitle>
            <DialogDescription>This restores Riya's sample entries, goal and budgets. Your own data is not affected.</DialogDescription></DialogHeader>
          <DialogFooter className="form-footer">
            <Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button>
            <Button size="lg" onClick={() => { persist({ ...session, demo: demoLedger(today) }); setFilters(blankFilters); setModal(null); toast.success('Demo reset') }}>Reset demo</Button>
          </DialogFooter>
        </>}
        {modal.kind === 'about' && <About />}
      </DialogContent>}
    </Dialog>
    <Toaster position="bottom-center" label="Notifications" closeLabel="Dismiss" offset={88} />
  </div>
}

function About() {
  return <>
    <DialogHeader>
      <DialogTitle className="dialog-title">About Sanchay</DialogTitle>
      <DialogDescription>Sanchay (सञ्चय, "saving up") is a pocket-money and savings tracker for students, built for IAIB 2026.</DialogDescription>
    </DialogHeader>
    <DialogBody className="about">
      <h3>Privacy</h3>
      <p>Your entries are stored only in this browser's local storage. There is no login, server, analytics or paid API. The money coach is fixed, explainable rules that run on this device.</p>
      <h3>Credits</h3>
      <p>Interface components built with <strong>Vyrn UI</strong>, an independently developed component library by the creator of Sanchay (MIT licence). Dialog, toast, segmented control, progress, number ticker, badge and button are vendored from Vyrn's source; see <code>docs/VYRN.md</code>.</p>
      <ul className="credits">
        <li><strong>React</strong> and <strong>React DOM</strong>: interface (MIT)</li>
        <li><strong>Radix UI</strong> Dialog and Slot: accessible primitives used by Vyrn (MIT)</li>
        <li><strong>Motion</strong>: animation for Vyrn components (MIT)</li>
        <li><strong>Tailwind CSS</strong>, <strong>clsx</strong>, <strong>tailwind-merge</strong>, <strong>class-variance-authority</strong>: styling of Vyrn components (MIT)</li>
        <li><strong>Lucide</strong>: icons (ISC)</li>
        <li><strong>Newsreader</strong> by Production Type, <strong>Instrument Sans</strong> by Instrument and <strong>IBM Plex Mono</strong> by IBM, self-hosted through Fontsource (SIL Open Font Licence)</li>
        <li><strong>Vite</strong>, <strong>TypeScript</strong>, <strong>Vitest</strong> and <strong>Playwright</strong>: build and tests</li>
        <li>Built with help from <strong>OpenAI Codex</strong> (first version) and <strong>Claude Code</strong> by Anthropic (redesign). No AI runs inside the app.</li>
      </ul>
      <p className="muted">All demo names and amounts are fictional.</p>
    </DialogBody>
  </>
}
