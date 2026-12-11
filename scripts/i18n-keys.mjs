// Lists every interface text: t('...') keys in src/, plus the server texts the app shows (errors, statuses, step
// messages, format labels). Used to check that he.js has a translation for each one.
import { readFileSync, readdirSync } from 'node:fs';
const keys = new Set();
const grab = (src, re) => { for (const m of src.matchAll(re)) keys.add(m[1].replace(/\\'/g, "'")); };
for (const f of readdirSync('src').filter((f) => f.endsWith('.jsx') || f.endsWith('.js'))) {
  const src = readFileSync(`src/${f}`, 'utf8');
  grab(src, /\bt\('((?:[^'\\]|\\.)*)'/g);
  grab(src, /\bt\(`([^`$]*)`/g);
  grab(src, /\? '([^']+)' : '([^']+)'\)/g);
}
// dynamic keys used through t(VAR)
['Script', 'Voiceover', 'Frames', 'Video', 'CC0', 'Public domain', 'CC BY: credit needed',
 'Show earlier script', 'Hide earlier script', 'Show earlier voiceover', 'Hide earlier voiceover', 'Show earlier frames', 'Hide earlier frames', 'Show earlier animation', 'Hide earlier animation',
 'Voiceover takes', 'Storyboard frames',
 'Approved. Preparing the next step (this can take up to a minute)…', 'Working on your changes…', 'Regenerating the draft…', 'Publishing…', 'Delivering…', 'Starting the render…', 'Updating the music…',
 'Back to the script', 'Go back to the script?', 'Back to the voiceover', 'Go back to the voiceover?', 'Back to the frames', 'Go back to the frames?',
 'These voiceover takes will be set aside and the voiceover is recorded again after you approve the script, so this uses one change round of the voiceover step.',
 'This storyboard will be set aside and designed again after you approve the voiceover.',
 'The animation and any music you picked will be set aside; it is made again from the frames.',
 'Upbeat', 'Corporate', 'Inspiring', 'Calm', 'Happy', 'Energetic', 'Cinematic', 'Electronic', 'Acoustic', 'Piano', 'Hip hop', 'Lo-fi',
 'Tell the AI what to change in this draft', 'Describe a change, or click a frame to note one', 'Describe a change in the motion, e.g. hold the 75% a little longer', 'Describe a change',
 '{n} extra credit', '{n} extra credits',
].forEach((k) => keys.add(k));
// server texts shown to users
const server = readFileSync('server/router.js', 'utf8') + readFileSync('server/ai.js', 'utf8') + readFileSync('server/music.js', 'utf8') + readFileSync('server/formats.js', 'utf8') + readFileSync('server/voices.js', 'utf8');
for (const m of server.matchAll(/HttpError\(\d+, '((?:[^'\\]|\\.)*)'/g)) keys.add(m[1]);
for (const m of server.matchAll(/HttpError\(\d+, `([^`]*)`/g)) keys.add(m[1].replace(/\$\{[^}]+\}/g, '{n}'));
for (const m of server.matchAll(/(?:label|use): '([^']+)'/g)) keys.add(m[1]);
['Done', 'Rendering', 'Render failed', 'To review', 'In review', 'With customer', 'Your turn',
 'Script approved.', 'Voiceover approved: take {n}.', 'Frames approved.', 'Animation approved. Rendering your video now.',
 'Back to the script.', 'Back to the voiceover.', 'Back to the frames.', 'Back to the script to edit it (the voiceover will be recorded again).',
 'Your edited script. Approve it when it’s ready.', 'Mock voice', 'Brand voice', 'Voice {n}',
 'We’re very busy right now. Please try again in a minute.', 'We couldn’t record the voiceover just now. Please try again in a minute. If it keeps happening, contact the studio.',
 'Something went wrong while preparing this step. Please try again in a minute. If it keeps happening, contact the studio.',
 'Something went wrong. Please try again, and contact the studio if it keeps happening.',
 'Couldn’t reach the free music library. Check your internet connection and try again.', 'The free music library isn’t answering right now ({n}). Try again in a minute.',
 'Request failed ({status})',
].forEach((k) => keys.add(k));
const NOT_TEXT = new Set(['<$0.01', 'English text', 'library', 'rtl', 'search', 'ltr']);
const list = [...keys].filter((k) => k.trim() && !/^[\s{}]*$/.test(k) && !NOT_TEXT.has(k)).sort();
if (process.argv[2] === '--check') {
  const he = (await import('../src/i18n/he.js')).default;
  const miss = list.filter((k) => he[k] == null);
  console.log(miss.length ? `Missing Hebrew for ${miss.length}:\n` + miss.join('\n') : `All ${list.length} texts have Hebrew.`);
  process.exit(miss.length ? 1 : 0);
}
console.log(JSON.stringify(list, null, 1));
