// A brand's voice options (up to 3 ElevenLabs voices) and their free preview samples.
// Reading a voice's details and its preview_url costs no ElevenLabs credits.

const cache = new Map(); // voice id -> { at, info }

export const voiceOptions = (brand) => {
  const ids = [...new Set([brand.voice_id, ...(brand.voice_options || [])].filter(Boolean))];
  return ids.slice(0, 3);
};

export async function voiceInfo(env, id) {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < 3600_000) return hit.info;
  let info = { id, name: 'Voice', preview: null, labels: [] };
  if (env.ELEVENLABS_API_KEY) {
    try {
      const r = await fetch(`https://api.elevenlabs.io/v1/voices/${id}`, { headers: { 'xi-api-key': env.ELEVENLABS_API_KEY } });
      if (!r.ok) console.warn(`voice ${id}: details not available (HTTP ${r.status}). It is probably a Voice Library voice that isn't in My Voices; the app records its own sample instead.`);
      if (r.ok) {
        const v = await r.json();
        const l = v.labels || {};
        info = { id, name: v.name || 'Voice', preview: v.preview_url || null, labels: [l.gender, l.age, l.accent, l.descriptive || l.description].filter(Boolean) };
      }
    } catch { /* keep the placeholder */ }
  }
  cache.set(id, { at: Date.now(), info });
  return info;
}

export async function listVoices(env, brand) {
  const list = await Promise.all(voiceOptions(brand).map((id) => voiceInfo(env, id)));
  return list.map((v, i) => (v.name === 'Voice' ? { ...v, name: `Voice ${i + 1}` } : v));
}

// A short sample of a voice reading the start of this video's script. Used when ElevenLabs has no preview clip
// for the voice (and it sounds closer than the English previews). About 60-90 characters of credits, cached.
const samples = new Map(); // `${voice}|${text}` -> url
export async function voiceSample(env, db, voiceId, script) {
  if (!env.ELEVENLABS_API_KEY) throw new Error('Samples need the ElevenLabs API key.');
  const words = script.replace(/\s+/g, ' ').trim().split(' ');
  let text = '';
  for (const w of words) { if ((text + ' ' + w).length > 90) break; text = text ? `${text} ${w}` : w; }
  const key = `${voiceId}|${text}`;
  if (samples.has(key)) return samples.get(key);
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_64`, {
    method: 'POST',
    headers: { 'xi-api-key': env.ELEVENLABS_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ text, model_id: env.ELEVENLABS_MODEL || 'eleven_v4' }),
  });
  if (!res.ok) {
    const detail = await res.text();
    console.error(`voice sample ${voiceId}: HTTP ${res.status} ${detail.slice(0, 300)}`);
    throw new Error(res.status === 404 || res.status === 400 ? 'ElevenLabs doesn’t know this voice ID. Check it in the brand settings.' : `ElevenLabs refused the sample (HTTP ${res.status}).`);
  }
  const url = await db.putAudio(`samples/${voiceId}-${Date.now()}.mp3`, new Uint8Array(await res.arrayBuffer()), 'audio/mpeg');
  samples.set(key, url);
  return url;
}
