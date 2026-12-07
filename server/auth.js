// Who is calling? Returns { email, role, brand_id } or null.
//  - Production: the browser sends its Supabase access token; we ask Supabase who it belongs to.
//  - Mock mode: the dev login sends X-Dev-User: admin | customer.

import { DEV_USERS } from './mock.js';

export async function currentUser(request, env, db) {
  let email = null;

  if (db.kind === 'mock') {
    const who = request.headers.get('X-Dev-User');
    email = DEV_USERS[who] || null;
  } else {
    const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    if (!token) return null;
    const res = await fetch(`${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1/user`, {
      headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    email = (await res.json()).email?.toLowerCase() || null;
  }

  if (!email) return null;
  const member = await db.get('members', { email });
  return member ? { email, role: member.role, brand_id: member.brand_id } : { email, role: 'none', brand_id: null };
}
