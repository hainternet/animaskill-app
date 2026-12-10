// Products from the brand's own website. For a store-wide message ("30% on the whole store") we pull a few
// random products from the site; later, customers can also paste specific product links (same parser).
// Everything is read from the public pages: product links on the home page and listing pages, then each
// product page's meta tags / JSON-LD for the name, prices and photos. Photos are copied into our storage.

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36';

async function getHtml(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html' }, signal: ctrl.signal, redirect: 'follow' });
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    return await r.text();
  } finally { clearTimeout(timer); }
}

const decode = (s) => (s || '').replace(/&quot;/g, '"').replace(/&#39;|&#039;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).trim();

function meta(html, key) {
  const re = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${key}["'][^>]*>`, 'i');
  const tag = html.match(re)?.[0];
  return tag ? decode(tag.match(/content=["']([^"']*)["']/i)?.[1]) : null;
}

function jsonLdProduct(html) {
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1]);
      const all = [data, ...(Array.isArray(data) ? data : []), ...(data['@graph'] || [])].flat();
      const p = all.find((x) => x && /product/i.test([].concat(x['@type']).join(' ')));
      if (p) return p;
    } catch { /* not JSON */ }
  }
  return null;
}

const num = (v) => {
  const n = parseFloat(String(v ?? '').replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
};

// A product URL: one path segment ending in a SKU-like token, e.g. /shoes-men-saucony-excursion-tr18-wide-s100993
export function looksLikeProduct(u, host) {
  try {
    const url = new URL(u);
    if (url.host !== host) return false;
    const segs = url.pathname.split('/').filter(Boolean);
    if (segs.length !== 1) return false;
    const last = segs[0].split('-').at(-1);
    // the product code: letters and digits with at least 4 digits in a row (s100993, jr0891, m9160c, 3wg10243228)
    return /^[a-z0-9]{4,16}$/i.test(last) && /\d{4,}/.test(last) && segs[0].includes('-');
  } catch { return false; }
}

export function productLinks(html, base) {
  const host = new URL(base).host;
  const out = new Set();
  for (const m of html.matchAll(/href=["']([^"'#]+)["']/gi)) {
    try {
      const u = new URL(decode(m[1]), base);
      u.search = '';
      if (looksLikeProduct(u.href, host)) out.add(u.href);
    } catch { /* bad url */ }
  }
  return [...out];
}

// Name, prices and candidate photos from a product page.
export function parseProduct(html, url) {
  const ld = jsonLdProduct(html);
  const offers = [].concat(ld?.offers || [])[0] || {};
  const name = decode(ld?.name) || meta(html, 'og:title') || decode(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, ''));
  const regular = num(meta(html, 'product:price:amount')) ?? num(offers.price) ?? num(offers.lowPrice);
  const sale = num(meta(html, 'product:sale_price:amount'));
  const price = sale && regular && sale < regular ? sale : regular;
  const oldPrice = sale && regular && sale < regular ? regular : null;
  const images = [];
  const add = (src) => { try { const u = new URL(decode(src).replace(/^(https?:\/\/[^/]+)\/(\.\.\/)+/, '$1/'), url).href; if (!images.includes(u)) images.push(u); } catch { /* skip */ } };
  // The product's own photos: og:image and the JSON-LD image(s). (Other /Media/Uploads files on the page are menu
  // pictures and logos, not this product.)
  [meta(html, 'og:image'), ...[].concat(ld?.image || [])].filter(Boolean).forEach((s) => add(typeof s === 'string' ? s : s.url));
  return { url, name: name || null, price, oldPrice, images: images.slice(0, 6) };
}

// Does an image have transparency? PNG colour types 4/6 or a tRNS chunk; WebP lossless or VP8X with the alpha flag.
export function hasAlpha(bytes) {
  const b = new Uint8Array(bytes);
  const str = (o, n) => String.fromCharCode(...b.slice(o, o + n));
  if (b[0] === 0x89 && str(1, 3) === 'PNG') return b[25] === 4 || b[25] === 6 || str(0, Math.min(b.length, 4096)).includes('tRNS');
  if (str(0, 4) === 'RIFF' && str(8, 4) === 'WEBP') {
    const chunk = str(12, 4);
    if (chunk === 'VP8L') return true;
    if (chunk === 'VP8X') return (b[20] & 0x10) !== 0;
  }
  return false;
}

async function getImage(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA } });
  if (!r.ok) throw new Error(`image HTTP ${r.status}`);
  const type = r.headers.get('content-type') || '';
  if (!type.startsWith('image/')) throw new Error('not an image');
  return { bytes: await r.arrayBuffer(), type };
}

// The cut-out service: CUTOUT_URL in production (later: AWS), the local one in development.
export const cutoutUrl = (env, db) => env.CUTOUT_URL || (db.kind === 'mock' ? 'http://localhost:8791' : null);

