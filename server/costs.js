// What each video cost in AI services, from the usage recorded on every AI step.
// Prices are settings (USD), so they can follow price or plan changes:
//   CLAUDE_PRICE_INPUT / CLAUDE_PRICE_OUTPUT / CLAUDE_PRICE_CACHE_READ / CLAUDE_PRICE_CACHE_WRITE  per million tokens
//   ELEVENLABS_PRICE_PER_1K   per 1,000 characters (default: Starter, $6 for 30,000)

export function prices(env) {
  const n = (v, d) => (Number.isFinite(+v) && v !== '' && v != null ? +v : d);
  return {
    input: n(env.CLAUDE_PRICE_INPUT, 2), output: n(env.CLAUDE_PRICE_OUTPUT, 10),
    cacheRead: n(env.CLAUDE_PRICE_CACHE_READ, 0.2), cacheWrite: n(env.CLAUDE_PRICE_CACHE_WRITE, 2.5),
    voicePer1k: n(env.ELEVENLABS_PRICE_PER_1K, 0.2),
  };
}

const claudeCost = (u, p) => !u ? 0 :
  ((u.input_tokens || 0) * p.input + (u.output_tokens || 0) * p.output +
   (u.cache_read_input_tokens || 0) * p.cacheRead + (u.cache_creation_input_tokens || 0) * p.cacheWrite) / 1e6;

const STEP = { script: 'Script', voiceover: 'Voiceover', frames: 'Frames', animation: 'Animation' };

// One line per AI call on the video, in order, plus totals.
export function videoCosts(env, items, video) {
  const p = prices(env);
  const lines = [];
  const outputs = items.filter((i) => STEP[i.kind] && i.payload);
  const counts = {};
  for (const it of outputs) {
    const pl = it.payload;
    const musicVolume = it.kind === 'animation' && /^Music volume/.test(pl.notes || '');
    if (!musicVolume) counts[it.kind] = (counts[it.kind] || 0) + 1;
    const chars = (pl.takes || []).reduce((a, t) => a + (t.chars || 0), 0);
    const claude = claudeCost(pl.usage, p);
    const voice = (chars / 1000) * p.voicePer1k;
    if (!pl.usage && !chars) continue; // demo output: nothing was billed
    const n = counts[it.kind];
    let label = n === 1 ? 'first version' : `change ${n - 1}`;
    if (pl.admin_note) label = 'designer redo';
    if (musicVolume) label = 'music volume (no round)';
    lines.push({
      step: STEP[it.kind], label,
      tokensIn: (pl.usage?.input_tokens || 0) + (pl.usage?.cache_read_input_tokens || 0) + (pl.usage?.cache_creation_input_tokens || 0),
      tokensOut: pl.usage?.output_tokens || 0, chars, claude, voice,
    });
  }
  const render = Number(video?.render?.cost) || 0;
  const sum = (k) => lines.reduce((a, l) => a + l[k], 0);
  return {
    lines,
    render,
    totals: { claude: sum('claude'), voice: sum('voice'), render, all: sum('claude') + sum('voice') + render, chars: sum('chars'), tokensIn: sum('tokensIn'), tokensOut: sum('tokensOut') },
    prices: p,
  };
}
