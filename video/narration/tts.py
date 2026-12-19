# Narration generator used for the launch film. Paths are for the recording machine; adjust before rerunning.
import json, sys, soundfile as sf, numpy as np
from kokoro_onnx import Kokoro
d = '/tmp/claude-0/s/706153327503/scratchpad/tts/'
k = Kokoro(d+'kokoro-v1.0.onnx', d+'voices-v1.0.bin')
voice = sys.argv[1]; speed = float(sys.argv[2]); out = sys.argv[3]
segs = json.load(open('/home/user/sanchay/video/narration/script.json'))
import os; os.makedirs(out, exist_ok=True)
manifest = []
for s in segs:
    for i, line in enumerate(s['lines']):
        # pronunciation help
        say = line.replace('Sanchay', 'Sunchay').replace('paise', 'pie-say').replace('Vitest', 'Veetest').replace('Vite,', 'Veet,')
        samples, sr = k.create(say, voice=voice, speed=speed, lang='en-us')
        # trim silence
        a = np.abs(samples); idx = np.where(a > 0.01)[0]
        samples = samples[max(0, idx[0]-int(.03*sr)): idx[-1]+int(.08*sr)]
        fn = f"{s['id']}_{i}.wav"
        sf.write(os.path.join(out, fn), samples, sr)
        manifest.append({'seg': s['id'], 'i': i, 'text': line, 'file': fn, 'dur': len(samples)/sr})
json.dump(manifest, open(os.path.join(out, 'manifest.json'), 'w'), indent=1)
tot = sum(m['dur'] for m in manifest)
print('total speech', round(tot,1))
for s in segs: print(s['id'], round(sum(m['dur'] for m in manifest if m['seg']==s['id']),1))
