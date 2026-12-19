import React from 'react'
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion'
import { Check, Cloud, CloudOff, Laptop, Lock, Smartphone } from 'lucide-react'
import { captions, f, FPS, narration, scenes, TOTAL } from './timeline'
import { Appear, C, Clip, ease, easeInOut, Fill, font, Logo, Phone, prog, useT, Window, Zoom } from './ui'

const span = (k: keyof typeof scenes, pad = 0.35) => ({ from: f(scenes[k][0]), durationInFrames: f(scenes[k][1] - scenes[k][0] + pad) })

/* ---------- audio ---------- */
const speaking = (s: number) => narration.some(n => s >= n.start - 0.15 && s <= n.end + 0.15)
const musicVolume = (frame: number) => {
  const s = frame / FPS
  // distance-weighted duck: low under the voice, fuller in gaps, fade out at the end
  let v = 0
  for (let k = -12; k <= 12; k++) v += speaking(s + k / 30) ? 0 : 1
  v /= 25
  const base = 0.075 + 0.2 * v
  const fadeIn = Math.min(1, s / 1.2)
  const fadeOut = interpolate(s, [TOTAL - 3.5, TOTAL - 0.2], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  return base * fadeIn * fadeOut
}

/* ---------- captions ---------- */
const Captions: React.FC = () => {
  const t = useT()
  // the end title says the last line on screen, so it carries no caption
  const c = captions.find(c => t >= c.start && t < c.end && c.start < 159)
  if (!c) return null
  const o = Math.min(prog(t, c.start, c.start + 0.18), 1 - prog(t, c.end - 0.15, c.end))
  return <div style={{ position: 'absolute', left: 0, right: 0, bottom: 34, display: 'flex', justifyContent: 'center', opacity: o }}>
    <div style={{ background: 'rgba(13,20,17,.82)', color: '#fff', fontFamily: font, fontSize: 34, fontWeight: 500, lineHeight: 1.25, padding: '12px 26px 9px', borderRadius: 14, maxWidth: 1500, textAlign: 'center', letterSpacing: 0.1 }}>{c.text}</div>
  </div>
}

/* ---------- the six requirements, shown during the demo ---------- */
const REQS = ['Log income and expenses', 'Dashboard', 'Spending charts', 'Savings goal', 'Money coach', 'Transaction history']
const Requirements: React.FC<{ active: number[]; done: number[]; label: string }> = ({ active, done, label }) =>
  <div style={{ position: 'absolute', top: 30, left: 0, right: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, fontFamily: font }}>
    {REQS.map((r, i) => {
      const on = active.includes(i), ok = done.includes(i)
      return <div key={r} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px 6px', borderRadius: 999, fontSize: 21, fontWeight: on ? 600 : 500,
        background: on ? C.greenDeep : ok ? C.greenSoft : '#fff', color: on ? '#fff' : ok ? C.greenDeep : C.ink3, border: `1px solid ${on ? C.greenDeep : ok ? '#c5e2d1' : C.line}` }}>
        {ok && !on ? <Check size={18} strokeWidth={2.6} style={{ marginTop: -2 }} /> : <span style={{ fontSize: 17, opacity: .8 }}>{i + 1}</span>}{r}
      </div>
    })}
    <span style={{ position: 'absolute', left: 0, top: -9999 }}>{label}</span>
  </div>

/** One demo shot: the window stays in the same place, so cuts feel like one continuous app. */
const Shot: React.FC<{ name: string; from?: number; rate?: number; zoom?: Zoom[]; active: number[]; done: number[]; title: string; note?: string }> = ({ name, from, rate, zoom, active, done, title }) => {
  const t = useT()
  const o = prog(t, 0, 0.35)
  return <Fill>
    <Requirements active={active} done={done} label={title} />
    <div style={{ position: 'absolute', left: (1920 - 1440 * 0.9) / 2, top: 104, opacity: o }}>
      <Window scale={0.9}><Clip name={name} from={from} rate={rate} zoom={zoom} /></Window>
    </div>
    <div style={{ position: 'absolute', left: (1920 - 1440 * 0.9) / 2, top: 104 + 810 + 16, fontSize: 24, fontWeight: 600, color: C.ink2, opacity: o }}>{title}</div>
  </Fill>
}

