// Builds supabase/setup.sql: every migration in order, plus the first brands (Orens College, Paz Sport)
// and an admin line to edit. Paste the whole file into the Supabase SQL editor once, on a new project.
// Usage: node scripts/make-setup-sql.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dir = new URL('../supabase/migrations/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
const skill = (name) => readFileSync(new URL(`../skills/${name}.md`, import.meta.url), 'utf8');

const ORENS_VOICE = 'ZiofZHcEBTn5sRySe5h8';
const VOICE_OPTIONS = ['s0T0DT6EAPeX57MQpn3I', '5ZuCTWWvxNUUVgzchR0n'];

const q = (s) => (s == null ? 'null' : `'${String(s).replace(/'/g, "''")}'`);
const dollar = (s) => `$skill$${s}$skill$`;
const json = (o) => `${q(JSON.stringify(o))}::jsonb`;

const brands = [
  {
    name: 'Orens College', name_he: 'מכללת אורנ׳ס', initial: 'א', color: '#16193E', accent: '#F57F20', pack: 'orens',
    example_brief: 'קורס מנהל עבודה במכללת אורנ׳ס. 3 שנים בשלד אצל קבלן רשום? …',
    skill: 'orens-brand-motion', site_url: null, logo_url: null,
    tokens: { font: 'Noto Sans Hebrew', bg: '#16193E', bgTop: '#1D2160', bgDeep: '#11132C', bg2: '#292C57', accent: '#F57F20', glow: '#FFBC7D', text: '#FFFFFF', muted: '#999BAE', small: '#8A8CA4', ringFrom: '#F99D1B', ringTo: '#F26621' },
  },
  {
    name: 'Paz Sport', name_he: 'פז ספורט', initial: 'פ', color: '#000000', accent: '#D93A1E', pack: 'pazsport',
    example_brief: 'מבצע סוף עונה בפז ספורט: 30% הנחה על כל החנות, עד יום שישי …',
    skill: 'pazsport-brand-motion', site_url: 'https://www.pazsport.co.il', logo_url: 'demo/paz/logo.png',
    tokens: { cursor: 'demo/paz/cursor.png' },
  },
];

let out = `-- Mubbo database setup. Run once on a NEW Supabase project: SQL editor → paste all → Run.
-- Before running: replace YOUR_EMAIL_HERE at the very bottom with the email you'll log in with.\n`;

for (const f of files) out += `\n-- ===== ${f} =====\n${readFileSync(new URL(f, dir), 'utf8').trim()}\n`;

out += `\n-- ===== First brands =====\n`;
for (const b of brands) {
  out += `insert into brands (name, name_he, initial, color, accent, pack, example_brief, skill_md, site_url, logo_url, tokens, voice_id, voice_options, plan_videos, included_rounds, credits)
values (${q(b.name)}, ${q(b.name_he)}, ${q(b.initial)}, ${q(b.color)}, ${q(b.accent)}, ${q(b.pack)}, ${q(b.example_brief)},
${dollar(skill(b.skill))},
${q(b.site_url)}, ${q(b.logo_url)}, ${json(b.tokens)}, ${q(ORENS_VOICE)}, ${json(VOICE_OPTIONS)}, 4, 2, 1);\n`;
}

out += `\n-- ===== You, as admin =====\ninsert into members (email, role) values ('YOUR_EMAIL_HERE', 'admin');\n`;

writeFileSync(new URL('../supabase/setup.sql', import.meta.url), out);
console.log(`supabase/setup.sql: ${files.length} migrations + ${brands.length} brands`);
