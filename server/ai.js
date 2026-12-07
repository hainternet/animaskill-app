// Calls to Claude (script and frames) and ElevenLabs (voiceover).
// Each falls back to canned output when its API key is missing, so the whole flow runs locally.

import { mockScript, mockFrames, mockWords, mockWav } from './mock.js';

const CLAUDE_URL = 'https://api.anthropic.com/v1/messages';

async function claudeJson(env, system, user) {
  const res = await fetch(CLAUDE_URL, {
    method: 'POST',
    headers: {
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: env.CLAUDE_MODEL || 'claude-sonnet-5-5',
      max_tokens: 16000,
      system,
      messages: [{ role: 'user', content: user }],
    }),
  });
  if (!res.ok) throw new Error(`Claude: ${res.status} ${await res.text()}`);
  const data = await res.json();
  const text = data.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  const json = text.match(/\{[\s\S]*\}/);
  if (!json) throw new Error('Claude did not return JSON');
  return { result: JSON.parse(json[0]), usage: data.usage };
}

const brandSystem = (brand, task) => `You are the motion studio assistant for Animaskill, working for the brand "${brand.name}".
Follow this brand's motion skill. It was written for the studio's After Effects workflow; use its brand layer
(voice, claims rules, colours, type, motifs, layout, safe zones, frame rules) and ignore tool-specific steps.

<brand_skill>
${brand.skill_md}
</brand_skill>

${task}

Reply with one JSON object only, no prose around it.`;

// ---------- Script ----------
export async function writeScript(env, brand, { brief, previous, feedback }) {
  if (!env.ANTHROPIC_API_KEY) return { ...mockScript(brief, feedback), mock: true };
  const task = `Task: write the voiceover script for a short vertical video (1080x1920, about 15 seconds unless the brief says otherwise),
in the brand's language. Keep it speakable: short lines, one idea per line, every claim allowed by the skill's claims rules.
JSON shape: {"title": short internal title in English, "text": the script with one line per line break, "notes": one or two sentences in English for the customer about the choices}`;
  const user = previous
    ? `Brief: ${brief}\n\nCurrent script:\n${previous}\n\nRequested changes: ${feedback}\nRevise the script.`
    : `Brief or draft from the customer:\n${brief}`;
  const { result, usage } = await claudeJson(env, brandSystem(brand, task), user);
  return { ...result, usage };
}

// ---------- Voiceover ----------
// Two takes from ElevenLabs with character timings, turned into word timings for the storyboard.
export async function voiceTakes(env, db, brand, videoId, text) {
  const takes = [];
  for (let i = 0; i < 2; i++) {
    if (!env.ELEVENLABS_API_KEY || !brand.voice_id) {
      const seconds = Math.max(8, Math.min(20, text.split(/\s+/).length * 0.55));
      const url = await db.putAudio(`${videoId}/take-${Date.now()}-${i + 1}.wav`, mockWav(seconds, 330 + i * 60), 'audio/wav');
      takes.push({ url, duration: +seconds.toFixed(1), words: mockWords(text, seconds), voice: 'Mock voice', mock: true });
      continue;
    }
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${brand.voice_id}/with-timestamps?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: { 'xi-api-key': env.ELEVENLABS_API_KEY, 'content-type': 'application/json' },
        body: JSON.stringify({ text, model_id: env.ELEVENLABS_MODEL || 'eleven_v4', seed: 1000 + i * 37 }),
      },
    );
    if (!res.ok) throw new Error(`ElevenLabs: ${res.status} ${await res.text()}`);
    const data = await res.json();
    const bytes = Uint8Array.from(atob(data.audio_base64), (c) => c.charCodeAt(0));
    const url = await db.putAudio(`${videoId}/take-${Date.now()}-${i + 1}.mp3`, bytes, 'audio/mpeg');
    const words = wordsFromAlignment(data.alignment || data.normalized_alignment);
    takes.push({ url, duration: words.length ? words[words.length - 1].end : 0, words, voice: brand.voice_name || 'Brand voice' });
  }
  return takes;
}

function wordsFromAlignment(a) {
  if (!a) return [];
  const words = [];
  let cur = null;
  a.characters.forEach((ch, i) => {
    if (/\s/.test(ch)) {
      if (cur) words.push(cur);
      cur = null;
      return;
    }
    if (!cur) cur = { w: '', start: a.character_start_times_seconds[i], end: 0 };
    cur.w += ch;
    cur.end = a.character_end_times_seconds[i];
  });
  if (cur) words.push(cur);
  return words.map((w) => ({ ...w, start: +w.start.toFixed(2), end: +w.end.toFixed(2) }));
}

// ---------- Storyboard frames ----------
export async function designFrames(env, brand, { script, words, previous, feedback }) {
  if (!env.ANTHROPIC_API_KEY) return { frames: mockFrames(words, feedback), mock: true };
  const task = `Task: design the storyboard for this video: 4 to 6 key frames, each one a still of the moment it covers,
timed to the approved voiceover (use the word timings; frames cover the whole voiceover with no gaps).
Each frame is HTML for a 1080x1920 canvas: one root <div> exactly 1080px by 1920px, inline styles only, no scripts,
no external images (draw logos and shapes with HTML/CSS or inline SVG; use a clear placeholder box for a real logo or photo).
Fonts: you may use Google Fonts families by name (they are preloaded: Noto Sans Hebrew, Heebo, Rubik, Assistant, Inter);
use dir="rtl" for Hebrew. Respect the skill's safe zones and readability rules. Make it look like the brand's real frames.
JSON shape: {"frames": [{"start": seconds, "end": seconds, "line": the words spoken in this frame, "description": one sentence in English on what animates, "html": "..."}]}`;
  const timing = words.map((w) => `${w.w}@${w.start}-${w.end}`).join(' ');
  let user = `Approved script:\n${script}\n\nWord timings (word@start-end seconds):\n${timing}`;
  if (previous) {
    user += `\n\nCurrent frames (JSON):\n${JSON.stringify(previous.map(({ id, ...f }) => ({ id, ...f })))}\n\nRequested changes:\n${feedback}\nRevise only what the changes ask for; keep the other frames as they are.`;
  }
  const { result, usage } = await claudeJson(env, brandSystem(brand, task), user);
  return { frames: result.frames.map((f, i) => ({ id: `f${i + 1}`, ...f })), usage };
}
