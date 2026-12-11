// Seed data and canned AI outputs for local development without API keys.

import { SKILLS } from './skills.generated.js';

export const DEV_USERS = {
  admin: 'admin@animaskill.dev',
  customer: 'orens@example.com',
  paz: 'paz@example.com',
};

export function seedMock(memory, env) {
  const orens = {
    id: 'b-orens',
    name: 'Orens College',
    name_he: 'מכללת אורנ׳ס',
    example_brief: 'קורס מנהל עבודה במכללת אורנ׳ס. 3 שנים בשלד אצל קבלן רשום? …',
    initial: 'א',
    color: '#16193E',
    accent: '#F57F20',
    skill_md: SKILLS['orens-brand-motion'] || '',
    voice_id: env.ORENS_VOICE_ID || null,
    voice_options: (env.ORENS_VOICE_OPTIONS || '').split(',').map((x) => x.trim()).filter(Boolean),
    plan_videos: 4,
    included_rounds: 2,
    credits: 1,
    review_required: false,
    tokens: { font: 'Noto Sans Hebrew', bg: '#16193E', bgTop: '#1D2160', bgDeep: '#11132C', bg2: '#292C57', accent: '#F57F20', glow: '#FFBC7D', text: '#FFFFFF', muted: '#999BAE', small: '#8A8CA4', ringFrom: '#F99D1B', ringTo: '#F26621' },
    logo_url: null,
    music: [],
    music_volume: 0.14,
    created_at: new Date().toISOString(),
  };
  const paz = {
    id: 'b-paz',
    name: 'Paz Sport',
    name_he: 'פז ספורט',
    example_brief: 'מבצע סוף עונה בפז ספורט: 30% הנחה על כל החנות, עד יום שישי …',
    initial: 'פ',
    color: '#000000',
    accent: '#D93A1E',
    pack: 'pazsport',
    site_url: 'https://www.pazsport.co.il',
    demo_products: [
      { name: 'נעלי Samba OG אדידס Adidas', price: 399, src: 'demo/paz/samba.webp', cutout: true },
      { name: 'נעלי Cloudtilt Remix און קלאוד On Cloud', price: 499, src: 'demo/paz/cloudtilt.webp', cutout: true },
      { name: 'נעלי אולסטאר גבוהות Chuck Taylor All Star Hi קונברס Converse', price: 249, src: 'demo/paz/converse.webp', cutout: true },
      { name: 'נעלי Excursion TR18 Wide סאקוני Saucony', price: 389, src: 'demo/paz/saucony.webp', cutout: true },
    ],
    skill_md: SKILLS['pazsport-brand-motion'] || '',
    voice_id: env.PAZ_VOICE_ID || null,
    voice_options: (env.PAZ_VOICE_OPTIONS || '').split(',').map((x) => x.trim()).filter(Boolean),
    plan_videos: 4,
    included_rounds: 2,
    credits: 1,
    review_required: false,
    tokens: { cursor: 'demo/paz/cursor.png' },
    logo_url: 'demo/paz/logo.png',
    music: [],
    music_volume: 0.14,
    created_at: new Date().toISOString(),
  };
  orens.pack = 'orens';
  memory.brands.push(orens, paz);
  memory.members.push(
    { email: DEV_USERS.admin, role: 'admin', brand_id: null },
    { email: DEV_USERS.customer, role: 'customer', brand_id: orens.id },
    { email: DEV_USERS.paz, role: 'customer', brand_id: paz.id },
  );
}

const SAMPLE_SCRIPT =
  "קורס מנהל עבודה במכללת אורנ'ס.\n3 שנים בשלד אצל קבלן רשום?\nאפשרות להסמכה נוספת,\nועד 75% מימון לזכאים.\nלבדיקת התאמה וזכאות, השאירו פרטים.";

// Demo mode: the customer's own text becomes the script (cleaned into one sentence per line).
export function mockScript(brief, feedback, previous) {
  const text = previous || brief.trim().replace(/([.?!])\s+/g, '$1\n').split('\n').map((l) => l.trim().replace(/(?<!\.)\.$/, '')).join('\n') || SAMPLE_SCRIPT;
  return {
    title: brief.trim().split(/\s+/).slice(0, 4).join(' ') || 'New video',
    text,
    voice: text.split('\n').map((l) => l.trim()).filter(Boolean).join(' '),
    notes: feedback
      ? `Demo mode: no AI is connected, so the script stayed the same. With a Claude key, your note ("${feedback}") would be applied here.`
      : 'Demo mode: your text is used as the script as is. With a Claude key, it would be written in the brand’s voice.',
  };
}

// Word timings spread evenly over the script.
export function mockWords(text, seconds) {
  const words = text.split(/\s+/).filter(Boolean);
  const step = seconds / words.length;
  return words.map((w, i) => ({ w, start: +(i * step).toFixed(2), end: +((i + 1) * step - 0.05).toFixed(2) }));
}

// A short, quiet two-note WAV so the player has something to play.
export function mockWav(seconds, pitch) {
  const rate = 16000;
  const n = Math.floor(rate * seconds);
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const f = (Math.floor(t * 2) % 2 ? 1.25 : 1) * pitch;
    const env = Math.min(1, (t % 0.5) * 20) * Math.max(0, 1 - (t % 0.5) * 2.2);
    v.setInt16(44 + i * 2, Math.sin(2 * Math.PI * f * t) * 2200 * env, true);
  }
  return new Uint8Array(buf);
}
