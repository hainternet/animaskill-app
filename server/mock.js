// Seed data and canned AI outputs for local development without API keys.

import { SKILLS } from './skills.generated.js';

export const DEV_USERS = {
  admin: 'admin@animaskill.dev',
  customer: 'orens@example.com',
};

export function seedMock(memory, env) {
  const orens = {
    id: 'b-orens',
    name: 'Orens College',
    initial: 'א',
    color: '#16193E',
    accent: '#F57F20',
    skill_md: SKILLS['orens-brand-motion'] || '',
    voice_id: env.ORENS_VOICE_ID || null,
    plan_videos: 4,
    included_rounds: 2,
    credits: 1,
    review_required: false,
    created_at: new Date().toISOString(),
  };
  memory.brands.push(orens);
  memory.members.push(
    { email: DEV_USERS.admin, role: 'admin', brand_id: null },
    { email: DEV_USERS.customer, role: 'customer', brand_id: orens.id },
  );
}

const SAMPLE_SCRIPT =
  "קורס מנהל עבודה במכללת אורנ'ס.\n3 שנים בשלד אצל קבלן רשום?\nאפשרות להסמכה נוספת,\nועד 75% מימון לזכאים.\nלבדיקת התאמה וזכאות, השאירו פרטים.";

export function mockScript(brief, feedback) {
  const text = feedback ? SAMPLE_SCRIPT.replace('השאירו פרטים', 'השאירו פרטים עכשיו') : SAMPLE_SCRIPT;
  return {
    title: brief.slice(0, 40) || 'New video',
    text,
    notes: feedback ? `Updated after your note: "${feedback}".` : 'A 15-second vertical script in the Orens voice.',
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

export function mockFrames(words, feedback) {
  const total = words.length ? words[words.length - 1].end : 15;
  const cut = [0, total * 0.18, total * 0.4, total * 0.72, total].map((x) => +x.toFixed(1));
  const bigPct = feedback && /75|bigger|גדול/.test(JSON.stringify(feedback));
  const shell = (inner) =>
    `<div dir="rtl" style="width:1080px;height:1920px;background:#16193E;color:#fff;font-family:'Noto Sans Hebrew',sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px;text-align:center">${inner}</div>`;
  const frames = [
    { line: '3 שנים בשלד', html: shell(`<div style="width:300px;height:300px;border-radius:50%;border:48px solid #F57F20;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:120px;font-weight:900">3</div><div style="font-size:110px;font-weight:900">שנים <span style="color:#F57F20">בשלד</span></div>`) },
    { line: 'קורס מנהל עבודה', html: shell(`<div style="font-size:70px;color:#999BAE;font-weight:500">קורס</div><div style="font-size:130px;font-weight:900;color:#F57F20">מנהל עבודה</div><div style="display:flex;gap:24px"><span style="width:28px;height:28px;border-radius:50%;background:#F57F20"></span><span style="width:28px;height:28px;border-radius:50%;background:#fff"></span><span style="width:28px;height:28px;border-radius:50%;background:#fff"></span></div>`) },
    { line: 'עד 75% מימון לזכאים', html: shell(`${bigPct ? '<div style="font-size:70px;font-weight:700">עד</div>' : ''}<div style="background:#F57F20;border-radius:36px;padding:20px 60px;font-size:${bigPct ? 260 : 180}px;font-weight:900;direction:ltr">75%</div><div style="font-size:90px;font-weight:900">מימון לזכאים</div>`) },
    { line: 'השאירו פרטים', html: shell(`<div style="font-size:150px;font-weight:900;letter-spacing:-2px">אורנ'ס</div><div style="font-size:56px;color:#999BAE">מכללה להכשרה מקצועית</div><div style="background:#F57F20;border-radius:999px;padding:30px 80px;font-size:64px;font-weight:700">לבדיקת זכאות</div>`) },
  ];
  return frames.map((f, i) => ({ id: `f${i + 1}`, start: cut[i], end: cut[i + 1], ...f, description: f.line }));
}
