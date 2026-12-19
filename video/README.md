# Sanchay launch film (IAIB 2026)

`sanchay-launch.mp4`: 1920×1080, 30 fps, H.264 + AAC, 2:44.5, with narration, burnt-in captions and music.

Everything in it is produced from this repository:

| Part | How it was made |
| --- | --- |
| App footage | `capture/capture.mjs` drives the real production build (`npm run build && npm run preview`) with Playwright and records it with the Chrome DevTools screencast. `capture/build-clips.mjs` turns the frames into 30 fps clips. Nothing is mocked: the cursor is an overlay that follows real mouse events. |
| Narration | `narration/script.json`, spoken by Kokoro (open-weight TTS, Apache-2.0, run locally via `kokoro-onnx`, voice `af_heart`). |
| Music | `music/compose.py`, an original ambient piece synthesised from scratch with numpy. |
| Edit, captions, motion graphics | Remotion project in `remotion/` (`src/Film.tsx`, timing in `src/timeline.ts`). |

## Rebuild

```sh
npm ci && npm run build && npx vite preview --port 4173 &
node video/capture/capture.mjs /tmp/frames
node video/capture/build-clips.mjs /tmp/frames video/remotion/public/clips
cp video/remotion/public/clips/clips.json video/remotion/src/clips.json
# narration: pip install kokoro-onnx soundfile; download kokoro-v1.0.onnx and voices-v1.0.bin
#   from github.com/thewh1teagle/kokoro-onnx releases; write WAVs to remotion/public/vo
#   and the manifest to remotion/src/vo-manifest.json
python video/music/compose.py video/remotion/public/music.wav
cd video/remotion && npm i && npx remotion render src/index.ts SanchayLaunch out/sanchay-launch.mp4 --crf=16
```

The demo ledger is generated relative to the recording date, so amounts on screen depend on the day it was recorded.
