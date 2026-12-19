import { useEffect, useId, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { approx, money, monthLabel, monthPace, monthlyTrend, spending } from './finance'
import type { CategoryBudgets, Transaction } from './finance'
import { CategoryIcon } from './ui'

/** Compact rupee labels for axes in Indian units: ₹800, ₹1.2k, ₹12k, ₹2.5L, ₹1.2Cr. */
function short(paise: number) {
  const rupees = paise / 100
  const unit = (size: number, suffix: string) => '₹' + (rupees / size).toFixed(rupees >= size * 10 ? 0 : 1).replace(/\.0$/, '') + suffix
  if (rupees >= 1e7) return unit(1e7, 'Cr')
  if (rupees >= 1e5) return unit(1e5, 'L')
  if (rupees >= 1000) return '₹' + (rupees / 1000).toFixed(rupees >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k'
  return '₹' + Math.round(rupees)
}

/** A "nice" axis maximum with evenly spaced ticks (3 or 4 intervals, whichever is tighter). */
function niceScale(max: number) {
  // Values are paise: a ₹100 floor keeps every tick a whole number of rupees on an empty chart.
  const target = Math.max(max, 10000) * 1.06
  let best = { top: Infinity, ticks: [0] }
  for (const count of [3, 4]) {
    const magnitude = Math.pow(10, Math.floor(Math.log10(target / count)))
    const unit = [1, 2, 2.5, 5, 10].map(m => m * magnitude).find(s => s * count >= target)!
    if (unit * count < best.top) best = { top: unit * count, ticks: Array.from({ length: count + 1 }, (_, i) => unit * i) }
  }
  return best
}

/** Draw charts at their real pixel width so text stays readable on phones. */
function useWidth(fallback = 600) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(fallback)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

/* ---------------------------------------------------------------------------------------------
   Month pace: cumulative spending by day against an even budget pace. One axis, one series,
   a dashed reference line and a dotted projection. Crosshair + tooltip on hover/touch.
--------------------------------------------------------------------------------------------- */
export function PaceChart({ records, today, budget }: { records: Transaction[]; today: string; budget: number | null }) {
  const pace = monthPace(records, today, budget)
  const [hover, setHover] = useState<number | null>(null)
  const titleId = useId()
  const [frame, W] = useWidth()
  const H = W < 420 ? 190 : 220, L = 40, R = 12, T = 22, B = 26
  const { top, ticks } = niceScale(Math.max(pace.projected, budget ?? 0, pace.spent))
  const x = (day: number) => L + (day - 0) / pace.length * (W - L - R)
  const y = (paise: number) => T + (1 - paise / top) * (H - T - B)
  const line = [`M${x(0)},${y(0)}`, ...pace.points.map(point => `L${x(point.day)},${y(point.total)}`)].join(' ')
  const area = line + ` L${x(pace.elapsed)},${y(0)} Z`
  const last = pace.points.at(-1)
  const point = hover !== null ? pace.points[hover] : null
  const over = budget !== null && pace.projected > budget

  function move(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const px = (event.clientX - box.left) / box.width * W
    const day = Math.round((px - L) / (W - L - R) * pace.length)
    setHover(day >= 1 && day <= pace.elapsed ? day - 1 : null)
  }

  return <figure className="chart" aria-labelledby={titleId}>
    <dl className="pace-stats">
      <div><dt>Spent</dt><dd>{money(pace.spent)}</dd></div>
      <div><dt>Projected</dt><dd className={over ? 'out' : ''}>{approx(pace.projected)}</dd></div>
      {budget !== null && <div><dt>Safe per day</dt><dd>{approx(pace.dailyAllowance ?? 0)}</dd></div>}
    </dl>
    <figcaption id={titleId} className="sr-only">Cumulative spending this month by day{budget ? `, against a budget of ${money(budget)}` : ''}.</figcaption>
    <div className="chart-frame" ref={frame}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Spent ${money(pace.spent)} so far, projected ${approx(pace.projected)} by month end`}
        onPointerMove={move} onPointerLeave={() => setHover(null)} onPointerDown={move}>
        {ticks.map(tick => <g key={tick} className="chart-grid">
          <line x1={L} x2={W - R} y1={y(tick)} y2={y(tick)} />
          <text x={L - 8} y={y(tick)} dy="0.32em" textAnchor="end">{short(tick)}</text>
        </g>)}
        {[1, Math.ceil(pace.length / 2), pace.length].map(day => <text key={day} className="chart-axis" x={x(day)} y={H - 8} textAnchor={day === 1 ? 'start' : day === pace.length ? 'end' : 'middle'}>{day}</text>)}
        {budget !== null && <g className="chart-budget">
          <line x1={x(0)} y1={y(0)} x2={x(pace.length)} y2={y(budget)} />
        </g>}
        {last && pace.elapsed < pace.length && <g className={'chart-projection' + (over ? ' over' : '')}>
          <line x1={x(pace.elapsed)} y1={y(last.total)} x2={x(pace.length)} y2={y(pace.projected)} />
          <circle cx={x(pace.length)} cy={y(pace.projected)} r={3.5} />
        </g>}
        <path className="chart-area" d={area} />
        <path className="chart-line" d={line} />
        {last && <circle className="chart-dot" cx={x(last.day)} cy={y(last.total)} r={5} />}
        {point && <g className="chart-cross">
          <line x1={x(point.day)} x2={x(point.day)} y1={T} y2={H - B} />
          <circle cx={x(point.day)} cy={y(point.total)} r={5} />
        </g>}
      </svg>
      {point && <div className="chart-tip" style={{ left: `${x(point.day) / W * 100}%`, top: `${y(point.total) / H * 100}%` }} role="status">
        <strong>Day {point.day}</strong>
        <span>{money(point.total)} so far</span>
        <span>{point.spent ? money(point.spent) + ' that day' : 'No spending'}</span>
      </div>}
    </div>
    <div className="chart-key" aria-hidden="true">
      <span><i className="key-line" /> Spent so far</span>
      {pace.elapsed < pace.length && <span><i className={'key-dots' + (over ? ' over' : '')} /> Projected {approx(pace.projected)}</span>}
      {budget !== null && <span><i className="key-dash" /> Budget pace to {money(budget)}</span>}
    </div>
    <div className="sr-only"><table>
      <caption>Spending by day this month</caption>
      <thead><tr><th>Day</th><th>Spent that day</th><th>Total so far</th></tr></thead>
      <tbody>{pace.points.filter(p => p.spent).map(p => <tr key={p.day}><td>{p.day}</td><td>{money(p.spent)}</td><td>{money(p.total)}</td></tr>)}</tbody>
    </table></div>
  </figure>
}

/* ---------------------------------------------------------------------------------------------
   Category bars: one hue, labelled directly with amount and share. A tick marks the category's
   monthly limit when one is set.
--------------------------------------------------------------------------------------------- */
export function CategoryBars({ records, budgets, showLimits }: { records: Transaction[]; budgets: CategoryBudgets; showLimits: boolean }) {
  const items = spending(records)
  if (!items.length) return <p className="empty-note">No spending in this period yet. Logged expenses will appear here by category.</p>
  const max = Math.max(...items.map(item => Math.max(item.paise, showLimits ? budgets[item.category] ?? 0 : 0)))
  return <ul className="bars" aria-label="Spending by category">
    {items.map(item => {
      const limit = showLimits ? budgets[item.category] ?? null : null
      const over = limit !== null && item.paise > limit
      return <li key={item.category}>
        <div className="bar-label">
          <span className="bar-name"><CategoryIcon category={item.category} size={15} />{item.category}</span>
          <span className="bar-value"><strong>{money(item.paise)}</strong> <span>{Math.round(item.percentage)}%</span></span>
        </div>
        <div className="bar-track" title={`${item.count} ${item.count === 1 ? 'purchase' : 'purchases'}`}>
          <div className={'bar-fill' + (over ? ' over' : '')} style={{ width: `${item.paise / max * 100}%` }} />
          {limit !== null && <div className="bar-limit" style={{ left: `${Math.min(100, limit / max * 100)}%` }} />}
        </div>
        {limit !== null && <p className={'bar-note' + (over ? ' over' : '')}>{over ? `${money(item.paise - limit)} over the ${money(limit)} limit` : `${money(limit - item.paise)} left of ${money(limit)}`}</p>}
      </li>
    })}
  </ul>
}

/* ---------------------------------------------------------------------------------------------
   Six-month trend: income vs spending per month. Two series, so a legend and a table view.
--------------------------------------------------------------------------------------------- */
export function TrendChart({ records, today, months: count = 6 }: { records: Transaction[]; today: string; months?: number }) {
  const months = monthlyTrend(records, today, count)
  const [hover, setHover] = useState<number | null>(null)
  const [frame, W] = useWidth()
  const H = W < 420 ? 190 : 220, L = 40, R = 6, T = 12, B = 26
  const { top, ticks } = niceScale(Math.max(...months.map(m => Math.max(m.income, m.expenses))))
  const band = (W - L - R) / months.length
  const barW = Math.min(26, band / 3.2)
  const y = (paise: number) => T + (1 - paise / top) * (H - T - B)
  const active = hover !== null ? months[hover] : null
  return <figure className="chart">
    <div className="chart-key" aria-hidden="true">
      <span><i className="key-swatch income" /> Income</span>
      <span><i className="key-swatch expense" /> Spending</span>
    </div>
    <div className="chart-frame" ref={frame}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Income and spending for the last ${count} months`} onPointerLeave={() => setHover(null)}>
        {ticks.map(tick => <g key={tick} className="chart-grid">
          <line x1={L} x2={W - R} y1={y(tick)} y2={y(tick)} />
          <text x={L - 8} y={y(tick)} dy="0.32em" textAnchor="end">{short(tick)}</text>
        </g>)}
        {months.map((month, index) => {
          const cx = L + band * index + band / 2
          return <g key={month.month} onPointerEnter={() => setHover(index)} onPointerDown={() => setHover(index)}>
            <rect className="chart-hit" x={L + band * index} y={T} width={band} height={H - T - B} />
            {hover === index && <rect className="chart-band" x={L + band * index + 2} y={T} width={band - 4} height={H - T - B} rx={6} />}
            <rect className="bar-income" x={cx - barW - 1} y={y(month.income)} width={barW} height={Math.max(0, y(0) - y(month.income))} rx={3} />
            <rect className="bar-expense" x={cx + 1} y={y(month.expenses)} width={barW} height={Math.max(0, y(0) - y(month.expenses))} rx={3} />
            <text className="chart-axis" x={cx} y={H - 8} textAnchor="middle">{monthLabel(month.month)}</text>
          </g>
        })}
      </svg>
      {active && hover !== null && <div className="chart-tip" style={{ left: `${(L + band * hover + band / 2) / W * 100}%`, top: '18%' }} role="status">
        <strong>{monthLabel(active.month, true)}</strong>
        <span>In {money(active.income)}</span>
        <span>Out {money(active.expenses)}</span>
        <span className={active.saved >= 0 ? 'tip-good' : 'tip-bad'}>{active.saved >= 0 ? 'Saved ' + money(active.saved) : 'Overspent ' + money(-active.saved)}</span>
      </div>}
    </div>
    <div className="sr-only"><table>
      <caption>Income and spending by month</caption>
      <thead><tr><th>Month</th><th>Income</th><th>Spending</th><th>Saved</th></tr></thead>
      <tbody>{months.map(m => <tr key={m.month}><td>{monthLabel(m.month, true)}</td><td>{money(m.income)}</td><td>{money(m.expenses)}</td><td>{money(m.saved)}</td></tr>)}</tbody>
    </table></div>
  </figure>
}
