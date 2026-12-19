"""Original ambient score for the Sanchay launch film, synthesised from scratch with numpy.
Run: python compose.py out.wav  (needs numpy and soundfile)"""
import sys, numpy as np, soundfile as sf
SR = 44100
DUR = 166.0
N = int(SR * DUR)
rng = np.random.default_rng(7)
out = np.zeros((N, 2))
BPM = 80; BEAT = 60 / BPM; BAR = 4 * BEAT  # 3 s per bar

def hz(m): return 440 * 2 ** ((m - 69) / 12)

def env_adsr(n, a, r):
    e = np.ones(n); A = min(n, int(a * SR)); R = min(n - A, int(r * SR))
    if A: e[:A] = np.linspace(0, 1, A) ** 2
    if R: e[n - R:] *= np.linspace(1, 0, R) ** 2
    return e

def pad(start, dur, notes, amp):
    s = int(start * SR); n = int(dur * SR); t = np.arange(n) / SR
    sig = np.zeros((n, 2))
    for m in notes:
        for det, pan in ((-0.07, 0.25), (0.07, 0.75), (0.0, 0.5)):
            f = hz(m + det)
            w = np.zeros(n)
            for k, a in ((1, 1), (2, .35), (3, .12), (4, .05)):
                w += a * np.sin(2 * np.pi * f * k * t + rng.uniform(0, 6.28))
            w *= 1 + 0.15 * np.sin(2 * np.pi * 0.13 * t + rng.uniform(0, 6))
            sig[:, 0] += w * (1 - pan); sig[:, 1] += w * pan
    sig *= (env_adsr(n, min(2.5, dur / 3), min(3.0, dur / 2.5)) * amp / len(notes))[:, None]
    e = min(N, s + n); out[s:e] += sig[: e - s]

def pluck(start, m, amp, pan=0.5, decay=1.6):
    s = int(start * SR); n = int(3.5 * SR); t = np.arange(n) / SR
    f = hz(m)
    w = (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t) * np.exp(-t * 6) + .08 * np.sin(6 * np.pi * f * t) * np.exp(-t * 9))
    w *= np.exp(-t * decay) * np.minimum(1, t / 0.004)
    e = min(N, s + n)
    out[s:e, 0] += (w * amp * (1 - pan))[: e - s]; out[s:e, 1] += (w * amp * pan)[: e - s]

def sub(start, dur, m, amp):
    s = int(start * SR); n = int(dur * SR); t = np.arange(n) / SR
    w = np.sin(2 * np.pi * hz(m) * t) * env_adsr(n, 0.8, 1.5) * amp
    e = min(N, s + n); out[s:e] += w[: e - s, None]

# Chord progression (MIDI). Bm7  Gmaj7  Dmaj9  A6sus
PROG = [([47, 59, 62, 66, 69], 47), ([43, 59, 62, 66, 71], 43), ([50, 57, 62, 64, 66, 69], 50), ([45, 57, 61, 64, 66, 71], 45)]
ARP = [[71, 74, 78, 81], [71, 74, 78, 83], [74, 76, 78, 81], [73, 76, 78, 83]]

# Section intensity by time: (start, pad amp, pluck amp, sub amp)
def level(t):
    if t < 13: return .55, 0.0, .0          # the problem: pad only
    if t < 19: return .75, .10, .18          # logo reveal swell
    if t < 115: return .6, .16, .22          # product
    if t < 152: return .5, .12, .18          # under the hood, calmer
    return .7, .16, .24                      # closing

bar = 0; t = 0.0
while t < DUR - 2:
    chord, root = PROG[bar % 4]
    pa, pl, sb = level(t)
    pad(t, BAR * 1.25, chord, pa)
    if sb: sub(t, BAR, root - 12 if root > 40 else root, sb)
    if pl:
        notes = ARP[bar % 4]
        for i in range(8):
            if rng.random() < (0.85 if i % 2 == 0 else 0.55):
                pluck(t + i * BEAT / 2, notes[(i * 3 + bar) % 4], pl * (1 if i % 2 == 0 else .7), pan=.3 + .4 * rng.random())
    bar += 1; t += BAR

# Bell at the logo reveal and the final title
for when in (14.6, 159.4):
    for m, a in ((86, .12), (90, .08), (93, .06), (74, .1)):
        pluck(when, m, a, .5, decay=0.7)

# Simple reverb: convolve with decaying stereo noise
ir_n = int(2.8 * SR); it = np.arange(ir_n) / SR
ir = rng.standard_normal((ir_n, 2)) * np.exp(-it * 2.4)[:, None]; ir[:, :] *= 0.012
def fftconv(x, h):
    L = len(x) + len(h) - 1; F = 1 << (L - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, F) * np.fft.rfft(h, F), F)[: len(x)]
wet = np.stack([fftconv(out[:, c], ir[:, c]) for c in range(2)], 1)
mix = out * 0.75 + wet * 0.9
# gentle low-pass (one pole) to keep it soft under the voice
a = np.exp(-2 * np.pi * 5500 / SR)
from itertools import accumulate
for c in range(2):
    y = np.empty(N); prev = 0.0; x = mix[:, c]
    # vectorised IIR via scipy-free loop in chunks
    import numpy as _np
    y = _np.frompyfunc(lambda p, v: a * p + (1 - a) * v, 2, 1).accumulate(x, dtype=object).astype(float)
    mix[:, c] = y
# fades
fi = int(1.5 * SR); fo = int(5 * SR)
mix[:fi] *= np.linspace(0, 1, fi)[:, None] ** 2
mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5
mix /= np.max(np.abs(mix)) + 1e-9
mix *= 0.89
sf.write(sys.argv[1], mix.astype(np.float32), SR)
print('ok', mix.shape[0] / SR)
