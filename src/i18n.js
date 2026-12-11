// The app's languages. Every text in the interface goes through t('English text', { params }).
// The English text is the key; src/i18n/he.js holds the Hebrew for each key, and src/i18n/en.js holds any English
// wording that differs from the key (so the copy can be edited without touching the code).
// Texts that come from the server (errors, statuses, step messages) are English and go through tServer(), which
// also matches templates such as "Voiceover approved: take {n}.".
import he from './i18n/he.js';
import en from './i18n/en.js';

const LANGS = { he, en };
const read = () => { try { return localStorage.getItem('lang'); } catch { return null; } };
let lang = read() === 'en' ? 'en' : 'he';

export const getLang = () => lang;
export const isRtl = () => lang === 'he';

export function setLang(next) {
  try { localStorage.setItem('lang', next); } catch { /* storage off */ }
  window.location.reload();
}

export function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = isRtl() ? 'rtl' : 'ltr';
}

const fill = (s, params) => (params ? s.replace(/\{(\w+)\}/g, (m, k) => (params[k] ?? m)) : s);

// Missing keys are collected so the check script (and the console in dev) can list them.
export const missing = new Set();

export function t(key, params) {
  const dict = LANGS[lang];
  let s = dict[key];
  if (s == null) {
    if (lang !== 'en') missing.add(key);
    s = en[key] ?? key;
  }
  return fill(s, params);
}

// Server texts: an exact key, or a key with {placeholders} matched as a template.
let templates = null;
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function buildTemplates() {
  templates = Object.keys(en).concat(Object.keys(he))
    .filter((k, i, all) => k.includes('{') && all.indexOf(k) === i)
    .map((k) => {
      const names = [...k.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
      const re = new RegExp(`^${escape(k).replace(/\\\{\w+\\\}/g, '(.+?)')}$`, 's');
      return { k, names, re };
    });
}

export function tServer(text) {
  if (!text || typeof text !== 'string') return text;
  if (/[\u05D0-\u05EA]/.test(text)) return text; // already Hebrew (or written by Claude in Hebrew)
  if (LANGS[lang][text] != null || en[text] != null) return t(text);
  if (!templates) buildTemplates();
  for (const { k, names, re } of templates) {
    const m = text.match(re);
    if (m) return t(k, Object.fromEntries(names.map((n, i) => [n, m[i + 1]])));
  }
  if (lang !== 'en') missing.add(text);
  return text;
}

if (typeof window !== 'undefined') window.__i18nMissing = missing;

// A brand's name in the interface language (the Hebrew name when there is one).
export const brandLabel = (b) => (b ? (lang === 'he' && b.name_he) || b.name : '');
