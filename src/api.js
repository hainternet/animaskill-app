// Talks to /api. Handles the two login modes:
//  - Supabase: magic-link email login, the access token goes in the Authorization header
//  - mock: a dev login picker, the choice goes in X-Dev-User

import { createClient } from '@supabase/supabase-js';
import { getLang, tServer } from './i18n.js';

let config = null;
let supabase = null;

export async function loadConfig() {
  config = await (await fetch('/api/config')).json();
  if (config.mode === 'supabase') supabase = createClient(config.supabaseUrl, config.supabaseAnonKey);
  return config;
}

export const getConfig = () => config;

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'content-type': 'application/json', 'X-Lang': getLang() };
  if (config.mode === 'mock') {
    const dev = localStorage.getItem('devUser');
    if (dev) headers['X-Dev-User'] = dev;
  } else {
    const { data } = await supabase.auth.getSession();
    if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
  }
  const res = await fetch(`/api${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(tServer(data.error || `Request failed ({status})`.replace('{status}', res.status)));
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return data;
}

export async function sendMagicLink(email) {
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
  if (error) throw error;
}

export function onAuthChange(cb) {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange(() => cb());
  return () => data.subscription.unsubscribe();
}

export async function logout() {
  if (config.mode === 'mock') localStorage.removeItem('devUser');
  else await supabase.auth.signOut();
}

export function devLogin(who) {
  localStorage.setItem('devUser', who);
}