// Photo on white -> transparent PNG via the cut-out service (BEN3). Null if the service isn't running or fails.
async function cutOut(env, db, img) {
  const base = cutoutUrl(env, db);
  if (!base) return null;
  try {
    const r = await fetch(`${base}/cutout`, { method: 'POST', headers: { 'content-type': img.type }, body: img.bytes });
    if (!r.ok) { console.warn('cut-out failed:', r.status, (await r.text()).slice(0, 200)); return null; }
    return { bytes: await r.arrayBuffer(), type: 'image/png' };
  } catch {
    return null; // not running: keep the original photo
  }
}

// Read one product page, copy its photo into our storage, and a cut-out version when the photo has a background.
export async function importProduct(env, db, videoId, url, i = 0) {
  const p = parseProduct(await getHtml(url), url);
  let chosen = null;
  for (const src of p.images) {
    try {
      const img = await getImage(src);
      const alpha = hasAlpha(img.bytes);
      if (!chosen || (alpha && !chosen.alpha)) chosen = { ...img, alpha, src };
      if (alpha) break;
    } catch { /* try the next photo */ }
  }
  if (!chosen || !p.name) return null;
  const ext = chosen.type.includes('webp') ? 'webp' : chosen.type.includes('png') ? 'png' : 'jpg';
  const stamp = `${videoId}/product-${Date.now()}-${i}`;
  const original = await db.putFile('assets', `${stamp}.${ext}`, chosen.bytes, chosen.type);
  let src = original, cutout = chosen.alpha, cutoutSrc = null;
  if (!chosen.alpha) {
    const cut = await cutOut(env, db, chosen);
    if (cut) { cutoutSrc = src = await db.putFile('assets', `${stamp}-cutout.png`, cut.bytes, cut.type); cutout = true; }
  }
  return { name: p.name, price: p.price, oldPrice: p.oldPrice, url, src, original, cutoutSrc, cutout, photo: chosen.src };
}

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// A few random products from the brand's site, for videos about the whole store.
export async function randomProducts(env, db, brand, videoId, count = 4) {
  const site = brand.site_url && new URL(brand.site_url).origin;
  let problem = null;
  if (site) {
    try {
      const pages = [site + '/', ...(brand.tokens?.productPages || []).map((p) => new URL(p, site).href)];
      const links = new Set();
      for (const page of pages) {
        try { productLinks(await getHtml(page), page).forEach((l) => links.add(l)); } catch (e) { problem = `couldn't open ${page} (${e.message})`; console.warn('product page skipped:', e.message); }
      }
      if (!links.size && !problem) problem = `no product links found on ${site}`;
      const picked = [];
      const queue = shuffle([...links]).slice(0, count * 3);
      while (picked.length < count && queue.length) {
        const batch = queue.splice(0, count - picked.length);
        const got = await Promise.all(batch.map((u, i) => importProduct(env, db, videoId, u, picked.length + i).catch(() => null)));
        picked.push(...got.filter(Boolean));
      }
      console.log(`products: ${links.size} product links on ${site}, imported ${picked.length}`);
      if (picked.length) return { products: picked, source: site };
      if (links.size) problem = `found ${links.size} products on ${site} but couldn't read their photos`;
    } catch (e) { problem = e.message; console.error('product pull failed', e.message); }
  }
  // Demo data (no site, or the site can't be reached in local dev)
  if (brand.demo_products?.length) return { products: shuffle([...brand.demo_products]).slice(0, count), source: 'demo', problem };
  return { products: [], source: null, problem };
}

// What Claude is told about the products it may show.
export function productBrief(products, source) {
  if (!products?.length) return '';
  const lines = products.map((p, i) => `${i + 1}. ${p.name}${p.price ? ` - ₪${p.price}` : ''}${p.oldPrice ? ` (was ₪${p.oldPrice})` : ''} - src: ${p.src}`);
  return `\n\nProducts from the store${source && source !== 'demo' ? ` (${source})` : ''}, picked at random. Show them only where the
script is about products, the store or a sale (for a store-wide deal, a few of them make the point); otherwise leave them out.
Use each "src" exactly as given and never invent products, names or prices. Prices: only these, and only if the script
doesn't contradict them (a store-wide percentage is a badge, not a product price).
${lines.join('\n')}`;
}

// Products whose photo couldn't be cut out are shown on a white photo card; cut-out ones float free.
export function markCards(spec, products) {
  if (!products?.length) return spec;
  const bySrc = new Map(products.map((p) => [p.src, p]));
  const fix = (el) => (el.type === 'product' && bySrc.has(el.src) ? { ...el, card: !bySrc.get(el.src).cutout } : el);
  return { ...spec, scenes: spec.scenes.map((sc) => ({ ...sc, elements: sc.elements.map(fix) })), overlays: (spec.overlays || []).map(fix) };
}

// The customer switches one product between its cut-out and the original photo: every element showing it follows.
export function switchProduct(spec, product, useCutout) {
  const to = useCutout ? product.cutoutSrc : product.original;
  const srcs = new Set([product.cutoutSrc, product.original].filter(Boolean));
  const fix = (el) => (srcs.has(el.src) ? { ...el, src: to, ...(el.type === 'product' ? { card: !useCutout } : {}) } : el);
  return { ...spec, scenes: spec.scenes.map((sc) => ({ ...sc, elements: sc.elements.map(fix) })), overlays: (spec.overlays || []).map(fix) };
}
