# Animaskill app (POC)

The customer workspace for Animaskill: a customer pastes a script or brief, and the video moves through
**script → voiceover → frames → animation**. The AI makes each step from the brand's motion skill,
and the customer approves it or asks for changes, on their own.

What's real in this POC:

- **Script** - written by Claude from the brand's skill.
- **Voiceover** - two ElevenLabs takes in the brand's voice, with word timings.
- **Frames** - a 4 to 6 frame storyboard, designed by Claude as 1080×1920 HTML frames timed to the approved take.
- **Self-serve by default** - AI output goes straight to the customer. For a brand set to "check drafts first"
  (in Brands), each output waits in your review queue until you publish it; there you can edit the script,
  fix the voice text (pronunciation) and regenerate, or regenerate any draft with an instruction.
- **Change rounds** - each step includes `included_rounds` free change rounds per video (default 2).
  After that a change uses one of the brand's credits; with no credits, changes are blocked.
  Changes the admin makes never count.
- **Plan** - customers can start `plan_videos` videos a month.

Not in the POC: the animation itself (stays manual: the admin delivers a link to the final video),
payments, the Hebrew interface, and file uploads from the customer.

## Run it locally

```bash
npm install
npm run dev          # http://localhost:8788
```

With no keys, everything runs on an in-memory database with canned AI output and a "pick who to be" login
(Orens College as the customer, or the admin). Data resets when the server restarts.

To use the real AI locally, copy `.dev.vars.example` to `.dev.vars` and add `ANTHROPIC_API_KEY`,
`ELEVENLABS_API_KEY` and `ORENS_VOICE_ID`. Any key you leave out falls back to mock output for that step.

## Set it up for real (Supabase + Cloudflare)

1. **Supabase**: create a project. In the SQL editor, run `supabase/migrations/001_init.sql`, then `002_self_serve.sql`.
   Under Authentication → URL configuration, set the site URL to your Pages address.
2. **Add yourself and the first brand** (SQL editor):
   ```sql
   insert into members (email, role) values ('you@example.com', 'admin');
   ```
   Then log in and use **Brands** to add the brand (paste its SKILL.md and ElevenLabs voice ID) and
   **People** to add the customer's email.
3. **Cloudflare Pages**: create a project named `animaskill-app` connected to this repo,
   build command `npm run build`, output folder `dist`. Add these environment variables (as secrets):
   `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`, `ELEVENLABS_API_KEY`,
   and optionally `CLAUDE_MODEL` (default `claude-sonnet-5-5`) and `ELEVENLABS_MODEL` (default `eleven_v4`).

## How it's built

- `src/` - React UI (Vite). `VideoView.jsx` is the workspace, `Admin.jsx` the review queue, brands and people.
- `server/router.js` - the whole API and the stage logic. `server/ai.js` - Claude and ElevenLabs calls.
  `server/db.js` - Supabase or in-memory storage. `server/auth.js` - Supabase login or the dev login.
- `functions/api/[[path]].js` - the Cloudflare Pages Function that serves `/api/*`.
- `skills/` - brand skills bundled for the mock database (`npm run skills`).

Every AI draft the admin sees shows its token count, so you can see what each step costs.
