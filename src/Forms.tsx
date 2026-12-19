import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { X } from 'lucide-react'
import { categories, parsePaise, transactionError, validDate } from './finance'
import type { Draft, Goal, Transaction } from './finance'

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])
  return <dialog ref={ref} aria-labelledby="modal-title" onClose={onClose} onCancel={event => { event.preventDefault(); onClose() }}>
    <div className="modal-heading">
      <h2 id="modal-title">{title}</h2>
      <button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={21} /></button>
    </div>
    {children}
  </dialog>
}

export function TransactionForm({ record, today, onSave, onDelete }: {
  record?: Transaction
  today: string
  onSave: (record: Transaction) => void
  onDelete: () => void
}) {
  const [draft, setDraft] = useState<Draft>(record
    ? { ...record, amount: (record.paise / 100).toFixed(2) }
    : { kind: 'expense', amount: '', date: today, category: '', note: '' })
  const [error, setError] = useState('')
  function submit(event: FormEvent) {
    event.preventDefault()
    const validation = transactionError(draft)
    setError(validation)
    if (validation) return
    const { kind, date, category, note } = draft
    onSave({ id: record?.id ?? crypto.randomUUID(), kind, date, category, note: note.trim(), paise: parsePaise(draft.amount)! })
  }
  return <form onSubmit={submit} noValidate>
    <div className="segmented kind-picker" aria-label="Transaction type">
      {(['expense', 'income'] as const).map(kind => <button key={kind} type="button" aria-pressed={draft.kind === kind}
        onClick={() => setDraft({ ...draft, kind, category: draft.kind === kind ? draft.category : '' })}>{kind === 'expense' ? 'Expense' : 'Income'}</button>)}
    </div>
    <div className="form-fields">
      <label>Amount (₹)<input required inputMode="decimal" maxLength={12} placeholder="0.00" value={draft.amount} onChange={event => setDraft({ ...draft, amount: event.target.value })} /></label>
      <label>Date<input required type="date" value={draft.date} onChange={event => setDraft({ ...draft, date: event.target.value })} /></label>
      <div className="full-field"><label htmlFor="transaction-category">Category</label><select id="transaction-category" required value={draft.category} onChange={event => setDraft({ ...draft, category: event.target.value })}>
        <option value="">Choose a category</option>
        {categories[draft.kind].map(category => <option key={category}>{category}</option>)}
      </select></div>
      <label className="full-field">Note <span className="optional">(optional)</span><input maxLength={140} placeholder="What was it for?" value={draft.note} onChange={event => setDraft({ ...draft, note: event.target.value })} /></label>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="modal-actions">
      {record && <button type="button" className="button danger-text" onClick={onDelete}>Delete transaction</button>}
      <button className="button primary" type="submit">{record ? 'Save changes' : 'Add transaction'}</button>
    </div>
  </form>
}

export function GoalForm({ goal, onSave, onRemove }: { goal: Goal | null; onSave: (goal: Goal) => void; onRemove: () => void }) {
  const [error, setError] = useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const name = String(fields.get('name')).trim()
    const target = parsePaise(String(fields.get('amount')))
    const date = String(fields.get('date'))
    if (!name || target === null || !validDate(date)) {
      setError('Enter a goal name, a valid target date, and an amount from ₹0.01 to ₹9,99,999.99.')
      return
    }
    onSave({ name, target, date })
  }
  return <form onSubmit={submit} noValidate>
    <div className="form-fields">
      <label className="full-field">Goal name<input required name="name" maxLength={60} placeholder="What are you saving for?" defaultValue={goal?.name} /></label>
      <label>Target amount (₹)<input required name="amount" inputMode="decimal" maxLength={12} defaultValue={goal ? (goal.target / 100).toFixed(2) : ''} /></label>
      <label>Target date<input required name="date" type="date" defaultValue={goal?.date} /></label>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <p className="muted">Savings progress uses your current balance across all transactions.</p>
    <div className="modal-actions">
      {goal && <button type="button" className="button danger-text" onClick={onRemove}>Remove goal</button>}
      <button className="button primary" type="submit">Save goal</button>
    </div>
  </form>
}

export function BudgetForm({ budget, onSave }: { budget: number | null; onSave: (budget: number | null) => void }) {
  const [error, setError] = useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const amount = parsePaise(String(new FormData(event.currentTarget).get('amount')))
    if (amount === null) {
      setError('Enter a budget from ₹0.01 to ₹9,99,999.99 with up to two decimal places.')
      return
    }
    onSave(amount)
  }
  return <form onSubmit={submit} noValidate>
    <label>Monthly spending limit (₹)<input required name="amount" inputMode="decimal" maxLength={12} defaultValue={budget ? (budget / 100).toFixed(2) : ''} /></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="modal-actions">
      {budget && <button type="button" className="button danger-text" onClick={() => onSave(null)}>Remove budget</button>}
      <button className="button primary" type="submit">Save budget</button>
    </div>
  </form>
}
