// Free music search through Openverse (openly licensed audio from Jamendo, Freesound, Wikimedia Commons).
// Only licences that work for client videos: CC0, public domain, and CC BY (credit the artist).
// No NonCommercial (client work is commercial), no NoDerivatives (setting music to video adapts it),
// no ShareAlike (it would force the client's video under the same open licence).

const API = 'https://api.openverse.org/v1/audio/';

// Shown to the customer as is.
export class MusicError extends Error {
  constructor(message) { super(message); this.status = 503; this.detail = `Openverse: ${message}`; }
}
const ALLOWED = new Set(['cc0', 'pdm', 'by']);

const headers = (env) => ({
  'User-Agent': 'Animaskill/0.1 (video studio; music search)',
  ...(env.OPENVERSE_TOKEN ? { Authorization: `Bearer ${env.OPENVERSE_TOKEN}` } : {}),
});

const seconds = (d) => (d > 1000 ? Math.round(d / 1000) : Math.round(d || 0)); // Openverse gives milliseconds

function toTrack(r) {
  return {
    id: r.id, title: r.title || 'Untitled', creator: r.creator || '', url: r.url,
    license: r.license, licenseVersion: r.license_version, licenseUrl: r.license_url,
    attribution: r.attribution || '', duration: seconds(r.duration), source: r.source || r.provider,
    landing: r.foreign_landing_url, filetype: r.filetype,
  };
}

export const needsCredit = (t) => t.license === 'by';

// Asks Openverse for the allowed licences only, so every result is usable, and keeps
// fetching pages until there are at least MIN results (or the search runs out).
const MIN = 12;
const cache = new Map();
export async function searchMusic(env, q, page = 1) {
  if (env.OPENVERSE_MOCK) return mockResults(q);
  const key = `${q}|${page}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < 600000) return hit.v;
  const v = await searchOpenverse(env, q, page);
  cache.set(key, { t: Date.now(), v });
  if (cache.size > 200) cache.delete(cache.keys().next().value);
  return v;
}

async function searchOpenverse(env, q, page) {
  const results = [];
  let p = page, more = true;
  while (results.length < MIN && more && p < page + 3) {
    const qs = new URLSearchParams({ q: q || 'background', category: 'music', license: 'cc0,pdm,by', page_size: '20', page: String(p), filter_dead: 'true', mature: 'false' });
    let res;
    try { res = await fetch(`${API}?${qs}`, { headers: headers(env) }); }
    catch { if (results.length) break; throw new MusicError('Couldn’t reach the free music library. Check your internet connection and try again.'); }
    if (!res.ok) {
      if (results.length) break;
      throw new MusicError(`The free music library isn’t answering right now (${res.status}). Try again in a minute.`);
    }
    const data = await res.json();
    for (const t of (data.results || []).map(toTrack)) {
      if (ALLOWED.has(t.license) && t.url && !results.some((r) => r.id === t.id)) results.push(t);
    }
    more = (data.page_count || 1) > p;
    p++;
  }
  return { results, more, nextPage: p };
}

// Copies the chosen track into our own storage, so the preview and the render never depend on the source site.
export async function importTrack(env, db, videoId, openverseId) {
  let t;
  if (env.OPENVERSE_MOCK) t = mockResults('').results.find((x) => x.id === openverseId);
  else {
    const res = await fetch(`${API}${encodeURIComponent(openverseId)}/`, { headers: headers(env) });
    if (!res.ok) throw new Error('That track is no longer available.');
    t = toTrack(await res.json());
  }
  if (!t || !ALLOWED.has(t.license)) throw new Error('That track’s licence doesn’t allow use in client videos.');
  const file = await fetch(new URL(t.url, 'http://localhost:8788'));
  if (!file.ok) throw new Error('Couldn’t download that track. Try another one.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length > 25e6) throw new Error('That track file is too large.');
  const ext = (t.filetype || 'mp3').replace(/[^a-z0-9]/gi, '').slice(0, 5) || 'mp3';
  const url = await db.putFile('assets', `${videoId}/music-${openverseId.slice(0, 8)}.${ext}`, bytes, file.headers.get('content-type') || 'audio/mpeg');
  return {
    url,
    meta: {
      source: 'openverse', title: t.title, creator: t.creator, license: t.license, licenseVersion: t.licenseVersion,
      licenseUrl: t.licenseUrl, landing: t.landing, credit: needsCredit(t) ? t.attribution : '',
    },
  };
}

// Offline development only (OPENVERSE_MOCK=1): two fake results that point at a local file.
function mockResults() {
  const base = { creator: 'Demo Artist', duration: 95, source: 'jamendo', filetype: 'mp3', landing: 'https://openverse.org' };
  return {
    results: [
      { ...base, id: 'mock-0001-upbeat', title: 'Upbeat Corporate (demo)', url: '/demo-music.mp3', license: 'cc0', licenseVersion: '1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', attribution: '' },
      { ...base, id: 'mock-0002-calm', title: 'Calm Piano (demo)', url: '/demo-music.mp3', license: 'by', licenseVersion: '4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', attribution: '"Calm Piano" by Demo Artist is licensed under CC BY 4.0.' },
    ],
    more: false, nextPage: 2,
  };
}
