import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { categories, goalError, MIN_DATE, parsePaise, shiftDay, transactionError } from './finance'
import type { CategoryBudgets, Draft, Goal, Kind, Transaction } from './finance'
import { SegmentedControl } from './vyrn/ui/segmented-control'
import { Button } from './vyrn/ui/button'
import { DialogBody, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './vyrn/ui/dialog'
import { CategoryIcon } from './ui'

/** A form's error message. Sheets scroll on short screens, so bring the message into view
    when it appears; otherwise a tap on the submit button could seem to do nothing. */
function FormError({ error }: { error: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  useEffect(() => { if (error) ref.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }) }, [error])
  return error ? <p ref={ref} className="form-error" role="alert">{error}</p> : null
}

/** Paise to an editable rupee string without needless ".00". */
export const toInput = (paise: number) => (paise % 100 ? (paise / 100).toFixed(2) : String(paise / 100))

const kindItems = [{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]

export function TransactionForm({ record, preset, today, onSave, onDelete }: {
  record?: Transaction
  preset?: { kind: Kind; category?: string }
  today: string
  onSave: (record: Transaction) => void
  onDelete: () => void
}) {
  const [draft, setDraft] = useState<Draft>(record
    ? { kind: record.kind, date: record.date, category: record.category, note: record.note, amount: toInput(record.paise) }
    : { kind: preset?.kind ?? 'expense', amount: '', date: today, category: preset?.category ?? '', note: '' })
  const [error, setError] = useState('')
  const amountRef = useRef<HTMLInputElement>(null)
  const yesterday = shiftDay(today, -1)
  // Editing an old record that was saved with a future date must still be possible.
  const maxDate = record && record.date > today ? record.date : today

  function submit(event: FormEvent) {
    event.preventDefault()
    const validation = transactionError(draft, maxDate)
    setError(validation)
    if (validation) {
      if (/amount/.test(validation)) amountRef.current?.focus()
      return
    }
    const { kind, date, category, note } = draft
    onSave({ id: record?.id ?? crypto.randomUUID(), kind, date, category, note: note.trim(), paise: parsePaise(draft.amount)!, createdAt: record?.createdAt ?? Date.now() })
  }

  return <form onSubmit={submit} noValidate className="sheet-form">
    <DialogHeader>
      <DialogTitle className="sheet-title">{record ? 'Edit entry' : 'New entry'}</DialogTitle>
      <DialogDescription className="sr-only">Amount, category and date are required. The note is optional.</DialogDescription>
    </DialogHeader>
    <DialogBody className="form-body">
      <SegmentedControl label="Entry type" items={kindItems} value={draft.kind} fullWidth
        onValueChange={value => setDraft(current => ({ ...current, kind: value as Kind, category: current.kind === value ? current.category : '' }))} />

      <label className={'amount-field ' + draft.kind}>
        <span className="field-label">Amount</span>
        <span className="amount-input"><span aria-hidden="true">₹</span>
          <input ref={amountRef} autoFocus={!record} inputMode="decimal" autoComplete="off" enterKeyHint="done" maxLength={14} placeholder="0"
            aria-invalid={/amount/.test(error) || undefined} value={draft.amount} onChange={event => setDraft({ ...draft, amount: event.target.value })} />
        </span>
      </label>

      <fieldset className="chips-field">
        <legend className="field-label">Category</legend>
        <div className="chip-grid">
          {categories[draft.kind].map(category => <label key={category} className="chip">
            <input type="radio" name="category" value={category} checked={draft.category === category} onChange={() => setDraft({ ...draft, category })} />
            <span><CategoryIcon category={category} size={16} />{category.replace(' expense', '').replace(' income', '')}</span>
          </label>)}
        </div>
      </fieldset>

      <fieldset className="chips-field">
        <legend className="field-label">Date</legend>
        <div className="date-row">
          <button type="button" className="chip-button" aria-pressed={draft.date === today} onClick={() => setDraft({ ...draft, date: today })}>Today</button>
          <button type="button" className="chip-button" aria-pressed={draft.date === yesterday} onClick={() => setDraft({ ...draft, date: yesterday })}>Yesterday</button>
          <label className="date-input"><span className="sr-only">Date</span>
            <input type="date" min={MIN_DATE} max={maxDate} value={draft.date} onChange={event => setDraft({ ...draft, date: event.target.value })} />
          </label>
        </div>
      </fieldset>

      <label className="field"><span className="field-label">Note <small>optional</small></span>
        <input maxLength={140} placeholder={draft.kind === 'expense' ? 'Canteen lunch, metro card…' : 'Pocket money, birthday gift…'} value={draft.note} onChange={event => setDraft({ ...draft, note: event.target.value })} />
      </label>
      <FormError error={error} />
    </DialogBody>
    <DialogFooter className="form-footer">
      {record && <Button type="button" variant="ghost" className="delete-button" onClick={onDelete}><Trash2 aria-hidden="true" />Delete</Button>}
      <Button type="submit" size="lg" className="submit-button">{record ? 'Save changes' : draft.kind === 'expense' ? 'Add expense' : 'Add income'}</Button>
    </DialogFooter>
  </form>
}

export function GoalForm({ goal, today, onSave, onRemove }: { goal: Goal | null; today: string; onSave: (goal: Goal) => void; onRemove: () => void }) {
  const [name, setName] = useState(goal?.name ?? '')
  const [amount, setAmount] = useState(goal ? toInput(goal.target) : '')
  const [date, setDate] = useState(goal?.date ?? shiftDay(today, 60))
  const [error, setError] = useState('')
  function submit(event: FormEvent) {
    event.preventDefault()
    const validation = goalError(name, amount, date, today, goal?.date)
    setError(validation)
    if (!validation) onSave({ name: name.trim(), target: parsePaise(amount)!, date })
  }
  return <form onSubmit={submit} noValidate className="sheet-form">
    <DialogHeader>
      <DialogTitle className="sheet-title">{goal ? 'Edit savings goal' : 'Set a savings goal'}</DialogTitle>
      <DialogDescription>Progress counts your whole balance. Sanchay works out how much to put aside each day.</DialogDescription>
    </DialogHeader>
    <DialogBody className="form-body">
      <label className="field"><span className="field-label">Goal name</span>
        <input maxLength={60} placeholder="New bicycle, school trip…" value={name} onChange={event => setName(event.target.value)} />
      </label>
      <div className="two-up">
        <label className="field"><span className="field-label">Target amount (₹)</span>
          <input inputMode="decimal" maxLength={14} placeholder="5000" value={amount} onChange={event => setAmount(event.target.value)} />
        </label>
        <label className="field"><span className="field-label">Target date</span>
          <input type="date" min={today} value={date} onChange={event => setDate(event.target.value)} />
        </label>
      </div>
      <FormError error={error} />
    </DialogBody>
    <DialogFooter className="form-footer">
      {goal && <Button type="button" variant="ghost" className="delete-button" onClick={onRemove}>Remove goal</Button>}
      <Button type="submit" size="lg" className="submit-button">Save goal</Button>
    </DialogFooter>
  </form>
}

export function BudgetForm({ budget, categoryBudgets, onSave }: {
  budget: number | null
  categoryBudgets: CategoryBudgets
  onSave: (budget: number | null, categoryBudgets: CategoryBudgets) => void
}) {
  const [total, setTotal] = useState(budget ? toInput(budget) : '')
  const [limits, setLimits] = useState<Record<string, string>>(() =>
    Object.fromEntries(categories.expense.map(category => [category, categoryBudgets[category] ? toInput(categoryBudgets[category]!) : ''])))
  const [error, setError] = useState('')
  function submit(event: FormEvent) {
    event.preventDefault()
    const overall = total.trim() ? parsePaise(total) : null
    if (total.trim() && overall === null) return setError('Enter a monthly budget from ₹0.01 to ₹9,99,999.99, or leave it blank.')
    const next: CategoryBudgets = {}
    for (const category of categories.expense) {
      const value = limits[category].trim()
      if (!value) continue
      const paise = parsePaise(value)
      if (paise === null) return setError(`Enter a valid limit for ${category}, or leave it blank.`)
      next[category] = paise
    }
    const sum = Object.values(next).reduce<number>((a, b) => a + (b ?? 0), 0)
    if (overall !== null && sum > overall) return setError(`Category limits add up to ₹${(sum / 100).toLocaleString('en-IN')}, more than the monthly budget.`)
    onSave(overall, next)
  }
  return <form onSubmit={submit} noValidate className="sheet-form">
    <DialogHeader>
      <DialogTitle className="sheet-title">Monthly budgets</DialogTitle>
      <DialogDescription>Limits reset on the 1st of every month. Leave a field blank for no limit.</DialogDescription>
    </DialogHeader>
    <DialogBody className="form-body">
      <label className="field"><span className="field-label">Total monthly spending limit (₹)</span>
        <input inputMode="decimal" maxLength={14} placeholder="No limit" value={total} onChange={event => setTotal(event.target.value)} />
      </label>
      <fieldset className="limit-list">
        <legend className="field-label">Category limits (₹)</legend>
        {categories.expense.map(category => <label key={category} className="limit-row">
          <span><CategoryIcon category={category} size={16} />{category}</span>
          <input inputMode="decimal" maxLength={14} placeholder="No limit" aria-label={`${category} limit`} value={limits[category]}
            onChange={event => setLimits({ ...limits, [category]: event.target.value })} />
        </label>)}
      </fieldset>
      <FormError error={error} />
    </DialogBody>
    <DialogFooter className="form-footer">
      <Button type="submit" size="lg" className="submit-button">Save budgets</Button>
    </DialogFooter>
  </form>
}
