import { BookOpen, BriefcaseBusiness, Bus, CircleEllipsis, Clapperboard, Coins, Gift, ShoppingBag, UtensilsCrossed, Wallet } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { displayDate, money, shiftDay } from './finance'
import type { Transaction } from './finance'

const icons: Record<string, LucideIcon> = {
  'Food & drinks': UtensilsCrossed,
  Transport: Bus,
  Shopping: ShoppingBag,
  School: BookOpen,
  Entertainment: Clapperboard,
  'Other expense': CircleEllipsis,
  Allowance: Wallet,
  Gifts: Gift,
  Earned: BriefcaseBusiness,
  'Other income': Coins,
}

export function CategoryIcon({ category, size = 18 }: { category: string; size?: number }) {
  const Icon = icons[category] ?? CircleEllipsis
  return <Icon size={size} aria-hidden="true" strokeWidth={1.6} />
}

export function relativeDay(date: string, today: string) {
  if (date === today) return 'Today'
  if (date === shiftDay(today, -1)) return 'Yesterday'
  const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'))
  return weekday + ', ' + displayDate(date, date.slice(0, 4) !== today.slice(0, 4))
}

export function signed(record: Pick<Transaction, 'kind' | 'paise'>) {
  return (record.kind === 'income' ? '+' : '−') + money(record.paise)
}

const monthShort = (date: string) => new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'))

/**
 * The ledger as a passbook: date, particulars, amount and the balance after each entry.
 * Each row's particulars is a button that opens the entry for editing.
 */
export function Passbook({ records, balances, today, onOpen, caption }: {
  records: Transaction[]
  balances: Map<string, number>
  today: string
  onOpen: (record: Transaction) => void
  caption: string
}) {
  return <table className="passbook">
    <caption className="sr-only">{caption}</caption>
    <thead>
      <tr><th scope="col" className="pb-date">Date</th><th scope="col">Particulars</th><th scope="col" className="pb-amt">Amount</th><th scope="col" className="pb-bal">Balance</th></tr>
    </thead>
    <tbody>
      {records.map((record, index) => {
        const title = record.note || record.category
        const repeat = index > 0 && records[index - 1].date === record.date
        const balance = balances.get(record.id) ?? 0
        return <tr key={record.id} className={record.kind + (repeat ? ' repeat' : '')}>
          <td className="pb-date">
            <time dateTime={record.date} title={relativeDay(record.date, today)}><b>{record.date.slice(8, 10)}</b><span>{monthShort(record.date)}</span></time>
          </td>
          <td className="pb-what">
            <button type="button" onClick={() => onOpen(record)} aria-label={`Edit ${title}, ${record.kind === 'income' ? 'income' : 'expense'} ${money(record.paise)} on ${displayDate(record.date, true)}`}>
              <strong>{title}</strong>
              <span>{record.note ? record.category : record.kind === 'income' ? 'Income' : 'Expense'}</span>
            </button>
          </td>
          <td className="pb-amt"><span className="pb-sum">{signed(record)}</span><span className="pb-bal-inline" aria-hidden="true">{money(balance)}</span></td>
          <td className="pb-bal">{money(balance)}</td>
        </tr>
      })}
    </tbody>
  </table>
}
