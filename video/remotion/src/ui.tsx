import React from 'react'
import { AbsoluteFill, Easing, Freeze, interpolate, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion'
import { clipInfo, FPS } from './timeline'

export const C = {
  bg: '#f3f4f2', ink: '#15191a', ink2: '#454c4f', ink3: '#636b6e', line: '#e3e5e1',
  green: '#1f7a4d', greenDeep: '#134e33', greenSoft: '#e4f2ea', night: '#0d2419', blue: '#5b7fd6', red: '#c2352b',
}
export const font = 'Hind, system-ui, sans-serif'
export const ease = Easing.bezier(0.22, 1, 0.36, 1)
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1)

export const useT = () => useCurrentFrame() / FPS

/** 0→1 over [a, b] seconds with a soft ease. */
export const prog = (t: number, a: number, b: number, e = ease) => interpolate(t, [a, b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e })

export const Appear: React.FC<{ at: number; dur?: number; dy?: number; out?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, dur = 0.7, dy = 24, out, children, style }) => {
  const t = useT()
  const p = prog(t, at, at + dur)
  const o = out === undefined ? 1 : 1 - prog(t, out, out + 0.45, easeInOut)
  return <div style={{ opacity: p * o, transform: `translateY(${(1 - p) * dy}px)`, ...style }}>{children}</div>
}

export type Zoom = { t: number; s: number; x: number; y: number }

/** A real screen recording, played from `from` seconds at `rate`, with optional zoom keyframes (clip seconds, clip pixels). */
export const Clip: React.FC<{ name: string; from?: number; rate?: number; zoom?: Zoom[]; w?: number; h?: number }> = ({ name, from = 0, rate = 1, zoom = [], w = 1440, h = 900 }) => {
  const t = useT()
  const frame = useCurrentFrame()
  const limit = (clipInfo[name]?.duration ?? 999) - 0.12
  const ct = Math.min(limit, from + t * rate)
  const freezeAt = Math.floor((limit - from) / rate * FPS)
  let s = 1, x = w / 2, y = h / 2
  if (zoom.length) {
    const ts = zoom.map(z => z.t)
    const opt = { extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const, easing: easeInOut }
    if (zoom.length === 1) ({ s, x, y } = zoom[0])
    else {
      s = interpolate(ct, ts, zoom.map(z => z.s), opt)
      x = interpolate(ct, ts, zoom.map(z => z.x), opt)
      y = interpolate(ct, ts, zoom.map(z => z.y), opt)
    }
  }
  // keep the zoomed view inside the frame
  const tx = Math.min(0, Math.max(w - w * s, w / 2 - x * s))
  const ty = Math.min(0, Math.max(h - h * s, h / 2 - y * s))
  return <div style={{ width: w, height: h, overflow: 'hidden', position: 'relative', background: '#f3f4f2' }}>
    <div style={{ width: w, height: h, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${s})` }}>
      {frame >= freezeAt
        ? <Freeze frame={freezeAt}><OffthreadVideo src={staticFile(`clips/${name}.mp4`)} trimBefore={Math.round(from * FPS)} playbackRate={rate} muted style={{ width: w, height: h, display: 'block' }} /></Freeze>
        : <OffthreadVideo src={staticFile(`clips/${name}.mp4`)} trimBefore={Math.round(from * FPS)} playbackRate={rate} muted style={{ width: w, height: h, display: 'block' }} />}
    </div>
  </div>
}

/** A plain rounded window around a recording. */
export const Window: React.FC<{ scale?: number; children: React.ReactNode; style?: React.CSSProperties; w?: number; h?: number; radius?: number }> = ({ scale = 1, children, style, w = 1440, h = 900, radius = 18 }) =>
  <div style={{ width: w * scale, height: h * scale, borderRadius: radius, overflow: 'hidden', boxShadow: '0 2px 6px rgba(20,25,26,.08), 0 40px 80px -30px rgba(20,25,26,.45)', border: '1px solid rgba(20,25,26,.08)', background: '#fff', ...style }}>
    <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0', width: w, height: h }}>{children}</div>
  </div>

export const Phone: React.FC<{ children: React.ReactNode; scale?: number }> = ({ children, scale = 1 }) =>
  <div style={{ width: (390 + 28) * scale, height: (844 + 28) * scale, borderRadius: 64 * scale, background: '#15191a', padding: 14 * scale, boxShadow: '0 40px 80px -30px rgba(20,25,26,.55)' }}>
    <div style={{ width: 390 * scale, height: 844 * scale, borderRadius: 52 * scale, overflow: 'hidden' }}>
      <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0', width: 390, height: 844 }}>{children}</div>
    </div>
  </div>

export const Logo: React.FC<{ size: number; t?: number; animate?: boolean; at?: number }> = ({ size, animate = false, at = 0 }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const sp = (d: number) => animate ? spring({ frame: frame - (at + d) * fps, fps, config: { damping: 14, stiffness: 110 } }) : 1
  const box = sp(0), c1 = sp(0.25), c2 = sp(0.4), c3 = sp(0.55)
  return <svg width={size} height={size} viewBox="0 0 48 48" style={{ transform: `scale(${0.6 + 0.4 * box})`, opacity: Math.min(1, box * 1.5) }}>
    <rect width="48" height="48" rx="14" fill="#134E33" />
    <g style={{ transform: `translateY(${(1 - c3) * 10}px)`, opacity: c3 }}><path d="M14 30.5c0 3 4.5 5.5 10 5.5s10-2.5 10-5.5" fill="none" stroke="#F3F4F2" strokeWidth="2.6" strokeLinecap="round" /></g>
    <g style={{ transform: `translateY(${(1 - c2) * 10}px)`, opacity: c2 * .75 }}><path d="M14 24.5c0 3 4.5 5.5 10 5.5s10-2.5 10-5.5" fill="none" stroke="#F3F4F2" strokeWidth="2.6" strokeLinecap="round" /></g>
    <g style={{ transform: `translateY(${(1 - c1) * -12}px)`, opacity: c1 }}>
      <ellipse cx="24" cy="18.5" rx="10" ry="5.5" fill="#F3F4F2" />
      <path d="M24 15.6v5.8M21.4 18.5h5.2" stroke="#134E33" strokeWidth="2" strokeLinecap="round" />
    </g>
  </svg>
}

export const Fill: React.FC<{ bg?: string; children?: React.ReactNode; style?: React.CSSProperties }> = ({ bg = C.bg, children, style }) =>
  <AbsoluteFill style={{ background: bg, fontFamily: font, color: C.ink, ...style }}>{children}</AbsoluteFill>
