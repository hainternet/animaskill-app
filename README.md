# Mubbo app (POC)

The customer workspace for Mubbo: a customer pastes a script or brief, and the video moves through
**script → voiceover → frames → animation**, then the final MP4. The AI makes each step from the brand's motion skill,
and the customer approves it or asks for changes, on their own.

What's real in this POC:

- **Script** - written by Claude from the brand's skill.
- **Voiceover** - two ElevenLabs takes in the brand's voice, with word timings.
- **Frames** - Claude designs the video as a scene spec timed to the approved take. The app shows it as storyboard
  stills, drawn by the same Remotion components that render the final video.
- **Animation** - its own approval step: the approved frames play in motion with the voice, and the customer approves
  them or asks for motion changes (with their own change rounds). Nothing is rendered before this approval.
- **Music** - at the animation step the customer picks the video's track from the brand's library or searches free
  music on Openverse (only CC0, public domain and CC BY tracks, which allow use in client videos). The chosen track is
  copied into our storage, and CC BY tracks come with a credit line to paste into the post.
- **Video** - "Approve and render" renders the MP4 with Remotion on AWS Lambda and delivers it in the chat
  (see `render/LAMBDA.md`). Without AWS set up, the render is simulated and the animation plays in the browser.
- **Self-serve by default** - AI output goes straight to the customer. For a brand set to "check drafts first"
  (in Brands), each output waits in your review queue until you publish it; there you can edit the script,
  fix the voice text (pronunciation) and regenerate, or regenerate any draft with an instruction.
- **Change rounds** - each step includes `included_rounds` free change rounds per video (default 2).
  After that a change uses one of the brand's credits; with no credits, changes are blocked.
  Changes the admin makes never count.
- **Plan** - customers can start `plan_videos` videos a month.

Not in the POC: payments, the Hebrew interface, and file uploads from the customer.

## Run it locally

```bash
npm install
npm run dev          # http://localhost:8788
```

`npm run dev` also starts a local renderer (port 8790) that turns approved videos into real MP4 files on your computer,
the same way Remotion on AWS does in production; the first render takes a little longer while it prepares.

With no keys, everything runs on an in-memory database with canned AI output and a "pick who to be" login
(Orens College as the customer, or the admin). Data resets when the server restarts.

To use the real AI locally, copy `.dev.vars.example` to `.dev.vars` and add `ANTHROPIC_API_KEY`,
`ELEVENLABS_API_KEY` and `ORENS_VOICE_ID`. Any key you leave out falls back to mock output for that step.

## Set it up for real (Supabase + Cloudflare)

1. **Supabase**: create a project. Open `supabase/setup.sql`, replace `YOUR_EMAIL_HERE` at the bottom with your
   email, then paste the whole file into the SQL editor and run it once. It runs every migration (001–010), adds
   Orens College and Paz Sport, and makes you admin. (`node scripts/make-setup-sql.mjs` rebuilds it after a new migration.)
   Under Authentication → URL configuration, set the site URL to `https://app.mubbo.io`.
2. **Cloudflare Pages**: create a project named `mubbo-app` connected to this repo, framework preset none,
   build command `npm run build`, output folder `dist`. Add these environment variables (as secrets):
   `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`, `ELEVENLABS_API_KEY`,
   and optionally `CLAUDE_MODEL` (default `claude-sonnet-5-5`) and `ELEVENLABS_MODEL` (default `eleven_v4`).
   Under Custom domains, add `app.mubbo.io`.
3. **People**: log in as admin and use **People** to add each customer's email and brand.
4. **Rendering**: follow `render/LAMBDA.md` to set up Remotion on AWS and add the `REMOTION_*` variables.
   Background removal for product photos is optional: run the cut-out server and set `CUTOUT_URL`.
5. **Each brand** needs its logo, design tokens and voice under Brands, plus a music library of tracks licensed for
   commercial client work. Each video picks its track at the animation step.

## How it's built

- `video/` - the Remotion element library and composition, shared by the app (storyboard, preview) and the renderer.
  `video/specs/orens-site-manager.json` is the worked example Claude learns from.
- `server/spec.js` - the scene spec format, its validation, and the prompt docs. `server/render.js` - Lambda renders.
- `render/render.mjs` - renders a spec locally (stills and MP4), for testing motion changes.

- `src/` - React UI (Vite). `VideoView.jsx` is the workspace, `Admin.jsx` the review queue, brands and people.
- `server/router.js` - the whole API and the stage logic. `server/ai.js` - Claude and ElevenLabs calls.
  `server/db.js` - Supabase or in-memory storage. `server/auth.js` - Supabase login or the dev login.
- `functions/api/[[path]].js` - the Cloudflare Pages Function that serves `/api/*`.
- `skills/` - brand skills bundled for the mock database (`npm run skills`).

Every AI draft the admin sees shows its token count, so you can see what each step costs.
