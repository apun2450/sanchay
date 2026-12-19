import manifest from './vo-manifest.json'
import clips from './clips.json'

export const FPS = 30
export const TOTAL = 164.5
export const f = (s: number) => Math.round(s * FPS)

type Line = { seg: string; i: number; text: string; file: string; dur: number }
const lines = manifest as Line[]
export const clipInfo = clips as Record<string, { duration: number; marks: Record<string, number> }>

/** When each narration line starts, in seconds of the film. */
const starts: Record<string, number> = {
  problem_0: 0.8, problem_1: 5.0, problem_2: 9.2,
  intro_0: 19.9, intro_1: 24.2, intro_2: 27.5,
  log_0: 34.2, log_1: 41.4,
  validate_0: 46.6,
  persist_0: 56.5,
  history_0: 62.0, history_1: 65.3, history_2: 73.4,
  dashboard_0: 80.5,
  goal_0: 89.8,
  insights_0: 100.5, insights_1: 108.3,
  tech_0: 118.2, tech_1: 124.9, tech_2: 131.3, tech_3: 139.1, tech_4: 146.1,
  closing_0: 153.0, closing_1: 159.6,
}

export const narration = lines.map(l => ({ ...l, key: `${l.seg}_${l.i}`, start: starts[`${l.seg}_${l.i}`], end: starts[`${l.seg}_${l.i}`] + l.dur }))

/** Captions: one line each, split at a comma or full stop when a sentence is long. */
const LIMIT = 68
/** Split a sentence into caption-sized pieces, preferring punctuation, else the middle. */
function split(text: string): string[] {
  if (text.length <= LIMIT) return [text]
  const words = text.split(' ')
  let best = -1, bestScore = Infinity
  for (let i = 1; i < words.length; i++) {
    const left = words.slice(0, i).join(' '), right = words.slice(i).join(' ')
    const punct = /[,.?!]$/.test(words[i - 1])
    const score = Math.abs(left.length - right.length) - (punct ? 25 : 0) + (left.length > LIMIT || right.length > LIMIT ? 40 : 0)
    if (score < bestScore) { bestScore = score; best = i }
  }
  return [...split(words.slice(0, best).join(' ')), ...split(words.slice(best).join(' '))]
}

export const captions = narration.flatMap(n => {
  const chunks = split(n.text)
  const total = chunks.reduce((a, c) => a + c.length, 0)
  let t = n.start
  return chunks.map((c, i) => {
    const d = n.dur * c.length / total
    const out = { text: c, start: t, end: i === chunks.length - 1 ? n.end + 0.3 : t + d }
    t += d
    return out
  })
})

export const scenes = {
  problem: [0, 14.4], logo: [14.4, 19.5], intro: [19.5, 33.6],
  log: [33.6, 46.0], validate: [46.0, 56.0], persist: [56.0, 61.6],
  historyA: [61.6, 70.6], historyB: [70.6, 80.0], dashboard: [80.0, 88.9], goal: [88.9, 100.0],
  insights: [100.0, 117.8], tech: [117.8, 152.4], closing: [152.4, TOTAL],
} as const

for (const n of narration) if (Number.isNaN(n.start)) throw new Error('no start for ' + n.key)
for (let i = 1; i < narration.length; i++) if (narration[i].start < narration[i - 1].end + 0.2) throw new Error('narration overlaps at ' + narration[i].key)
