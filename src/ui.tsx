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
  return <Icon size={size} aria-hidden="true" strokeWidth={1.8} />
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

export function TransactionRow({ record, today, onOpen, showDate = true }: { record: Transaction; today: string; onOpen: (record: Transaction) => void; showDate?: boolean }) {
  const title = record.note || record.category
  return <li>
    <button type="button" className="tx" onClick={() => onOpen(record)} aria-label={`Edit ${title}, ${record.kind === 'income' ? 'income' : 'expense'} ${money(record.paise)} on ${displayDate(record.date, true)}`}>
      <span className={'tx-icon ' + record.kind}><CategoryIcon category={record.category} /></span>
      <span className="tx-text">
        <strong>{title}</strong>
        <span>{record.note ? record.category : record.kind === 'income' ? 'Income' : 'Expense'}{showDate ? ' · ' + relativeDay(record.date, today) : ''}</span>
      </span>
      <span className={'tx-amount ' + record.kind}>{signed(record)}</span>
    </button>
  </li>
}
