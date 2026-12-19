// Turns screencast frames (variable timing) into constant 30 fps MP4 clips.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
const [IN, OUT] = process.argv.slice(2)
fs.mkdirSync(OUT, { recursive: true })
const marks = {}
for (const name of fs.readdirSync(IN)) {
  const dir = path.join(IN, name)
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'frames.json')))
  const fr = meta.frames
  let list = ''
  for (let i = 0; i < fr.length; i++) {
    const dur = i + 1 < fr.length ? fr[i + 1].t - fr[i].t : Math.max(0.1, (meta.tEnd ?? fr[i].t + 0.5) - fr[i].t)
    list += `file '${path.resolve(dir, fr[i].f)}'\nduration ${dur.toFixed(4)}\n`
  }
  list += `file '${path.resolve(dir, fr.at(-1).f)}'\n`
  fs.writeFileSync(path.join(dir, 'list.txt'), list)
  const out = path.join(OUT, name + '.mp4')
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'),
    '-vf', 'fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-preset', 'slow', '-crf', '12', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out])
  // marks are wall-clock seconds from start(); first frame arrives ~immediately after
  const first = fr[0].t - meta.t0
  marks[name] = { duration: (meta.tEnd ?? fr.at(-1).t + 0.5) - fr[0].t, marks: Object.fromEntries(meta.marks.map(m => [m.label, +(m.t - first).toFixed(2)])) }
  console.log(name, marks[name])
}
fs.writeFileSync(path.join(OUT, 'clips.json'), JSON.stringify(marks, null, 1))
