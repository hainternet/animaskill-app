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

export const listVoices = (env, brand) => Promise.all(voiceOptions(brand).map((id) => voiceInfo(env, id)));
