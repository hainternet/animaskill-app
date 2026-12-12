// Data access. Two implementations with the same small interface:
//  - Supabase (PostgREST + Storage over fetch) when SUPABASE_URL is set
//  - an in-memory store for local development (MOCK mode)
//
// Interface:
//   select(table, filters = {}, { order, desc, limit }) -> rows
//   get(table, filters) -> row | null
//   insert(table, row) -> row
//   update(table, filters, patch) -> rows
//   putFile(bucket, path, bytes, contentType) -> public URL   (putAudio = putFile('audio', ...))

import { seedMock } from './mock.js';

export function makeDb(env) {
  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) return supabaseDb(env);
  return mockDb(env);
}

// ---------- Supabase ----------
function supabaseDb(env) {
  const base = env.SUPABASE_URL.replace(/\/$/, '');
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  // New-style secret keys (sb_secret_…) go only in the apikey header; old JWT keys also go as Bearer.
  const headers = {
    apikey: key,
    ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }),
    'Content-Type': 'application/json',
  };
  const qs = (filters) =>
    Object.entries(filters)
      .map(([k, v]) => `${encodeURIComponent(k)}=${v === null ? 'is.null' : 'eq.' + encodeURIComponent(v)}`)
      .join('&');

  async function call(method, path, body, extra = {}) {
    const res = await fetch(`${base}/rest/v1/${path}`, {
      method,
      headers: { ...headers, ...extra },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Supabase ${method} ${path}: ${res.status} ${await res.text()}`);
    const text = await res.text();
    return text ? JSON.parse(text) : [];
  }

  return {
    kind: 'supabase',
    async select(table, filters = {}, opt = {}) {
      let q = `${table}?select=*`;
      const f = qs(filters);
      if (f) q += '&' + f;
      if (opt.order) q += `&order=${opt.order}.${opt.desc ? 'desc' : 'asc'}`;
      if (opt.limit) q += `&limit=${opt.limit}`;
      return call('GET', q);
    },
    async get(table, filters) {
      const rows = await this.select(table, filters, { limit: 1 });
      return rows[0] || null;
    },
    async insert(table, row) {
      const rows = await call('POST', table, row, { Prefer: 'return=representation' });
      return rows[0];
    },
    async update(table, filters, patch) {
      return call('PATCH', `${table}?${qs(filters)}`, patch, { Prefer: 'return=representation' });
    },
    async putAudio(path, bytes, contentType) { return this.putFile('audio', path, bytes, contentType); },
    async putFile(bucket, path, bytes, contentType) {
      const res = await fetch(`${base}/storage/v1/object/${bucket}/${path}`, {
        method: 'POST',
        headers: { apikey: headers.apikey, ...(headers.Authorization ? { Authorization: headers.Authorization } : {}), 'Content-Type': contentType, 'x-upsert': 'true' },
        body: bytes,
      });
      if (!res.ok) throw new Error(`Storage upload: ${res.status} ${await res.text()}`);
      return `${base}/storage/v1/object/public/${bucket}/${path}`;
    },
  };
}

// ---------- In-memory (local development) ----------
// Lives for as long as the dev server process does.
let memory = null;
const fileStore = new Map();
export function mockFile(path) {
  return fileStore.get(path) || null;
}

function mockDb(env) {
  if (!memory) {
    memory = { brands: [], members: [], videos: [], items: [] };
    seedMock(memory, env);
  }
  const matches = (row, filters) => Object.entries(filters).every(([k, v]) => (row[k] ?? null) === v);
  const clone = (x) => JSON.parse(JSON.stringify(x));
  return {
    kind: 'mock',
    async select(table, filters = {}, opt = {}) {
      let rows = memory[table].filter((r) => matches(r, filters));
      if (opt.order) {
        rows = [...rows].sort((a, b) => (a[opt.order] < b[opt.order] ? -1 : a[opt.order] > b[opt.order] ? 1 : 0));
        if (opt.desc) rows.reverse();
      }
      if (opt.limit) rows = rows.slice(0, opt.limit);
      return clone(rows);
    },
    async get(table, filters) {
      return (await this.select(table, filters, { limit: 1 }))[0] || null;
    },
    async insert(table, row) {
      const full = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...defaults(table), ...row };
      memory[table].push(full);
      return clone(full);
    },
    async update(table, filters, patch) {
      const rows = memory[table].filter((r) => matches(r, filters));
      rows.forEach((r) => Object.assign(r, patch));
      return clone(rows);
    },
    async putAudio(path, bytes, contentType) { return this.putFile('audio', path, bytes, contentType); },
    async putFile(bucket, path, bytes, contentType) {
      fileStore.set(`${bucket}/${path}`, { bytes, contentType });
      return `/api/files/${bucket}/${path}`;
    },
  };
}

function defaults(table) {
  if (table === 'videos') return { stage: 'script', format: '9:16', rounds: { script: 0, voiceover: 0, frames: 0 } };
  if (table === 'items') return { author: 'ai', status: 'published', payload: {} };
  if (table === 'brands') return { plan_videos: 4, included_rounds: 2, credits: 0, skill_md: '', review_required: false };
  return {};
}
