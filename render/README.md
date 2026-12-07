# Animaskill renderer (Remotion)

Turns a scene spec (JSON) into the storyboard frames and the finished MP4.
The same spec drives both, so what the customer approves as frames is exactly what animates.

```bash
cd render && npm install
# put voice.wav, music.wav and logo.png in public/ (client assets are not in git)
npm run render -- specs/orens-site-manager.json out
```

- `src/elements.jsx` - the element library (text sweep, ס ring, stamp, chips, scaffold drop, form, logo...),
  following the house motion rules. Brand colours come from the spec.
- `src/Video.jsx` - scenes, transitions (blur dissolve, ring reveal), camera push and jolt, audio.
- `specs/orens-site-manager.json` - the Orens site manager video, timed to the approved voiceover.

Set `BROWSER` to a Chrome / headless shell path if Remotion can't download its own.
Normalise loudness after rendering (constant gain, no limiter on the voice).