/* ---------- 0:00 the problem ---------- */
const ROWS = [['Samosa', 45], ['Mobile recharge', 199], ['Cold coffee', 40], ['Pizza slice with friends', 150], ['Auto to coaching', 120], ['Music app subscription', 99]] as const
const Problem: React.FC = () => {
  const t = useT()
  const left = 1000 - ROWS.reduce((a, [, v], i) => a + (t > 5.3 + i * 0.45 ? v : 0), 0)
  const fade = 1 - prog(t, 13.9, 14.5, easeInOut)
  return <Fill bg={C.night} style={{ color: '#fff' }}>
    <div style={{ opacity: fade, position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', left: 160, top: 300, width: 1600 }}>
        <Appear at={0.7} out={4.6}><div style={{ fontSize: 84, fontWeight: 600, lineHeight: 1.08 }}>Pocket money is easy to spend.</div></Appear>
        <Appear at={2.6} out={4.6}><div style={{ fontSize: 84, fontWeight: 600, lineHeight: 1.08, color: '#8fc7a7', marginTop: 10 }}>Keeping track is harder.</div></Appear>
      </div>
      {/* where it goes: real entry names from Sanchay's demo ledger */}
      <div style={{ position: 'absolute', left: 160, top: 190, width: 760, opacity: 1 - prog(t, 8.8, 9.3) }}>
        {ROWS.map(([name, v], i) => <Appear key={name} at={5.1 + i * 0.45} dur={0.5} dy={30}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 40, padding: '16px 4px 12px', borderBottom: '1px solid rgba(255,255,255,.12)' }}><span>{name}</span><span style={{ fontWeight: 600 }}>−₹{v}</span></div>
        </Appear>)}
      </div>
      <div style={{ position: 'absolute', right: 170, top: 330, width: 560, textAlign: 'right', opacity: prog(t, 5.0, 5.5) * (1 - prog(t, 8.8, 9.3)) }}>
        <div style={{ fontSize: 30, color: '#a9c9b6' }}>Pocket money left</div>
        <div style={{ fontSize: 150, fontWeight: 700, letterSpacing: -2, color: left < 500 ? '#f2a49c' : '#fff' }}>₹{left}</div>
        <div style={{ fontSize: 30, color: '#a9c9b6' }}>of ₹1,000, and the month isn't over</div>
      </div>
      <div style={{ position: 'absolute', left: 160, top: 300, width: 1600 }}>
        <Appear at={9.3}><div style={{ fontSize: 76, fontWeight: 600, lineHeight: 1.1 }}>Even a small savings goal can feel impossible</div></Appear>
        <Appear at={10.6}><div style={{ fontSize: 76, fontWeight: 600, lineHeight: 1.1, color: '#8fc7a7' }}>without a clear plan.</div></Appear>
        <Appear at={11.3}>
          <div style={{ marginTop: 70, width: 900 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 32, color: '#cfe3d7' }}><span>Bicycle for school</span><span>₹12,000</span></div>
            <div style={{ height: 14, borderRadius: 7, background: 'rgba(255,255,255,.14)', marginTop: 14, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${4 + 2 * Math.sin(t * 3)}%`, background: '#8fc7a7', borderRadius: 7 }} /></div>
          </div>
        </Appear>
      </div>
    </div>
  </Fill>
}

/* ---------- 0:14 logo reveal ---------- */
const LogoReveal: React.FC = () => {
  const t = useT()
  const word = prog(t, 0.9, 1.7)
  const out = 1 - prog(t, 4.6, 5.1, easeInOut)
  return <Fill bg={C.greenDeep} style={{ alignItems: 'center', justifyContent: 'center', color: '#fff', opacity: Math.min(1, prog(t, 0, 0.4) + 0) }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 44, opacity: out }}>
      <div style={{ borderRadius: 60, boxShadow: '0 0 0 2px rgba(255,255,255,.18)' }}><Logo size={220} animate at={0.1} /></div>
      <div style={{ opacity: word, transform: `translateX(${(1 - word) * -30}px)` }}>
        <div style={{ fontSize: 150, fontWeight: 700, lineHeight: 1, letterSpacing: -3 }}>Sanchay</div>
        <div style={{ fontSize: 64, fontWeight: 500, color: '#a9d8bd', marginTop: 4 }}>सञ्चय</div>
      </div>
    </div>
    <div style={{ position: 'absolute', bottom: 200, fontSize: 36, color: '#cfe3d7', opacity: prog(t, 2.0, 2.8) * out }}>Pocket money and savings, made clear for students</div>
  </Fill>
}

/* ---------- 0:19 introducing Sanchay ---------- */
const Intro: React.FC = () => {
  const t = useT()
  const p = prog(t, 0.1, 1.4)
  const rot = interpolate(t, [0, 14], [-12, -5])
  const pills = ['See where your money goes', 'Build better habits', 'Save for something that matters']
  return <Fill>
    <div style={{ position: 'absolute', left: 140, top: 230, width: 620 }}>
      <Appear at={0.3}><div style={{ display: 'flex', alignItems: 'center', gap: 20 }}><Logo size={84} /><div style={{ fontSize: 64, fontWeight: 700, letterSpacing: -1 }}>Sanchay</div></div></Appear>
      <Appear at={1.4}><div style={{ fontSize: 34, color: C.ink2, marginTop: 30, lineHeight: 1.35 }}>From the Sanskrit for <b style={{ color: C.greenDeep }}>saving, gathering</b>.</div></Appear>
      <Appear at={4.6}><div style={{ fontSize: 42, fontWeight: 600, marginTop: 34, lineHeight: 1.2 }}>A pocket-money tracker built for school students.</div></Appear>
      <div style={{ marginTop: 40, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {pills.map((x, i) => <Appear key={x} at={8.0 + i * 1.3}><div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 32, fontWeight: 500 }}>
          <span style={{ width: 40, height: 40, borderRadius: 20, background: C.greenSoft, color: C.green, display: 'grid', placeItems: 'center' }}><Check size={24} strokeWidth={2.8} /></span>{x}</div></Appear>)}
      </div>
    </div>
    <div style={{ position: 'absolute', left: 790, top: 170, perspective: 2400, opacity: p }}>
      <div style={{ transform: `translateY(${(1 - p) * 80}px) rotateY(${rot}deg)`, transformOrigin: '0% 50%' }}>
        <Window scale={0.7}><Clip name="home" from={0} rate={1} /></Window>
      </div>
    </div>
  </Fill>
}

/* ---------- 1:40 insights callouts ---------- */
const Callout: React.FC<{ at: number; out: number; x: number; y: number; title: string; body: string }> = ({ at, out, x, y, title, body }) =>
  <div style={{ position: 'absolute', left: x, top: y, width: 430 }}>
    <Appear at={at} out={out}><div style={{ background: C.greenDeep, color: '#fff', borderRadius: 18, padding: '22px 26px 18px', boxShadow: '0 30px 60px -25px rgba(0,0,0,.5)' }}>
      <div style={{ fontSize: 28, fontWeight: 600, lineHeight: 1.2 }}>{title}</div>
      <div style={{ fontSize: 23, color: '#cfe3d7', marginTop: 8, lineHeight: 1.35 }}>{body}</div>
    </div></Appear>
  </div>

const Insights: React.FC = () => {
  return <Fill>
    <Requirements active={[3, 4]} done={[0, 1, 2, 5]} label="" />
    <div style={{ position: 'absolute', left: 90, top: 120 }}>
      <Window scale={0.86}><Clip name="insights" from={0.3} rate={1.05} zoom={[{ t: 0, s: 1, x: 720, y: 450 }, { t: 2.0, s: 1, x: 720, y: 450 }, { t: 2.9, s: 1.4, x: 470, y: 420 }, { t: 6.0, s: 1.4, x: 470, y: 420 }, { t: 7.2, s: 1.3, x: 1000, y: 380 }, { t: 9.6, s: 1.3, x: 1000, y: 380 }, { t: 10.5, s: 1, x: 720, y: 450 }, { t: 11.3, s: 1.3, x: 420, y: 520 }, { t: 14.6, s: 1.3, x: 420, y: 520 }, { t: 15.6, s: 1.2, x: 900, y: 300 }]} /></Window>
    </div>
    <Callout at={1.8} out={8.6} x={1400} y={170} title="Daily target = what's left ÷ days left" body="Worked out again on every entry, rounded up, counting today." />
    <Callout at={8.9} out={17.2} x={1400} y={170} title="About 15 coach rules" body="Overspend pace, category limits, goal ahead or behind, month-on-month rises, small buys, weekends, savings rate, streaks." />
    <Callout at={10.6} out={17.2} x={1400} y={500} title="Shares and safe spend" body="Each category's share of spending, and a safe amount per day that never promises more than is left." />
  </Fill>
}

/* ---------- 2:00 under the hood ---------- */
const H: React.FC<{ children: React.ReactNode; at: number; out: number }> = ({ children, at, out }) =>
  <Appear at={at} out={out}><div style={{ fontSize: 30, fontWeight: 600, color: C.green, marginBottom: 14 }}>Under the hood</div><div style={{ fontSize: 64, fontWeight: 700, letterSpacing: -1, lineHeight: 1.08 }}>{children}</div></Appear>

const Tile: React.FC<{ at: number; out: number; title: string; body: string }> = ({ at, out, title, body }) =>
  <Appear at={at} out={out}><div style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 20, padding: '26px 28px 22px', height: 170 }}>
    <div style={{ fontSize: 38, fontWeight: 700 }}>{title}</div><div style={{ fontSize: 24, color: C.ink3, marginTop: 6, lineHeight: 1.3 }}>{body}</div></div></Appear>

const CODE = `export function parsePaise(input: string) {
  // Accept friendly input such as "₹1,250.50" while
  // still rejecting signs, exponents and extra decimals.
  const amount = input.trim()
    .replace(/^₹\\s*/, '')
    .replace(/,(?=\\d{2,3}(?:\\D|$))/g, '')
  if (!/^(?:\\d+(?:\\.\\d{1,2})?|\\.\\d{1,2})$/.test(amount))
    return null
  const [whole, fraction = ''] = amount.split('.')
  const paise = Number(whole) * 100
    + Number(fraction.padEnd(2, '0'))
  return Number.isSafeInteger(paise) && paise > 0
    && paise <= MAX_PAISE ? paise : null
}`

const Tech: React.FC = () => {
  const t = useT()
  // section boundaries, relative to the scene (scene starts at 117.8)
  const A = [0, 6.9], B = [6.9, 13.3], Cc = [13.3, 21.1], D = [21.1, 28.1], E = [28.1, 34.6]
  const mono = 'ui-monospace, "DejaVu Sans Mono", monospace'
  return <Fill>
    {/* A: stack */}
    <div style={{ position: 'absolute', left: 140, top: 130, width: 1640 }}>
      <H at={A[0] + 0.2} out={A[1] - 0.5}>React and TypeScript, built with Vite</H>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24, marginTop: 56 }}>
        <Tile at={0.9} out={A[1] - 0.5} title="React 19" body="Interface and state, hash routing" />
        <Tile at={1.2} out={A[1] - 0.5} title="TypeScript" body="Pure, unit-tested money logic in finance.ts" />
        <Tile at={1.5} out={A[1] - 0.5} title="Vite" body="Static build, hosted on Vercel" />
        <Tile at={3.0} out={A[1] - 0.5} title="Hand-drawn SVG charts" body="No chart library; every chart has a screen-reader table" />
        <Tile at={3.3} out={A[1] - 0.5} title="Vyrn UI" body="MIT component library by Sanchay's creator: dialogs, toasts" />
        <Tile at={3.6} out={A[1] - 0.5} title="Hind typeface" body="Latin and Devanagari, self-hosted" />
      </div>
    </div>
    {/* B: privacy */}
    <div style={{ position: 'absolute', left: 140, top: 200, width: 700 }}>
      <H at={B[0] + 0.1} out={B[1] - 0.5}>Private by design</H>
      {[[Smartphone, 'Data stays in this browser', 'localStorage, key sanchay.ledger.v2'], [Lock, 'No account, no login', 'Nothing to sign up for'], [CloudOff, 'No server, no network calls', 'Works offline once installed']].map(([I, a, b], i) => {
        const Icon = I as typeof Lock
        return <Appear key={a as string} at={B[0] + 1.2 + i * 1.4} out={B[1] - 0.5}><div style={{ display: 'flex', gap: 22, alignItems: 'center', marginTop: 34 }}>
          <span style={{ width: 66, height: 66, borderRadius: 18, background: C.greenSoft, color: C.green, display: 'grid', placeItems: 'center', flex: 'none' }}><Icon size={34} /></span>
          <div><div style={{ fontSize: 36, fontWeight: 600 }}>{a as string}</div><div style={{ fontSize: 26, color: C.ink3 }}>{b as string}</div></div></div></Appear>
      })}
    </div>
    {t > B[0] - 0.2 && t < B[1] + 0.2 && <div style={{ position: 'absolute', left: 930, top: 170, opacity: prog(t, B[0] + 0.3, B[0] + 1.0) * (1 - prog(t, B[1] - 0.5, B[1])) }}>
      <Sequence from={f(B[0])} layout="none"><Window scale={0.62}><Clip name="about" from={2.2} rate={0.9} zoom={[{ t: 0, s: 1.6, x: 720, y: 330 }]} /></Window></Sequence>
      <div style={{ fontSize: 22, color: C.ink3, marginTop: 14 }}>The app's own About sheet</div>
    </div>}
    {/* C: challenge */}
    <div style={{ position: 'absolute', left: 140, top: 160, width: 760 }}>
      <H at={Cc[0] + 0.1} out={Cc[1] - 0.5}>The challenge: money maths</H>
      <Appear at={Cc[0] + 1.6} out={Cc[1] - 0.5}><div style={{ marginTop: 50, fontFamily: mono, fontSize: 36, color: C.red }}>0.1 + 0.2 = 0.30000000000000004</div>
        <div style={{ fontSize: 26, color: C.ink3, marginTop: 6 }}>Decimals in JavaScript can drift.</div></Appear>
      <Appear at={Cc[0] + 3.4} out={Cc[1] - 0.5}><div style={{ marginTop: 40, fontFamily: mono, fontSize: 36, color: C.green }}>10 paise + 20 paise = 30 paise</div>
        <div style={{ fontSize: 26, color: C.ink3, marginTop: 6 }}>Every amount is a whole number of paise. Dates use UTC.</div></Appear>
    </div>
    <div style={{ position: 'absolute', left: 960, top: 230, width: 830 }}>
      <Appear at={Cc[0] + 0.8} out={Cc[1] - 0.5}>
        <div style={{ fontSize: 22, color: C.ink3, marginBottom: 10 }}>src/finance.ts</div>
        <pre style={{ margin: 0, background: '#14201a', color: '#d8eadf', borderRadius: 18, padding: '28px 30px', fontFamily: mono, fontSize: 21, lineHeight: 1.5, whiteSpace: 'pre' }}>{CODE}</pre>
      </Appear>
    </div>
    {/* D: responsive and tested */}
    <div style={{ position: 'absolute', left: 140, top: 200, width: 900 }}>
      <H at={D[0] + 0.1} out={D[1] - 0.5}>Phone to desktop, tested</H>
      {[['53 unit tests', 'Vitest: parsing, totals, goals, every coach rule'], ['Browser tests', 'Playwright at 320, 390, 768 and 1440 px wide'], ['Accessibility scans', 'axe-core, WCAG 2.1 AA on every page and dialog']].map(([a, b], i) =>
        <Appear key={a} at={D[0] + 2.4 + i * 0.9} out={D[1] - 0.5}><div style={{ display: 'flex', gap: 20, alignItems: 'center', marginTop: 34 }}>
          <span style={{ width: 54, height: 54, borderRadius: 27, background: C.green, color: '#fff', display: 'grid', placeItems: 'center', flex: 'none' }}><Check size={30} strokeWidth={3} /></span>
          <div><div style={{ fontSize: 36, fontWeight: 600 }}>{a}</div><div style={{ fontSize: 26, color: C.ink3 }}>{b}</div></div></div></Appear>)}
    </div>
    {t > D[0] - 0.2 && t < D[1] + 0.2 && <div style={{ position: 'absolute', left: 1240, top: 100, opacity: prog(t, D[0] + 0.2, D[0] + 0.9) * (1 - prog(t, D[1] - 0.5, D[1])), transform: `translateY(${(1 - prog(t, D[0], D[0] + 1)) * 60}px)` }}>
      <Sequence from={f(D[0])} layout="none"><Phone scale={0.93}><Clip name="mobile" from={0.3} rate={1.15} w={390} h={844} /></Phone></Sequence>
    </div>}
    {/* E: AI disclosure */}
    <div style={{ position: 'absolute', left: 140, top: 190, width: 1640 }}>
      <H at={E[0] + 0.1} out={E[1] + 1}>Built with AI assistance, openly</H>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24, marginTop: 56 }}>
        <Tile at={E[0] + 1.0} out={E[1] + 1} title="OpenAI Codex" body="Helped build the first version" />
        <Tile at={E[0] + 1.5} out={E[1] + 1} title="Claude Code" body="Audit, redesign, coach rules, tests, documentation" />
        <Appear at={E[0] + 3.4} out={E[1] + 1}><div style={{ background: C.greenDeep, color: '#fff', borderRadius: 20, padding: '26px 28px 22px', height: 170 }}>
          <div style={{ fontSize: 38, fontWeight: 700 }}>No AI in the app</div><div style={{ fontSize: 24, color: '#cfe3d7', marginTop: 6, lineHeight: 1.3 }}>No model, no network calls. The coach is plain TypeScript rules.</div></div></Appear>
      </div>
    </div>
  </Fill>
}

/* ---------- 2:32 closing ---------- */
const Closing: React.FC = () => {
  const t = useT()
  const end = prog(t, 6.6, 7.4, easeInOut)
  return <Fill>
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: 1 - end }}>
      <Appear at={0.3}><div style={{ fontSize: 30, fontWeight: 600, color: C.green, textAlign: 'center' }}>What's next</div></Appear>
      <Appear at={0.6}><div style={{ fontSize: 70, fontWeight: 700, letterSpacing: -1, textAlign: 'center', marginTop: 10 }}>Optional encrypted sync</div></Appear>
      <Appear at={1.4}><div style={{ display: 'flex', alignItems: 'center', gap: 50, marginTop: 70, color: C.greenDeep }}>
        <Smartphone size={110} strokeWidth={1.5} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 120, height: 4, borderRadius: 2, background: `linear-gradient(90deg, ${C.green} ${prog(t, 1.8, 3.4) * 100}%, ${C.line} 0)` }} />
          <span style={{ width: 84, height: 84, borderRadius: 42, background: C.greenSoft, display: 'grid', placeItems: 'center' }}><Lock size={42} /></span>
          <div style={{ width: 120, height: 4, borderRadius: 2, background: `linear-gradient(90deg, ${C.green} ${prog(t, 2.6, 4.2) * 100}%, ${C.line} 0)` }} />
        </div>
        <Laptop size={120} strokeWidth={1.5} />
      </div></Appear>
      <Appear at={2.4}><div style={{ fontSize: 32, color: C.ink3, marginTop: 50, textAlign: 'center' }}>Move a ledger between phone and laptop, still private by default.</div></Appear>
    </div>
    <AbsoluteFill style={{ background: C.greenDeep, opacity: end, alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
      {t > 6.4 && <Sequence from={f(6.6)} layout="none"><div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ borderRadius: 42, boxShadow: '0 0 0 2px rgba(255,255,255,.2)' }}><Logo size={150} animate at={0} /></div>
        <Appear at={0.4}><div style={{ fontSize: 120, fontWeight: 700, letterSpacing: -2, marginTop: 34 }}>Sanchay.</div></Appear>
        <div style={{ display: 'flex', gap: 26, fontSize: 64, fontWeight: 500, marginTop: 10 }}>
          <Appear at={1.4}><span style={{ color: '#cfe3d7' }}>Small savings.</span></Appear>
          <Appear at={2.1}><span>Big dreams.</span></Appear>
        </div>
        <Appear at={3.4}><div style={{ fontSize: 26, color: '#a9c9b6', marginTop: 70 }}>IAIB 2026 submission</div></Appear>
      </div></Sequence>}
    </AbsoluteFill>
  </Fill>
}

const RefreshFlash: React.FC = () => {
  const t = useT()
  const o = interpolate(t, [0, 0.12, 0.45], [0, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  return <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 104, height: 810, background: `rgba(255,255,255,${o * 0.9})` }} />
  </AbsoluteFill>
}

const Badge: React.FC<{ text: string; at: number; out: number }> = ({ text, at, out }) =>
  <div style={{ position: 'absolute', right: (1920 - 1440 * 0.9) / 2, top: 104 + 810 + 12 }}>
    <Appear at={at} out={out} dy={10}><div style={{ background: C.greenDeep, color: '#fff', fontSize: 24, fontWeight: 600, padding: '6px 16px 3px', borderRadius: 999 }}>{text}</div></Appear>
  </div>

export const Film: React.FC = () => {
  const frame = useCurrentFrame()
  const dialog: Zoom = { t: 0, s: 1.32, x: 720, y: 450 }
  return <AbsoluteFill style={{ background: C.bg, fontFamily: font }}>
    <Sequence {...span('problem', 0.2)}><Problem /></Sequence>
    <Sequence {...span('logo', 0.3)}><LogoReveal /></Sequence>
    <Sequence {...span('intro')}><Intro /></Sequence>

    <Sequence {...span('log')}><Shot name="log" from={0.6} rate={1.45} active={[0]} done={[]} title="Adding an expense and income"
      zoom={[{ t: 0, s: 1, x: 720, y: 450 }, { t: 1.4, s: 1, x: 720, y: 450 }, { ...dialog, t: 2.3 }, { ...dialog, t: 6.8 }, { t: 7.6, s: 1.25, x: 300, y: 250 }, { t: 8.8, s: 1.25, x: 300, y: 250 }, { t: 9.8, s: 1, x: 720, y: 450 }, { t: 10.6, s: 1, x: 720, y: 450 }, { ...dialog, t: 11.4 }, { ...dialog, t: 16.0 }, { t: 16.9, s: 1.25, x: 300, y: 250 }]} /></Sequence>
    <Sequence {...span('validate')}><Shot name="validate" from={3.3} rate={1.4} active={[0]} done={[]} title="Validation before saving" zoom={[{ ...dialog, t: 0, s: 1.36, y: 450 }]} /></Sequence>
    <Sequence {...span('persist')}>
      <Sequence durationInFrames={f(2.6)}><Shot name="persist" from={0} rate={1} active={[0, 5]} done={[]} title="Saved on this device" zoom={[{ t: 0, s: 1.2, x: 520, y: 300 }]} /></Sequence>
      <Sequence from={f(2.6)}><Shot name="persist2" from={0} rate={1} active={[0, 5]} done={[]} title="After a page refresh: still there" zoom={[{ t: 0, s: 1.2, x: 520, y: 300 }]} /><RefreshFlash /></Sequence>
      <Badge text="Page refreshed" at={2.7} out={5.4} />
    </Sequence>
    <Sequence {...span('historyA')}><Shot name="history" from={0.5} rate={1.25} active={[5]} done={[0]} title="History: search and filters" zoom={[{ t: 0, s: 1, x: 720, y: 450 }, { t: 2.6, s: 1, x: 720, y: 450 }, { t: 3.6, s: 1.4, x: 720, y: 300 }]} /></Sequence>
    <Sequence {...span('historyB')}><Shot name="history" from={12.0} rate={1.7} active={[5]} done={[0]} title="Edit, delete, undo" zoom={[{ t: 0, s: 1.3, x: 720, y: 420 }]} /></Sequence>
    <Sequence {...span('dashboard')}><Shot name="home" from={5.6} rate={1.4} active={[1, 2]} done={[0, 5]} title="Dashboard and spending charts" zoom={[{ t: 5.6, s: 1.15, x: 520, y: 450 }, { t: 19, s: 1.15, x: 520, y: 450 }]} /></Sequence>
    <Sequence {...span('goal')}>
      <Sequence durationInFrames={f(7.5)}><Shot name="goal" from={0.5} rate={1.65} active={[3]} done={[0, 1, 2, 5]} title="Creating a dated savings goal" zoom={[{ t: 0.5, s: 1, x: 720, y: 450 }, { t: 1.6, s: 1, x: 720, y: 450 }, { t: 2.6, s: 1.5, x: 720, y: 420 }, { t: 10.2, s: 1.5, x: 720, y: 420 }, { t: 11.2, s: 1.3, x: 1080, y: 330 }]} /></Sequence>
      <Sequence from={f(7.3)}><Shot name="goal" from={16.0} rate={1.0} active={[3]} done={[0, 1, 2, 5]} title="Progress and milestones" zoom={[{ t: 16.0, s: 1, x: 720, y: 450 }, { t: 17.3, s: 1, x: 720, y: 450 }, { t: 18.0, s: 1.35, x: 480, y: 600 }]} /></Sequence>
    </Sequence>
    <Sequence {...span('insights')}><Insights /></Sequence>
    <Sequence {...span('tech')}><Tech /></Sequence>
    <Sequence {...span('closing', 0)}><Closing /></Sequence>

    <Captions />
    <Audio src={staticFile('music.wav')} volume={musicVolume} />
    {narration.map(n => <Sequence key={n.key} from={f(n.start)} durationInFrames={f(n.dur + 0.5)}><Audio src={staticFile('vo/' + n.file)} volume={1} /></Sequence>)}
    <span style={{ display: 'none' }}>{frame}</span>
  </AbsoluteFill>
}
