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

/**
 * Entries grouped by day, newest first, the way payment apps list them. Each row opens the entry
 * for editing and shows the whole balance after that entry.
 */
export function TransactionList({ records, balances, today, onOpen }: {
  records: Transaction[]
  balances: Map<string, number>
  today: string
  onOpen: (record: Transaction) => void
}) {
  const days: { date: string; items: Transaction[] }[] = []
  for (const record of records) {
    const last = days.at(-1)
    if (last && last.date === record.date) last.items.push(record)
    else days.push({ date: record.date, items: [record] })
  }
  return <ol className="tx-groups">
    {days.map(day => <li key={day.date}>
      <h3 className="tx-day"><time dateTime={day.date}>{relativeDay(day.date, today)}</time></h3>
      <ul className="tx-list">
        {day.items.map(record => {
          const title = record.note || record.category
          return <li key={record.id}>
            <button type="button" className={'tx ' + record.kind} onClick={() => onOpen(record)}
              aria-label={`Edit ${title}, ${record.kind === 'income' ? 'income' : 'expense'} ${money(record.paise)} on ${displayDate(record.date, true)}`}>
              <span className="tx-icon"><CategoryIcon category={record.category} size={19} /></span>
              <span className="tx-what"><strong>{title}</strong><span>{record.note ? record.category : record.kind === 'income' ? 'Income' : 'Expense'}</span></span>
              <span className="tx-amt"><span className="tx-sum">{signed(record)}</span><span className="tx-bal">Balance {money(balances.get(record.id) ?? 0)}</span></span>
            </button>
          </li>
        })}
      </ul>
    </li>)}
  </ol>
}
