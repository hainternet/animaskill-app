-- Mubbo database setup. Run once on a NEW Supabase project: SQL editor → paste all → Run.
-- Before running: replace YOUR_EMAIL_HERE at the very bottom with the email you'll log in with.

-- ===== 001_init.sql =====
-- Animaskill POC schema.
-- All reads and writes go through the Cloudflare API with the service role key,
-- so row level security is on with no policies: the browser can't touch tables directly.

create extension if not exists "pgcrypto";

create table brands (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  initial text not null default 'A',           -- letter shown in the brand tile
  color text not null default '#16193E',        -- tile background
  accent text not null default '#F57F20',       -- tile letter colour
  skill_md text not null default '',            -- the brand motion skill, as markdown
  voice_id text,                                -- ElevenLabs voice for this brand
  plan_videos int not null default 4,           -- videos included per month
  included_rounds int not null default 2,       -- free change rounds per stage, per video
  credits int not null default 0,               -- extra change rounds the customer can buy
  created_at timestamptz not null default now()
);

create table members (
  email text primary key,                       -- matched against the Supabase Auth email
  role text not null check (role in ('admin','customer')),
  brand_id uuid references brands(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table videos (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands(id) on delete cascade,
  title text not null,
  format text not null default '1080x1920',
  stage text not null default 'script' check (stage in ('script','voiceover','frames','animation','done')),
  rounds jsonb not null default '{"script":0,"voiceover":0,"frames":0}',
  created_at timestamptz not null default now()
);

-- Everything that appears in a video's chat: customer messages, AI outputs, system notes.
-- AI outputs start as 'pending' and only reach the customer once an admin publishes them.
create table items (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references videos(id) on delete cascade,
  kind text not null check (kind in ('message','script','voiceover','frames','delivery','system')),
  stage text not null,
  author text not null default 'ai' check (author in ('ai','customer','admin','system')),
  status text not null default 'published' check (status in ('pending','published','approved','superseded')),
  payload jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index items_video on items(video_id, created_at);
create index items_pending on items(status) where status = 'pending';
create index videos_brand on videos(brand_id, created_at);

alter table brands enable row level security;
alter table members enable row level security;
alter table videos enable row level security;
alter table items enable row level security;

-- Voiceover takes are stored here; the API hands out public URLs.
insert into storage.buckets (id, name, public) values ('audio', 'audio', true)
on conflict (id) do nothing;

-- ===== 002_self_serve.sql =====
-- Self-serve: AI output goes straight to the customer.
-- Turn review_required on for a brand to check its drafts before the customer sees them.
alter table brands add column if not exists review_required boolean not null default false;

-- ===== 003_render.sql =====
-- Rendering: each brand's design tokens, logo and music, and the render job on each video.
alter table brands add column if not exists tokens jsonb;          -- colours and font for the renderer
alter table brands add column if not exists logo_url text;
alter table brands add column if not exists music_url text;
alter table brands add column if not exists music_volume real not null default 0.14;
alter table videos add column if not exists render jsonb;          -- { id, status, progress, url, error }

insert into storage.buckets (id, name, public) values ('assets', 'assets', true)
on conflict (id) do nothing;

-- ===== 004_animation_step.sql =====
-- The animation becomes its own approval step, with its own change rounds.
alter table items drop constraint if exists items_kind_check;
alter table items add constraint items_kind_check
  check (kind in ('message','script','voiceover','frames','animation','delivery','system'));

-- ===== 005_music_library.sql =====
-- Each brand keeps a music library; each video picks its own track at the animation step.
alter table brands add column if not exists music jsonb not null default '[]';
update brands set music = jsonb_build_array(jsonb_build_object('id', 'default', 'name', 'Music', 'url', music_url))
  where music_url is not null and music = '[]';

-- ===== 006_video_format.sql =====
-- The video size is now chosen per video ("9:16", "4:5", "1:1", "16:9").
alter table videos alter column format set default '9:16';
update videos set format = '9:16' where format = '1080x1920';

-- ===== 007_brand_pack.sql =====
-- Each brand renders with its own element pack (video/packs/<pack>): its scenes, elements, looks and transitions.
alter table brands add column if not exists pack text not null default 'orens';

-- ===== 008_brand_site.sql =====
-- The brand's website: product photos, names and prices are pulled from it.
alter table brands add column if not exists site_url text;

-- ===== 009_voice_options.sql =====
-- Up to 3 voices a brand's customers can choose from (the default voice_id is always the first), and the pick per video.
alter table brands add column if not exists voice_options jsonb not null default '[]'::jsonb;
alter table videos add column if not exists voice_id text;

-- ===== 010_brand_hebrew.sql =====
-- A brand's name in Hebrew (shown in the Hebrew interface) and the example shown on its new-video page.
alter table brands add column if not exists name_he text;
alter table brands add column if not exists example_brief text;

-- ===== First brands =====
insert into brands (name, name_he, initial, color, accent, pack, example_brief, skill_md, site_url, logo_url, tokens, voice_id, voice_options, plan_videos, included_rounds, credits)
values ('Orens College', 'מכללת אורנ׳ס', 'א', '#16193E', '#F57F20', 'orens', 'קורס מנהל עבודה במכללת אורנ׳ס. 3 שנים בשלד אצל קבלן רשום? …',
$skill$---
name: "orens-brand-motion"
description: "House style for motion videos made for Orens College (מכללת אורנס, orens.org.il): brand colours, Hebrew RTL type, logo, motifs and the shared motion rules, for After Effects work."
---

# Orens College brand motion

Client skill for Orens College (מכללת אורנס), a vocational college network with branches in Tel Aviv (Ramat Gan), Haifa, Hadera and Ashdod. It runs professional courses in health, technology and AI, management, accounting, metal and industry, security and vehicles, many supervised by the Ministry of Labor or Ministry of Health. The audience is adults retraining for a job, career changers and parents studying alongside work.

The motion rules are the studio's house rules (shared with every client skill). Only the brand layer is Orens-specific. The brand was taken from the live website (orens.org.il, December 2026) because the client has no brand-assets pack. Anything marked VERIFY should be confirmed with the client before a final delivery.

Use this skill together with the After Effects Bridge tools (run_jsx, render_frames, get_comp_info). If this is the first script in the conversation, read the bridge's ae_scripting_guide first.

## Order of work (do not skip steps 1 and 2)

Every video starts with a storyboard and is animated only after that, even when the request sounds like "just animate it". Frames are cheap to change, and animation built on a layout nobody approved has to be redone.

1. Voiceover, then approval.
   - Skip this step when the user says they made the voiceover themselves and the audio file is in the video's Audio folder: use that file as the approved voiceover. Do not generate a new one and do not ask for approval of it. Only skip on the user's explicit word; an audio file that happens to be in the folder is not enough.
   - Otherwise, when the video has narration and no recording was supplied, generate it from the approved script with the ElevenLabs connector (creative_generate_speech). The Orens default voice is "Nimrod - Warm & Confident" on eleven_v4; confirm its voice_id with creative_list_voices (languages: he) rather than from memory. Leave the default of two takes.
   - Download both takes from the generation's content URL (creative_get_flow_run_status) into the video's Audio folder, send them to the user so they can listen in the chat, and keep each take's word timings.
   - Wait for the user to pick a take, or ask for changes (wording, pace, emphasis, a mispronounced name), before storyboarding. Every generation spends credits, so never regenerate to retry without asking. A script change after this point means a new voiceover and a new approval.
   - Hebrew: listen for names and terms (course names, אורנ'ס, Latin words such as AI or CNC). If one comes out wrong, fix it in the prompt with spelling or niqqud.
   - Before a final delivery, confirm the ElevenLabs plan in use allows commercial use.
2. Storyboard, then approval.
   - If an "Orens Design System" artifact exists (list artifacts of type "Design System"), it is the source of truth for the brand. If it doesn't exist, use the Brand section below, and offer to build that artifact from it.
   - Tie each frame to its line in the approved voiceover. For a generated take, use the word timings ElevenLabs returned with it. For a recording the user or client supplied, time it with ffmpeg silencedetect plus a word map from a Hebrew transcript.
   - Build a storyboard canvas from the Design artifact type: one frame per scene at the video's size (1080x1920 by default) showing its key moment, each titled "NN · start to end · spoken line", with a sticky note under it that describes the motion and the timing of each beat.
   - Send the storyboard and wait for approval or redlines before opening After Effects. If the user supplies their own frame designs, rebuild those instead of designing new ones.
3. Animate the approved frames to the approved voiceover in After Effects (see Workflow).
4. Review the render (see Review), then deliver.

## Brand

### Colours (hex, sampled from the site and logo)

- Navy (main background): #16193E. Deeper navy #11132C, and #151738 for cards and tiles. Night #090913 is for deep vignettes only, never a whole scene.
- Mid navy (secondary buttons, raised cards, glow tint): #292C57.
- Orange (the accent: CTA pills, highlighted words, dots, active states): #F57F20.
- Logo gradient (for the ס ring and big hero accents only): amber #F99D1B to deep orange #F26621, light at the top and deep at the bottom.
- Peach (soft glow, secondary light scenes): #FFBC7D.
- Slate lavender (secondary text on navy, inactive items): #999BAE, and #8A8CA4 for small print.
- Light grey (light scenes, cards on light): #EDEDED. White #FFFFFF for text on navy.
- Text on light backgrounds: #212121.
- Not the brand: the site's cookie-banner blue #1863DC and the Elementor default green #61CE70. Never use them.

Lead colour: navy, with orange as the single accent. Orange should cover less than about 15% of a frame, so it keeps reading as a highlight. Light scenes (#EDEDED or white with navy text) are for contrast beats, such as testimonials or a course list.

### Type (Hebrew, right to left)

- Headlines: Almoni Tzar (the narrow cut). Bold (700) for headlines and numbers, Regular (400) for supporting lines. On the site it is loaded as the families "Almoni" and "Almonibold", from the theme's almoni-tzar TTF files.
- Body and small text: Noto Sans Hebrew (free on Google Fonts), at 300 to 500.
- Buttons and pills: Open Sans Hebrew Condensed, 500 to 600.
- VERIFY licensing: Almoni is a commercial font from the AAA foundry. Get the font files, or confirmation that we may use them, from the client. Do not just take the TTFs from their server. Until then, fall back to Noto Sans Hebrew Bold for headlines and say that you did.
- Hero headlines are big, bold and white, for example "תתחילו לחשוב גבוה" at about 90px on the site, which is roughly 150 to 190 px in a 1920 frame.

RTL in After Effects:
- Set Hebrew text layers to right-to-left paragraph direction and the Middle Eastern (Universal) text engine, through the TextDocument direction and composer settings where this AE version supports them, or through File > Project Settings > Text Engine. Check how the bridge handles this in ae_scripting_guide.
- Check every reveal in a render: the text sweep must travel right to left, from the first Hebrew letter to the last. Index-based selectors count in logical (reading) order, so offset 0 is the rightmost letter. Confirm this on the first line you build.
- Punctuation, Latin words (AI, CNC) and numbers inside Hebrew lines: check their placement in a render, because the full stop belongs at the left end.
- Right-align multi-line Hebrew text. Centred text is fine for single hero lines.

### Logo

- The wordmark is "אורנ'ס" in white. The final ס is a thick ring with the orange gradient, there are three orange dots (a segol) under the נ, a small white graduation cap sits on the א, and the orange tagline under it reads "רשת מכללות להכשרה מקצועית מתקדמת".
- Two versions exist. On navy: white wordmark (the website's PNG). On white: navy wordmark with the same orange ס, dots and tagline (used on their YouTube avatar and Shorts end cards). Use the version that matches the ground. Never put the white-wordmark version on a light ground.
- Assets on the site: https://www.orens.org.il/wp-content/uploads/ORENS_LOGO.png (480x252, transparent PNG, white wordmark) and the square tile cropped-squarelogoorens-270x270.jpg. No file of the navy-wordmark version was found online. VERIFY: ask the client for both versions as vector (SVG, AI or PDF). The PNG is too small to show larger than about 480 px wide without softening, and the logo can only assemble (letters, ring, dots and cap as separate layers) from vector. If only the PNG exists, keep the logo at its native size or smaller and animate it as one piece. Do not redraw or trace the logo without the user's go-ahead.
- No glow or drop shadow directly behind the logo.

### Signature motifs (use these, so the videos read as Orens and not as generic)

1. The upward path. The site's "journey" graphic is a thin, softly curving line that winds up and across a navy field through icon stations (course → certificate → placement → work), and the active station fills orange. It matches the tagline "תתחילו לחשוב גבוה" (think high). Use it as a recurring spine: a line that draws itself upward, with stations lighting up orange on their spoken word. Here a thin stroke is a brand element: the path line is about 2 to 3 px, slate lavender at 40 to 60%. The station nodes are discs, navy with a slate edge when inactive and filled orange when active.
2. The three dots. These are the segol under the נ, and the orange full stops in "ללמוד. להתמקצע. להתקדם." A three-beat line lands word by word, each followed by an orange dot that pops in (scale 0 to 110 to 100, small) on the word. The dots can also gather into the logo's segol in the end frame.
3. The ס ring. The orange gradient ring can open a scene (the next scene is revealed inside it as it grows) or frame a key number.
4. The graduation cap. It is used once per video at most, as a small accent: the cap drops onto the א in the end frame, or onto a graduate's photo. Never as a cartoon.
5. Pills. CTA and label pills are fully rounded (radius 999), orange with white text ("קורסים מובחרים"), or mid navy with white text for secondary pills.

### Imagery

Use real photographs of adults at work in the trades taught: a dental assistant, an optician, CNC and plasma cutting, a surgeon's notes, an office. Put them on rounded cards (radius about 24 px) over navy, with a slow push-in. Photos of real alumni or lecturers only come from the client and need their consent; never use stock photos to stand in for a named person. Icons are simple white line icons, as on the site.

### Voice and claims

- Hebrew, addressing the viewer in the plural ("תתחילו", "בואו לבחור"). Warm, encouraging and confident, aspirational without hype.
- Key messages: practical training for the Israeli job market, small classes with personal attention, lecturers from the field, flexible schedules (morning, evening, Friday), ministry supervision, and alumni placed in jobs.
- Taglines from the site: "תתחילו לחשוב גבוה", "ללמוד. להתמקצע. להתקדם.", "הדרך שלכם להתחיל לבלוט בשוק העבודה!"
- Claims: say "השמה מובטחת" (guaranteed placement) only for the specific tracks where the client says it applies. Name ministry supervision only for courses that have it. Never invent salaries, placement rates or student numbers. Use only figures the client supplied.

### Highlights

One key phrase per headline. On navy, colour the word orange (#F57F20). For a big number, use an orange box with white text, or the number inside the ס ring. Do not use a yellow or orange highlight strip (a box behind a phrase of running text).

## Off-brand, never use

- Freemius colours (purple, mint, yellow, pink) and other clients' assets.
- The cookie-banner blue and Elementor green.
- Pastel or childlike grounds, and whole scenes in pure black.
- Thin outline circles as decoration or to lead a reveal. The path line and the station node edges of motif 1 are the only exception.
- A highlight strip behind text.
- Any pointer other than the house cursor image (see Mouse cursor).
- Left-to-right reveals on Hebrew text.

## Their current videos (YouTube @orens.michlala, reviewed December 2026)

Know what the client already posts, so new work fits in but clearly raises the level. Their Shorts are vertical (720x1280 uploads) live-action videos, roughly 15 to 75 s long, in three formats:

1. Presenter walk-and-talk. A presenter in smart clothes (white shirt, dark trousers) walks toward the camera through the campus corridors, classrooms and computer labs, talking to camera. Branded wall signs (a navy panel with the logo) appear in the background.
2. Studio interview. A podcast-style setup with two people at microphones on boom arms, a colourful mural behind, plants in the foreground. There's a cutaway B-roll strip of the trade in action (for example a dental clinic).
3. Student testimonial. A single student sits against a warm mustard-yellow wall, framed waist-up and centred, talking about their course.

Their on-screen graphics:
- Captions: bold white Hebrew (an Almoni-style condensed bold) with a dark soft shadow or outline, one or two short lines, centred around chest height. They change phrase by phrase in sync with speech.
- Emphasis captions: for the key words, a two-tier caption (a small line above, then one huge bold word, sometimes underlined with a thin white rule), such as "כל פנייה / נענית" or "הוא מעצב / מוקלט".
- Title cards: a full navy frame with three or four white rectangular boxes stacked down the centre, each holding one short question in bold orange ("אחרי הלימודים / איך מתקדמים / ואיך מוצאים / עבודה בתחום?"). They appear one per beat, with the logo (white wordmark) at the bottom. This card is theirs: reuse its structure (navy, stacked boxes, orange text), but animate it better.
- End card: the navy-wordmark logo on a plain white frame, usually with a slow scale-up.
- Occasional stock-style stickers (a red "100%" in a speech bubble). These are off-brand; replace them with the orange number box or the ס ring.

## Two kinds of Orens video

At the start of each job, decide which kind it is, and name it in the storyboard. When there is no presenter or footage, the job is a motion-graphics video, not a reason to ask for footage.

1. Motion graphics (no presenter). A fully designed piece, such as a course promo, an explainer, an announcement (a new branch, a new course, registration dates) or an ad. Everything in this skill applies as written: the brand motifs (journey path, three dots, ס ring), text sweeps, stamps, transitions and drifting navy backgrounds. Course photos or short B-roll clips can sit on cards inside the design, but the graphics carry the video. A voiceover drives the timing as usual. Without one, time the beats to the music, and use the reading times for text the voice doesn't speak.
   - They have posted no motion-graphics videos yet, so this is new ground for them. Still bring in their recognisable pieces where they fit: the stacked-box title card as a scene, white bold Hebrew type, and the logo end card. That way the piece sits naturally next to their footage videos on the channel.
   - Storyboard frames are designed frames, as for any motion piece.
2. Footage with graphics (a presenter, interview or testimonial). Their own filmed material, with our captions, title cards, lower thirds and end card on top. Follow Working with footage below, plus the motion principles for every graphic element. Keep their white captions, stacked-box title card and white logo end card, and lift them with the house motion rules: smooth RTL sweeps instead of hard caption cuts, stamped emphasis words, the journey path and the three dots as transitions.

Both kinds are made vertical by default (see Comp).

## Working with footage (vertical Shorts and Reels)

This section is for footage videos. Its safe zones apply to every vertical video, motion graphics included.

- Safe zones in 1080x1920: keep text and key graphics out of the bottom 420 px (the channel name, title and Subscribe button cover it on Shorts and Reels), out of the right 140 px from y 900 down (the like, comment and share buttons), and out of the top 160 px. Captions sit between y 1050 and 1400, centred.
- Captions: Almoni Tzar Bold, white, 64 to 80 px, at most two lines of about 18 characters each, with a soft dark shadow (night, 60% opacity, distance 0, softness 18). Avoid hard black strokes. Each phrase reveals with the smooth sweep (right to left) on its first spoken word. Change phrases on the voice's natural breaks, never mid-word. Words the voice stresses can turn orange (one per caption at most).
- Emphasis captions: a small line (48 px) over one huge word (160 to 220 px). The big word stamps on (house stamp, with motion blur off on the text), and a 6 px white or orange underline draws under it from right to left.
- Title cards: navy frame, white boxes (radius 8, inner padding 24 px), orange bold text. The boxes drop in one by one on the spoken beat with the card-drop settle, from the right side, and the logo fades up at the bottom. Hold the card until the last box has been readable for 1 s. The same card works as a scene in a motion-graphics video.
- Lower thirds for people: a white pill with the name in navy bold and the role in orange, entering from the right edge. The name must match what the client supplied.
- Footage treatment: no heavy colour grades, and never make the trade footage look like stock. Keep a slow push-in (100 to 104%) on static interview shots. Hard cuts between footage shots are fine. House transitions are for moments between graphics and footage.
- Ask for the original footage files (not YouTube downloads) and the voice transcript before storyboarding. The storyboard frames for a footage video are stills from the footage with the planned graphics drawn on top.
- Faces: use the presenter, students and lecturers only in footage the client supplied. Their consent is the client's to confirm.

## Keep every video looking new

Each new Orens video must look clearly different from the previous Orens videos. Before storyboarding, look at the last one or two (their storyboards or renders) and pick a different main layout idea, background treatment, colour lead (navy-led vs a light scene-led video) and transition style, while staying inside these rules. Say in the storyboard what is new compared with the previous video.

## End frame

The default end frame is the Orens logo alone, centred, on the ground the video ends on: the navy-wordmark logo on white (as their own Shorts end), or the white-wordmark logo on navy with a soft drift in the background glows (the natural close for a navy-led motion-graphics video). Give it a slow scale-up (100 to 106% over the hold) and the three dots popping in as a last beat. In a vertical frame, centre the logo slightly above the middle, clear of the bottom safe zone. The tagline is part of the logo. Add extras (a CTA pill such as "קורסים מובחרים", the site URL www.orens.org.il, a phone number or WhatsApp) only when the user asks for them for that video. VERIFY the phone number and URL with the client before using them.

## Mouse cursor

Always use the house cursor image. Never draw a vector arrow or use any other pointer. The file is `cursor.png` (191x236, a solid near-black arrow with rounded corners), kept at ~/Movies/BFCM_2026/Assets/cursor.png.
- Copy it into the new video's `Assets` subfolder and import it into an "Assets" folder in the project. Use it as a footage layer, with the anchor at the tip (about [8,8]), scale about 32%, and a soft drop shadow (night colour, about 30% opacity, distance 8, softness 16).
- On navy, add a thin white outer stroke or a white glow of about 2 px to the cursor so it stays visible.
- A click is a short scale press (100% to about 88% and back over about 0.25 s) on the spoken word, with the clicked item changing state on the same frame.
- In storyboards, use the same image (uploaded as an asset).

## Comp

Vertical 1080x1920 is the default for both kinds of Orens video (Shorts, Reels, TikTok). Use 1920x1080 only when the user asks for it, for example for the website or YouTube long-form. Both at 30 fps, motion blur on, shutter angle 200. In vertical frames, scale the type sizes given for 1920x1080 to the 1080-wide frame (a hero line is about 120 to 150 px), and respect the safe zones in Working with footage. In vertical motion graphics, keep the focal element in the upper middle (y 500 to 1300), and let the journey path climb from bottom to top rather than across. Keep one project folder per video, for example ~/Movies/Orens/<Video name>/, with an Assets subfolder.

## Motion principles (house rules, shared across clients)

1. Calm and organic, never shaky. No bounces or overshoot on text. Text and UI arrive on long soft eases (AE influence out 10, in 92, the default "land").
2. Text reveals are one smooth sweep from the first character to the last (right to left for Hebrew). They are not word by word and not letter pops. A soft edge about 3 characters wide travels across the line: letters arrive from opacity 0, blur 7, 14 px lower. The newest letters carry an accent tint (orange on navy, navy on light) that fades once the line is done. The edge must keep its width to the very end (see Recipes), or the last letters snap on. A line with a coloured phrase is ONE text layer, with the phrase coloured by an index-range Fill Color animator.
3. Stickers, badges and stamped numbers appear at full opacity at about 175% scale, tilted. They slam down to about 94% in about 0.16 s (accelerating), spring to 102%, and settle at 100% and the design angle. Add a short decaying jolt to the scene camera on impact. Never type a sticker letter by letter, and turn motion blur off on its text layer.
4. Time everything to the voiceover. Reveals start on the spoken word and finish by the end of the phrase. List items appear when they are spoken.
5. Nothing freezes. Keep a slow camera push (scale 100 to 103 over the scene) and drifting background glows (sine drift), mid navy #292C57 and a faint peach or orange glow at 10 to 20% on navy. Decor gets gentle idle motion after it lands. Never wobble content that should read as a grid.
6. Transitions: soft blur dissolves (the outgoing scene blurs up and scales to about 112%, the incoming one fades in from blur), match cuts where an element carries across (the path continues into the next scene, a station node becomes the next background), or the ס ring reveal. Incoming scenes start at 100% scale or larger. Turn on Gaussian Blur "Repeat Edge Pixels" on full-frame layers that blur. A transition never starts before the outgoing text was readable.
7. Continuity across cuts: carry the same object between shots (same position, scale, rotation, blur), handing off on the exact same frame.
8. Long list scenes need progression: items wait greyed out (slate lavender) and switch on in turn on their spoken word (they brighten to white, lift slightly, and an orange dot or check appears). No glows around items.
9. Logo intro: build the logo large in the centre, then glide it to its final place while the scene layout sweeps in around it. If only the PNG logo exists, fade and blur it in as one piece.
10. Frames are video, not slides: one focal element at centre stage, and elements entering over and covering each other. Opening lines start large and central, then move up and shrink when the main visual arrives. Never open on a small caption in an empty frame. For Hebrew, the mirror of the usual rule applies: no presentation layout with text on one side and a visual on the other.

## Motion types (pick per event)

- Entry: the house "land" ease.
- Exit: shorter than the entry (about 0.3 to 0.4 s) and accelerating away.
- State change (an element moving to a new place): asymmetric ease-in-out that keeps the object's identity.
- Impact (objects landing): a gravity curve and then a small settle. For objects only, never for text.
- Drop (building a structure level by level, such as a scaffold, shelves or a stack of cards): each piece fades in about 100 px above its rest position (opacity reaches 100% in the first quarter of the fall) and falls with gravity, slow at first and speeding up, over about 0.3 to 0.35 s (ease out 70 on the first key, in 8 on the landing key; in code, cubic-bezier(0.7, 0, 0.92, 1)). On landing it settles up 6 px and back over about 0.2 s. Vertical motion blur only while it falls, light (no more than about 5 px). Pieces drop one after another with overlapping starts (about 0.23 to 0.28 s apart), bottom level first. Supports (posts) grow upward in steps ahead of each level, and any label on a level pops in (scale 30 to 100%, about 0.35 s) as that level lands. Never draw a dropping piece in from the side.
- Weight: large elements move slower and land softer than small ones.
- Stagger: vary it by meaning. Never use equal offsets on everything.
- Elements entering near a headline come in from the sides, not across the text.
- Path draw (motif 1): Trim Paths End on the land ease, timed so the line reaches each station on its spoken word. The station turns orange with a small scale pulse (100 to 108 to 100) as the line arrives.

## Reading time

Every line must be fully readable and still before anything covers or removes it. Hold for at least about 0.5 s on a short emphasised word, about 1 s on a full line, and 1.2 to 1.8 s on text the voice doesn't speak, counted from when the sweep finishes. If the window is too short, finish the sweep sooner or move the transition into the next pause. Never speed everything up to fit. Hebrew is read right to left, so allow a beat longer when a line mixes in Latin words or numbers.

## Workflow (After Effects, after the storyboard is approved)

1. Inspect: run get_project_info, and get_comp_info on any comp you will touch.
2. Use one project per video and never create a new .aep for a revision. Organise it in folders: "Main" (one full-length main comp per version), "Scenes vN", "Audio", "Assets" and "Solids". For a new round of changes, duplicate only the comps that change, suffix them with the new version, and build a new main comp in "Main". Never overwrite approved work. Disable replaced layers instead of deleting them.
3. Build the static layout first and check it against the approved storyboard frame (render a frame and compare), including the RTL direction and font. Then animate.
4. Render frames at the key moments and fix what looks off before reporting.
5. Run the Review on every full cut before delivering.
6. Save the project at the end of each change.
7. When the user reports a timecode, render the frames on both sides and compare layer values to find the jump.
8. Final renders: never call renderQueue.render() inside run_jsx. Queue the item, then use app.scheduleTask("app.project.renderQueue.render();app.project.save();",300,false).

## Review

Sample the render every 0.5 s with timestamps (ffmpeg fps=2 contact sheets) and check it against the voiceover. Do not change the project during a review.

A 0.5 s sheet only checks layout and timing. It cannot show how something moves: at that rate a falling bar, a sliding one and one drawing in look the same. Check every motion at full frame rate before calling it done: step through each animated moment frame by frame (ffmpeg at the comp's fps, cropped to the moving element) and confirm its direction, ease and settle. When rebuilding or matching an existing video (for example rebuilding an After Effects cut in another engine), first study the original's motion at full frame rate, frame by frame, and match it from that. Never infer motion from a coarse sheet, and never replace a move you have not studied with a guess. Check, in this order:
1. Reading time.
2. Hierarchy.
3. Timing.
4. Motion behaviour.
5. RTL and type: reveal direction, punctuation placement, the fallback font used by mistake.
6. Technical problems: jumps across cuts, clipping, hard glows, popping layers.
7. Claims: no unapproved numbers or guarantees.

Report each issue with its timecode, why it hurts, the fix, and a priority (P0, P1 or P2).

## Recipes (ExtendScript, ES3)

Keyframes with the house ease:

```js
function dims(p){var t=p.propertyValueType;if(t==PropertyValueType.TwoD_SPATIAL||t==PropertyValueType.ThreeD_SPATIAL)return 1;if(t==PropertyValueType.TwoD)return 2;if(t==PropertyValueType.ThreeD)return 3;return 1;}
function k(p,ts,vs,ease){ // ease: undefined = land [92,10], 'lin', [in,out], or a list of per-key [in,out]
  while(p.numKeys)p.removeKey(1);p.setValuesAtTimes(ts,vs);
  for(var i=1;i<=p.numKeys;i++){
    var e=ease;if(e&&typeof e!='string'&&typeof e[0]=='object')e=e[i-1];
    if(e=='lin'){p.setInterpolationTypeAtKey(i,KeyframeInterpolationType.LINEAR,KeyframeInterpolationType.LINEAR);continue;}
    var inf=e?e[0]:92,outf=e?e[1]:10,d=dims(p),a=[],b=[];
    for(var j=0;j<d;j++){a.push(new KeyframeEase(0,inf));b.push(new KeyframeEase(0,outf));}
    p.setTemporalEaseAtKey(i,a,b);
    if(p.isSpatial)p.setSpatialTangentsAtKey(i,[0,0,0],[0,0,0]);
  }
}
// gravity drop = first key [x,70], landing key [8,x]; accelerating exit = first [x,15], last [20,x]; land = [92,10].
```

Offset-based smooth sweep:

```js
function sweep(L,t0,t1,accentRGB,w){ // w = soft edge in characters (3)
  var n=L.property("Source Text").value.text.length;w=w||3;var wp=w/n*100;
  var an=L.property("ADBE Text Properties").property("ADBE Text Animators");
  var A=an.addProperty("ADBE Text Animator");A.name="type";var pr=A.property("ADBE Text Animator Properties");
  pr.addProperty("ADBE Text Position 3D").setValue([0,14,0]);pr.addProperty("ADBE Text Opacity").setValue(0);pr.addProperty("ADBE Text Blur").setValue([7,7]);
  var S=A.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
  S.property("ADBE Text Range Advanced").property("ADBE Text Range Shape").setValue(2);
  S.property("ADBE Text Percent Start").setValue(0);S.property("ADBE Text Percent End").setValue(wp);
  k(S.property("ADBE Text Percent Offset"),[t0,t1],[-wp,100],[45,35]);
  if(accentRGB){an=L.property("ADBE Text Properties").property("ADBE Text Animators");
    var B=an.addProperty("ADBE Text Animator");B.name="glow";B.property("ADBE Text Animator Properties").addProperty("ADBE Text Fill Color").setValue(accentRGB);
    var S2=B.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
    S2.property("ADBE Text Range Advanced").property("ADBE Text Range Shape").setValue(4);
    S2.property("ADBE Text Percent Start").setValue(-wp*0.6);S2.property("ADBE Text Percent End").setValue(wp*1.4);
    S2.property("ADBE Text Percent Offset").expression='text.animator("type").selector(1).offset';
    S2.property("ADBE Text Range Advanced").property("ADBE Text Selector Max Amount").expression='o=text.animator("type").selector(1).offset; linear(o,'+(100-wp*1.6).toFixed(2)+',100,100,0)';
  }
}
// Orens accent: orange [0.961,0.498,0.125] on navy; navy [0.086,0.098,0.243] on light.
```

Do not animate Start toward 100 with End = start + width, because End clamps and the edge squeezes.

To colour one phrase, add a Fill Color animator with an index-unit selector (ADBE Text Range Units = 2, then ADBE Text Index Start / End) before the sweep. Line breaks are not counted in the indices.

Stamp:

```js
function E(a){return [new KeyframeEase(0,a),new KeyframeEase(0,a),new KeyframeEase(0,a)];}
var S=null.property("ADBE Transform Group").property("ADBE Scale");
S.setValuesAtTimes([t,t+0.16,t+0.24,t+0.36],[[175,175],[94,94],[102,102],[100,100]]);
S.setTemporalEaseAtKey(1,E(33),E(75));S.setInterpolationTypeAtKey(2,KeyframeInterpolationType.LINEAR,KeyframeInterpolationType.BEZIER);
// camera jolt: var h=HIT;var d=time-h;value+(d>0&&d<0.5?[0,Math.sin(d*40)*7*Math.exp(-d*12)]:[0,0])
```

Card drop with settle: keyframe position [start, rest, rest-10px, rest] at [t, t+0.42, t+0.52, t+0.62] with eases [[50,70],[8,40],[60,40],[85,15]]. Rotation overshoots by 1 to 2 degrees and settles by t+0.7.

Drifting navy background: a #16193E solid plus large solids (about 3600x2600) in #292C57, #11132C and a faint #F57F20 or #FFBC7D (10 to 20% opacity). Give them feathered elliptical masks (feather 300 to 550 px) and position expressions like `value+[Math.sin(time*0.32)*160, Math.cos(time*0.256)*112]`. Use feathered masks, not blurred shapes.

ס ring reveal: a filled circle shape scaled from 0 to past the farthest corner over about 0.6 s, used as the incoming scene's alpha track matte (layer.setTrackMatte(circle, TrackMatteType.ALPHA)). Its leading edge carries a thick gradient ring (amber to deep orange, stroke about 60 to 90 px) that grows with it and fades out once it passes the frame edge. The ring is thick, never a thin outline.

To retime to a new voiceover, pair the pauses of the old and new audio into anchors, enable time remapping on the scene precomps, and key linear remap values at the anchors.

## Pitfalls

- Scale is ThreeD, so setTemporalEaseAtKey needs 3 eases.
- A text selector's Max Amount lives under "ADBE Text Range Advanced".
- Adding a property inside a shape group invalidates earlier references to it, so fetch them again by name.
- Parent while the parent is at identity. A parent scaled to 0 breaks parenting.
- A newly added shape group goes to the bottom of the contents. Move it to index 1 to paint it on top.
- Disable motion blur on counting numbers and stamped text.
- AE Gaussian Blur looks about 2.5 times stronger than a canvas blur of the same number.
- Right after enabling time remapping, set its values one by one with setValueAtTime.
- After AE restarts, helpers on $.global are gone, so redefine them.
- If a Hebrew font is missing, AE silently substitutes another font and the letters can come out in the wrong order. Check the first render for the right font and the right direction.
- When duplicating a main comp for a new version, re-point its layers with replaceSource.

## Replies to the user

Describe changes in viewing terms (what moves, when, on which word), not in layer or code names. Say which version comp holds the change and that the project was saved.$skill$,
null, null, '{"font":"Noto Sans Hebrew","bg":"#16193E","bgTop":"#1D2160","bgDeep":"#11132C","bg2":"#292C57","accent":"#F57F20","glow":"#FFBC7D","text":"#FFFFFF","muted":"#999BAE","small":"#8A8CA4","ringFrom":"#F99D1B","ringTo":"#F26621"}'::jsonb, 'ZiofZHcEBTn5sRySe5h8', '["s0T0DT6EAPeX57MQpn3I","5ZuCTWWvxNUUVgzchR0n"]'::jsonb, 4, 2, 1);
insert into brands (name, name_he, initial, color, accent, pack, example_brief, skill_md, site_url, logo_url, tokens, voice_id, voice_options, plan_videos, included_rounds, credits)
values ('Paz Sport', 'פז ספורט', 'פ', '#000000', '#D93A1E', 'pazsport', 'מבצע סוף עונה בפז ספורט: 30% הנחה על כל החנות, עד יום שישי …',
$skill$---
name: "pazsport-brand-motion"
description: "House style for motion videos made for Paz Sport (פז ספורט, pazsport.co.il), the Ramat Gan sports shoe and sportswear store: brand colours, Hebrew RTL type, logo, motifs and the shared motion rules, for After Effects work."
---

# Paz Sport brand motion

Client skill for Paz Sport (פז ספורט, written PAZ-SPORT in the logo), a veteran family-run sports shoe and sportswear store in Ramat Gan with an online shop (pazsport.co.il). It sells running, training, football, tennis and padel shoes and clothing for men, women and children, plus equipment (balls, rackets), from brands such as Nike, Adidas, New Balance, Asics, Puma, Saucony, On, Converse and Wilson. Its promise is personal fitting: matching the right shoe to each customer's foot and needs, with warm, personal service. The audience is local athletes, runners, parents buying for kids, and online shoppers hunting for deals (seasonal sales, Black Friday, "מבצעי החודש").

The motion rules are the studio's house rules (shared with every client skill). Only the brand layer is Paz Sport-specific. The brand was taken from the live website (pazsport.co.il, December 2026) because the client has no brand-assets pack. Anything marked VERIFY should be confirmed with the client before a final delivery.

Use this skill together with the After Effects Bridge tools (run_jsx, render_frames, get_comp_info). If this is the first script in the conversation, read the bridge's ae_scripting_guide first.

## Order of work (do not skip steps 1 and 2)

Every video starts with a storyboard and is animated only after that, even when the request sounds like "just animate it". Frames are cheap to change, and animation built on a layout nobody approved has to be redone.

0. Footage videos only: when you receive a video, first cut the silences and edit it (see Working with footage). The storyboard and everything after it are timed to that edit.
1. Voiceover, then approval.
   - Skip this step when the user says they made the voiceover themselves (or the client recorded it) and the audio file is in the video's Audio folder: use that file as the approved voiceover. Do not generate a new one and do not ask for approval of it. Only skip on the user's explicit word; an audio file that happens to be in the folder is not enough.
   - Otherwise, when the video has narration and no recording was supplied, generate it from the approved script with the ElevenLabs connector (creative_generate_speech). No Paz Sport voice has been chosen yet: on the first video, list Hebrew voices with creative_list_voices (languages: he), suggest two or three that fit an energetic, warm sports-store voice, and let the user pick. Then offer to record the chosen voice's name in this skill. Always confirm the voice_id with creative_list_voices, never from memory. Leave the default of two takes.
   - Download both takes from the generation's content URL (creative_get_flow_run_status) into the video's Audio folder, send them to the user so they can listen in the chat, and keep each take's word timings.
   - Wait for the user to pick a take, or ask for changes (wording, pace, emphasis, a mispronounced name), before storyboarding. Every generation spends credits, so never regenerate to retry without asking. A script change after this point means a new voiceover and a new approval.
   - Hebrew: listen for names and terms (פז ספורט, רמת גן, and brand and model names in Latin or transliterated Hebrew: נייקי, אדידס, ניו באלאנס, אסיקס, סאקוני, און, פאדל). If one comes out wrong, fix it in the prompt with spelling or niqqud.
   - Before a final delivery, confirm the ElevenLabs plan in use allows commercial use.
2. Storyboard, then approval.
   - If a "Paz Sport Design System" artifact exists (list artifacts of type "Design System"), it is the source of truth for the brand. If it doesn't exist, use the Brand section below, and offer to build that artifact from it.
   - Tie each frame to its line in the approved voiceover. For a generated take, use the word timings ElevenLabs returned with it. For a recording the user or client supplied, time it with ffmpeg silencedetect plus a word map from a Hebrew transcript.
   - Build a storyboard canvas from the Design artifact type: one frame per scene at the video's size (1080x1920 by default) showing its key moment, each titled "NN · start to end · spoken line", with a sticky note under it that describes the motion and the timing of each beat.
   - Send the storyboard and wait for approval or redlines before opening After Effects. If the user supplies their own frame designs, rebuild those instead of designing new ones.
3. Animate the approved frames to the approved voiceover in After Effects (see Workflow).
4. Review the render (see Review), then deliver.

## Brand

### Colours (hex, from the site's CSS variables and banners)

- Black (the core of the brand: logo, header, product buttons, dark scenes): #000000 for type and solid shapes. For full-frame dark grounds use #0E0E0E as the base, with #1A1A1A for raised panels, so the red glows have something to sit on.
- Red-orange (the single accent, the site's --siteColor: CTA buttons, icons, highlighted words, speed streaks, glows): #D93A1E. A deeper red #B82E16 for shadows and pressed states only.
- Card grey (product card text, secondary dark panels): #3E3E3E. Mid grey #9A9A9A for inactive items and small print on dark.
- Light greys (light grounds and cards on white): #F2F2F2, #EFEFEF and #F9F9F9. White #FFFFFF is the main light ground and the type colour on black.
- Ink on light: #000000, or #1F1F1F for long text.
- Not the brand: the form-error red #C02130, the Bootstrap defaults (#FF2F2F and friends), WhatsApp green, Facebook blue, the accessibility-widget colours, and the one-off campaign colours in their banners (the lime-yellow of the padel and tennis banner, the dusk blue of the running banner). Never use them as brand colours unless the user asks for a specific campaign's look.

Lead: black and white, with red as the single hot accent. Red covers less than about 15% of a frame (a pill, a word, streaks, a glow), never a full red background except for a fast transition band. Two looks, both on-brand:
- Arena (dark): the look of their promo banners. Near-black grounds, red neon glows and diagonal red light streaks, white heavy type, an athlete or a shoe lit from the side. For deals, launches and energetic promos.
- Store (light): the look of the shop. White and light-grey grounds, black type, clean product cards with red details. For "why buy with us", service, fitting and family-store stories.

### Type (Hebrew, right to left)

- Everything: Assistant (free on Google Fonts, with Hebrew), as on the site (weights 200 to 800 loaded; 500 is the body weight). Headlines 800 (ExtraBold) or 700, short and punchy; supporting lines 500 to 600; body 400 to 500; small labels 700. Install it on the studio Mac if it is missing, and render one Hebrew test line before setting text.
- Hero headlines are heavy, tight and big: about 150 to 200 px in a 1920-wide frame, line spacing about 0.95, often ending in "!" (their banners: "המבצעים שחיכיתם להם כבר כאן!").
- Latin sport words and brand-style labels ("BLACK FRIDAY", "SALE", model names such as "Samba OG"): Assistant 800 in capitals, or for big English display words a heavy italic sans such as Barlow Condensed ExtraBold Italic (free) to echo the speed of their banners. Never set Hebrew in it, and never imitate a sportswear brand's own typeface or logo.
- Prices: Assistant 800 with the ₪ sign, black on light or white on dark; an old price in #9A9A9A with a strike-through line, a new price in red. Only prices the client supplied.

RTL in After Effects:
- Set Hebrew text layers to right-to-left paragraph direction and the Middle Eastern (Universal) text engine, through the TextDocument direction and composer settings where this AE version supports them, or through File > Project Settings > Text Engine. Check how the bridge handles this in ae_scripting_guide.
- Hebrew text layers set to right-to-left need LEFT_JUSTIFY to anchor at their right edge (RIGHT_JUSTIFY lays the line out to the right of the position). Check with sourceRectAtTime: left should be negative.
- Check every reveal in a render: the text sweep must travel right to left, from the first Hebrew letter to the last. Index-based selectors count in logical (reading) order, so offset 0 is the rightmost letter. Confirm this on the first line you build.
- Punctuation, Latin words (model and brand names), prices and percentages inside Hebrew lines: check their placement in a render, because the "!" and the full stop belong at the left end and "₪" and "%" must sit on the correct side of the number.
- Right-align multi-line Hebrew text. Centred text is fine for single hero lines, prices and big numbers.

### Logo

- The logo is a black-and-white ball (a volleyball: a white ball with black curved seam panels and a black outer edge) with a black banner across it, tilted up to the right by about 12 degrees, holding "PAZ-SPORT" in white condensed capitals. On the site it sits on white.
- The only file on the site is tiny: https://www.pazsport.co.il/Media/Uploads/ניסיון_לוגו_3_jpg.webp (106x74, a JPG-based webp on white, no transparency). VERIFY: ask the client for the logo as vector (SVG, AI or PDF), ideally with the ball and the banner as separate parts and a version for dark grounds (white ball edge, or a white banner with black type). Until then, keep the logo small (under about 200 px wide) on a white ground, animate it as one piece, and say so. Do not redraw, trace or "clean up" the logo without the user's go-ahead.
- On dark scenes, place the logo on a white rounded card or disc rather than putting the black logo straight on black.
- No glow, drop shadow or red recolouring on the logo itself. Never put a third-party brand logo (Nike, Adidas, Wilson and so on) next to the Paz Sport logo as if it were a partner.

### Signature motifs (use these, so the videos read as Paz Sport and not as generic)

1. The slanted band. The logo's tilted black banner, at about 12 degrees rising to the right, is the brand's framing device: title labels sit in a slanted black band with white condensed type (a label, not a strip behind a phrase of running text), and full-frame transitions are a slanted black or red band sweeping across. Keep the angle consistent through a video.
2. Speed streaks. The diagonal red neon light lines of their banners: long thin glowing red lines that shoot across on the diagonal behind the subject, in groups of two or three, as entrances, transitions and energy on a beat. They live behind the content, never across text.
3. The product hero. A shoe (or a racket, a ball) is the star: it flies in on a diagonal with motion blur, lands with a short settle, then floats and turns slowly on a light-grey disc or a soft red glow. Use the client's own product photos, cut out cleanly.
4. The ball. The logo's ball can bounce in (gravity drop with a firm settle), roll across as a match cut, or spin and turn into the logo in the end frame. Its curved seams can be drawn on as thick solid black strokes. Never as thin outline circles.
5. Deal badges. Rounded red pills (the site's buttons have radius 10; the banners use fully rounded pills) with white text and the ← arrow ("לכל המבצעים ←"), percent-off badges, and a "BLACK FRIDAY" style label in a slanted black band. Badges stamp in (house stamp).
6. Product cards. The shop's card: a white card, the product photo on light grey, the name in black 700, the price, and a black "הוסף לעגלה" button with radius 10. Cards drop in one after another (house drop) to build a grid of deals, then one card lifts and grows into the next scene.
7. Trust row. The site's four promises, with a small red icon each: משלוחים, שירות לקוחות, דירוג בגוגל 4.7, תשלום מאובטח. They switch on one by one on the spoken word (list progression).

### Imagery

Product photography from the client (their shop photos or the brands' official product shots supplied through them), and the store itself in Ramat Gan when the client supplies footage or photos. Athlete action images in the "arena" look are fine when the client supplied them or they are licensed. Their current banners use AI-generated athletes; don't generate photoreal people for Paz Sport unless the user asks, and never present a generated person as a real customer, athlete or staff member. Never use stock photos standing in for the owners, staff or a named customer. Third-party brand logos may appear only as they appear on the product itself.

### Voice and claims

- Hebrew, addressing the viewer in the plural ("הזמינו עכשיו", "בואו למדוד"), the store speaking as "אנחנו". Warm, friendly and direct, with a wink of humour (the coffee while you try on shoes), confident about expertise, and urgent on deals without shouting.
- Key messages: "not just another shoe store", a veteran family store in Ramat Gan, expert fitting to the structure of your foot, personal service with a smile, decades as the home of the area's athletes, shipping and pick-up, secure payment, a 4.7 Google rating.
- Lines from the site: "אנחנו לא סתם עוד חנות נעליים.", "הבית של ספורטאי האזור כבר עשרות שנים", "שירות מכל הלב", "דיוק מקצועי", "מבצעי החודש", "המבצעים שחיכיתם להם כבר כאן!", "לכל המבצעים", "מבצעים חמים, הזמינו עכשיו".
- Claims: prices, discounts, deal dates, stock and shipping terms exactly as the client supplies them for that video, never from the website at a random moment (they change). The Google rating "4.7" must be confirmed as current before each delivery (VERIFY). "Decades" stays "עשרות שנים" unless the client gives a founding year. Never invent reviews, customers, numbers or "the cheapest in Israel" style comparisons.

### Highlights

One key phrase per headline. On dark, colour the word red (#D93A1E) or set it in a slanted black band with white type over a red streak; on light, colour the word red. For a key number (a percent off, a price), use a red pill with white type or the big number style. Do not use a yellow highlight strip or any box behind a phrase of running text.

## Off-brand, never use

- Other clients' colours and assets (Freemius purple, mint and yellow; Orens navy and orange; Markus teal and pink).
- The site's non-brand colours (form-error red, Bootstrap defaults, WhatsApp green, Facebook blue) and one-off campaign colours unless asked.
- Red backgrounds held as a scene (red is an accent and a fast band only).
- Third-party sportswear logos used as decoration or as if they were partners, and imitations of those brands' typefaces, stripes or swooshes.
- Thin outline circles as decoration or to lead a reveal.
- A highlight strip behind text.
- Any pointer other than the house cursor image (see Mouse cursor).
- Left-to-right reveals on Hebrew text.

## Their current videos

Not reviewed. Their Instagram is @paz_sport_rg and their Facebook page is paz.sport.77. If the user shares links to videos they already post, look at the latest ones before storyboarding, so new work fits in but clearly raises the level, and offer to note their formats and caption style here. Otherwise skip this step.

## Two kinds of Paz Sport video

At the start of each job, decide which kind it is, and name it in the storyboard. When there is no presenter or footage, the job is a motion-graphics video, not a reason to ask for footage.

1. Motion graphics (no presenter). A fully designed piece, such as a sale promo (Black Friday, end of season, back to school), a new-arrivals drop, a category spotlight (padel, running, kids), a "why buy at Paz Sport" piece or an ad. Everything in this skill applies as written: the motifs (slanted band, speed streaks, product hero, ball, deal badges, product cards, trust row), text sweeps, stamps, transitions and drifting backgrounds. Product photos carry the visuals. A voiceover drives the timing as usual. Without one, time the beats to the music, and use the reading times for text the voice doesn't speak. Storyboard frames are designed frames.
2. Footage with graphics (the owner or staff in the store, a fitting, a customer, unboxing). Their own filmed material, with our captions, title bands, lower thirds, price badges and end card on top. Follow Working with footage below, plus the motion principles for every graphic element.

Both kinds are made vertical by default (see Comp).

## Working with footage (vertical Shorts and Reels)

This section is for footage videos. Its safe zones apply to every vertical video, motion graphics included.

- Safe zones in 1080x1920: keep text and key graphics out of the bottom 420 px (the account name, caption and buttons cover it on Reels, Shorts and TikTok), out of the right 140 px from y 900 down (the like, comment and share buttons), and out of the top 160 px. Captions sit between y 1050 and 1400, centred.
- Captions: Assistant ExtraBold (800), white, 66 to 80 px, at most two lines of about 18 characters each, with a soft dark shadow (black, 60% opacity, distance 0, softness 18). Avoid hard black strokes. Each phrase reveals with the smooth sweep (right to left) on its first spoken word. Change phrases on the voice's natural breaks, never mid-word. One stressed word per caption at most turns red.
- Title cards: a slanted black band sweeps in with a red streak behind it, carrying the title in white; an eyebrow line can sit above it.
- Lower third for a person: a white card with radius 10, the name in black 800 and the role in red ("פז ספורט, רמת גן"), entering from the right edge. Names must match what the client supplied.
- Price badges on footage: a red pill with the price in white stamps next to the product as it is shown, on the spoken word.
- Footage treatment: no heavy colour grades. Keep a slow push-in (100 to 104%) on static talking shots. Hard cuts between footage shots are fine, and quick cuts on the beat suit this brand. House transitions are for moments between graphics and footage.
- Ask for the original footage files (not downloads from social) and the transcript before storyboarding. Storyboard frames for a footage video are stills from the footage with the planned graphics drawn on top.
- Edit first: when you receive a video, before storyboarding, cut the silences and edit the video. Remove long pauses, false starts and repeated sentences, keeping the clean take, and hide jump cuts with a small punch-in. Then storyboard and time everything to that edited cut, and say in the storyboard what was cut.
- Voice quality: clean the talking audio with ElevenLabs Voice Isolator (in the ElevenLabs app, or through the connector if it offers it) before mixing, and use the isolated track as the voice. Mix the voice to about -15 to -13 LUFS with peaks under -1 dB, and the music about 15 dB under the voice, rising a few dB over the end frame. Store footage is often noisy; check the isolation does not make the voice sound underwater.
- Colour: iPhone clips are often HDR (HLG, Dolby Vision). After Effects shows them blown out and too warm, and tone-mapping makes them dark. Use the plain conversion: crop, convert the matrix to BT.709 and tag it BT.709 without tone-mapping (ffmpeg: zscale=m=bt709:min=bt2020nc, then ProRes 422). Use that copy in After Effects and leave the original untouched.
- Faces: use the owners, staff and customers only in footage the client supplied. Their consent is the client's to confirm.

## Keep every video looking new

Each new Paz Sport video must look clearly different from the previous Paz Sport videos. Before storyboarding, look at the last one or two (their storyboards or renders) and pick a different main layout idea, background treatment, look (arena vs store) and transition style, while staying inside these rules. Say in the storyboard what is new compared with the previous video.

## End frame

The default end frame is the Paz Sport logo alone, centred, on white (or on a white disc or card over a dark arena ground, with the red glows drifting behind). The ball can roll or bounce into place and the banner can sweep across it at its angle, but only with vector logo parts; with the small PNG, the logo lands as one piece on the land ease. It holds with a slow scale-up (100 to 106% over the hold). In a vertical frame, centre it slightly above the middle, clear of the bottom safe zone. Add extras (a red CTA pill such as "לכל המבצעים ←", the site pazsport.co.il, the Instagram handle, or the store's WhatsApp 054-8280005) only when the user asks for them for that video. VERIFY the phone number with the client before using it (the site's "tel:" link is a placeholder; never use 00-1234567).

## Mouse cursor

Always use the house cursor image. Never draw a vector arrow or use any other pointer. The file is `cursor.png` (191x236, a solid near-black arrow with rounded corners), kept at ~/Movies/BFCM_2026/Assets/cursor.png.
- Copy it into the new video's `Assets` subfolder and import it into an "Assets" folder in the project. Use it as a footage layer, with the anchor at the tip (about [8,8]), scale about 32%, and a soft drop shadow (black, about 30% opacity, distance 8, softness 16).
- On dark grounds, add a thin white outer stroke or a white glow of about 2 px to the cursor so it stays visible.
- A click is a short scale press (100% to about 88% and back over about 0.25 s) on the spoken word, with the clicked item changing state on the same frame (for example "הוסף לעגלה" turning red and the cart count ticking up).
- In storyboards, use the same image (uploaded as an asset).

## Comp

Vertical 1080x1920 is the default for both kinds of Paz Sport video (Reels, Shorts, TikTok). Use 1920x1080 only when the user asks for it, for example for a website banner video or YouTube. Both at 30 fps, motion blur on, shutter angle 200. In vertical frames, scale the type sizes given for 1920x1080 to the 1080-wide frame (a hero line is about 120 to 160 px), and respect the safe zones in Working with footage. In vertical motion graphics, keep the focal element in the upper middle (y 500 to 1300). Keep one project folder per video, for example ~/Movies/PazSport/<Video name>/, with an Assets subfolder.

## Motion principles (house rules, shared across clients)

1. Calm and organic, never shaky. No bounces or overshoot on text. Text and UI arrive on long soft eases (AE influence out 10, in 92, the default "land"). For Paz Sport, energy comes from speed and weight (fast entries, slams, speed streaks), never from jitter.
2. Text reveals are one smooth sweep from the first character to the last (right to left for Hebrew). They are not word by word and not letter pops. A soft edge about 3 characters wide travels across the line: letters arrive from opacity 0, blur 7, 14 px lower. The newest letters carry an accent tint (red on light and on dark) that fades once the line is done. The edge must keep its width to the very end (see Recipes), or the last letters snap on. A line with a coloured phrase is ONE text layer, with the phrase coloured by an index-range Fill Color animator.
3. Stickers, badges and stamped numbers (a percent-off badge, a "BLACK FRIDAY" label, the Google 4.7 badge) appear at full opacity at about 175% scale, tilted. They slam down to about 94% in about 0.16 s (accelerating), spring to 102%, and settle at 100% and the design angle. Add a short decaying jolt to the scene camera on impact. Never type a sticker letter by letter, and turn motion blur off on its text layer. Stamps suit this brand (deals and drops): up to two or three per video, never on every scene.
4. Time everything to the voiceover. Reveals start on the spoken word and finish by the end of the phrase. List items appear when they are spoken.
5. Nothing freezes. Keep a slow camera push (scale 100 to 103 over the scene) and drifting background glows (sine drift): on light, #F2F2F2 and #EFEFEF glows on white; on dark, a #3E3E3E glow and a red #D93A1E glow at 12 to 25%. Decor gets gentle idle motion after it lands. Never wobble content that should read as a grid.
6. Transitions: soft blur dissolves (the outgoing scene blurs up and scales to about 112%, the incoming one fades in from blur), match cuts where an element carries across (a shoe or the ball travels into the next scene, a card becomes the next background), or the slanted-band wipe (motif 1). Incoming scenes start at 100% scale or larger. Turn on Gaussian Blur "Repeat Edge Pixels" on full-frame layers that blur. A transition never starts before the outgoing text was readable.
7. Continuity across cuts: carry the same object between shots (same position, scale, rotation, blur), handing off on the exact same frame.
8. Long list scenes need progression: items wait greyed out (#9A9A9A) and switch on in turn on their spoken word (they darken to black, lift slightly, and a small red check appears). No glows around items. The "why buy at Paz Sport" points suit this well.
9. Logo intro: when a video opens on the logo, set it large in the centre, then glide it to its final place (smaller, upper area) while the scene layout sweeps in around it.
10. Frames are video, not slides: one focal element at centre stage, and elements entering over and covering each other. Opening lines start large and central, then move up and shrink when the main visual arrives. Never open on a small caption in an empty frame. For Hebrew, the mirror of the usual rule applies: no presentation layout with text on one side and a visual on the other.

## Motion types (pick per event)

- Entry: the house "land" ease.
- Exit: shorter than the entry (about 0.3 to 0.4 s) and accelerating away.
- State change (an element moving to a new place): asymmetric ease-in-out that keeps the object's identity.
- Impact (objects landing): a gravity curve and then a small settle. For objects only, never for text.
- Drop (building a structure level by level, such as a stack of shoe boxes or product cards): each piece fades in about 100 px above its rest position (opacity reaches 100% in the first quarter of the fall) and falls with gravity, slow at first and speeding up, over about 0.3 to 0.35 s (ease out 70 on the first key, in 8 on the landing key; in code, cubic-bezier(0.7, 0, 0.92, 1)). On landing it settles up 6 px and back over about 0.2 s. Vertical motion blur only while it falls, light (no more than about 5 px). Pieces drop one after another with overlapping starts (about 0.23 to 0.28 s apart), bottom level first. Any label on a level pops in (scale 30 to 100%, about 0.35 s) as that level lands. Never draw a dropping piece in from the side.
- Weight: large elements move slower and land softer than small ones.
- Stagger: vary it by meaning. Never use equal offsets on everything.
- Elements entering near a headline come in from the sides, not across the text.
- Count-up: a number (a percent off, the 4.7 rating, years of the store) counts on a land ease over 1 to 1.4 s, starting on the spoken figure; the "%" or "₪" fades in as the count lands; motion blur off on the number. Only figures the client confirmed.
- Product hero (motif 3): a shoe enters fast on a diagonal with directional motion blur, lands with a short settle and a slight rotation that eases out, then idles with a slow float (2 to 4 px).

## Reading time

Every line must be fully readable and still before anything covers or removes it. Hold for at least about 0.5 s on a short emphasised word, about 1 s on a full line, and 1.2 to 1.8 s on text the voice doesn't speak, counted from when the sweep finishes. If the window is too short, finish the sweep sooner or move the transition into the next pause. Never speed everything up to fit. Hebrew is read right to left, so allow a beat longer when a line mixes in Latin words or numbers.

## Workflow (After Effects, after the storyboard is approved)

1. Inspect: run get_project_info, and get_comp_info on any comp you will touch.
2. Use one project per video and never create a new .aep for a revision. Organise it in folders: "Main" (one full-length main comp per version), "Scenes vN", "Audio", "Assets" and "Solids". For a new round of changes, duplicate only the comps that change, suffix them with the new version, and build a new main comp in "Main". Never overwrite approved work. Disable replaced layers instead of deleting them.
3. Build the static layout first and check it against the approved storyboard frame (render a frame and compare), including the RTL direction and font. Then animate.
4. Render frames at the key moments and fix what looks off before reporting.
5. Run the Review on every full cut before delivering.
6. Save the project at the end of each change.
7. When the user reports a timecode, render the frames on both sides and compare layer values to find the jump.
8. Final renders: never call renderQueue.render() inside run_jsx. Queue the item, then use app.scheduleTask("app.project.renderQueue.render();app.project.save();",300,false).
9. When a new version shifts the edit, keep the scene comps' internal timing and offset the scene layers' startTime in the new main comp. If a scene comp is lengthened, extend its layers' outPoints too, or they stop at the old length (a glitch on the end frame).

## Review

Sample the render every 0.5 s with timestamps (ffmpeg fps=2 contact sheets) and check it against the voiceover. Do not change the project during a review.

A 0.5 s sheet only checks layout and timing. It cannot show how something moves: at that rate a falling bar, a sliding one and one drawing in look the same. Check every motion at full frame rate before calling it done: step through each animated moment frame by frame (ffmpeg at the comp's fps, cropped to the moving element) and confirm its direction, ease and settle. When rebuilding or matching an existing video (for example rebuilding an After Effects cut in another engine), first study the original's motion at full frame rate, frame by frame, and match it from that. Never infer motion from a coarse sheet, and never replace a move you have not studied with a guess. Check, in this order:
1. Reading time.
2. Hierarchy.
3. Timing.
4. Motion behaviour.
5. RTL and type: reveal direction, punctuation placement, the fallback font used by mistake.
6. Technical problems: jumps across cuts, clipping, hard glows, popping layers.
7. Claims: prices, discounts and deal dates exactly as the client supplied, no third-party brand logos used as if they were Paz Sport's, review quotes word for word with approval.

Report each issue with its timecode, why it hurts, the fix, and a priority (P0, P1 or P2).

## Recipes (ExtendScript, ES3)

Keyframes with the house ease:

```js
function dims(p){var t=p.propertyValueType;if(t==PropertyValueType.TwoD_SPATIAL||t==PropertyValueType.ThreeD_SPATIAL)return 1;if(t==PropertyValueType.TwoD)return 2;if(t==PropertyValueType.ThreeD)return 3;return 1;}
function k(p,ts,vs,ease){ // ease: undefined = land [92,10], 'lin', [in,out], or a list of per-key [in,out]
  while(p.numKeys)p.removeKey(1);p.setValuesAtTimes(ts,vs);
  for(var i=1;i<=p.numKeys;i++){
    var e=ease;if(e&&typeof e!='string'&&typeof e[0]=='object')e=e[i-1];
    if(e=='lin'){p.setInterpolationTypeAtKey(i,KeyframeInterpolationType.LINEAR,KeyframeInterpolationType.LINEAR);continue;}
    var inf=e?e[0]:92,outf=e?e[1]:10,d=dims(p),a=[],b=[];
    for(var j=0;j<d;j++){a.push(new KeyframeEase(0,inf));b.push(new KeyframeEase(0,outf));}
    p.setTemporalEaseAtKey(i,a,b);
    if(p.isSpatial)p.setSpatialTangentsAtKey(i,[0,0,0],[0,0,0]);
  }
}
// gravity drop = first key [x,70], landing key [8,x]; accelerating exit = first [x,15], last [20,x]; land = [92,10].
```

Offset-based smooth sweep:

```js
function sweep(L,t0,t1,accentRGB,w){ // w = soft edge in characters (3)
  var n=L.property("Source Text").value.text.length;w=w||3;var wp=w/n*100;
  var an=L.property("ADBE Text Properties").property("ADBE Text Animators");
  var A=an.addProperty("ADBE Text Animator");A.name="type";var pr=A.property("ADBE Text Animator Properties");
  pr.addProperty("ADBE Text Position 3D").setValue([0,14,0]);pr.addProperty("ADBE Text Opacity").setValue(0);pr.addProperty("ADBE Text Blur").setValue([7,7]);
  var S=A.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
  S.property("ADBE Text Range Advanced").property("ADBE Text Range Shape").setValue(2);
  S.property("ADBE Text Percent Start").setValue(0);S.property("ADBE Text Percent End").setValue(wp);
  k(S.property("ADBE Text Percent Offset"),[t0,t1],[-wp,100],[45,35]);
  if(accentRGB){an=L.property("ADBE Text Properties").property("ADBE Text Animators");
    var B=an.addProperty("ADBE Text Animator");B.name="glow";B.property("ADBE Text Animator Properties").addProperty("ADBE Text Fill Color").setValue(accentRGB);
    var S2=B.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
    S2.property("ADBE Text Range Advanced").property("ADBE Text Range Shape").setValue(4);
    S2.property("ADBE Text Percent Start").setValue(-wp*0.6);S2.property("ADBE Text Percent End").setValue(wp*1.4);
    S2.property("ADBE Text Percent Offset").expression='text.animator("type").selector(1).offset';
    S2.property("ADBE Text Range Advanced").property("ADBE Text Selector Max Amount").expression='o=text.animator("type").selector(1).offset; linear(o,'+(100-wp*1.6).toFixed(2)+',100,100,0)';
  }
}
// Paz Sport accent: red [0.851,0.227,0.118] on light and dark.
```

Do not animate Start toward 100 with End = start + width, because End clamps and the edge squeezes.

To colour one phrase, add a Fill Color animator with an index-unit selector (ADBE Text Range Units = 2, then ADBE Text Index Start / End) before the sweep. Line breaks are not counted in the indices.

Stamp:

```js
function E(a){return [new KeyframeEase(0,a),new KeyframeEase(0,a),new KeyframeEase(0,a)];}
var S=null.property("ADBE Transform Group").property("ADBE Scale");
S.setValuesAtTimes([t,t+0.16,t+0.24,t+0.36],[[175,175],[94,94],[102,102],[100,100]]);
S.setTemporalEaseAtKey(1,E(33),E(75));S.setInterpolationTypeAtKey(2,KeyframeInterpolationType.LINEAR,KeyframeInterpolationType.BEZIER);
// camera jolt: var h=HIT;var d=time-h;value+(d>0&&d<0.5?[0,Math.sin(d*40)*7*Math.exp(-d*12)]:[0,0])
```

Card drop with settle: keyframe position [start, rest, rest-10px, rest] at [t, t+0.42, t+0.52, t+0.62] with eases [[50,70],[8,40],[60,40],[85,15]]. Rotation overshoots by 1 to 2 degrees and settles by t+0.7.

Drifting light background: a #FFFFFF solid plus large solids (about 3600x2600) in #F2F2F2 and #EFEFEF, with a faint #D93A1E glow (6 to 10% opacity) in one corner. Give them feathered elliptical masks (feather 300 to 550 px) and position expressions like `value+[Math.sin(time*0.32)*160, Math.cos(time*0.256)*112]`. Use feathered masks, not blurred shapes. Drifting dark background ("arena"): the same with a #0E0E0E base, #3E3E3E at 30 to 40% and a #D93A1E glow at 15 to 25%, plus two or three red speed streaks (motif 2) drifting slowly on the diagonal.

Slanted-band wipe (motif 1): a solid black (or red) band, rotated to the logo's banner angle (about 12 degrees, rising to the right), wider than the frame, with square ends. It sweeps across on the land ease over about 0.45 s and becomes the next scene's background, or serves as the incoming scene's alpha track matte (layer.setTrackMatte(band, TrackMatteType.ALPHA)). Solid only, never an outline.

Speed streak (motif 2): a long thin rounded shape (8 to 14 px tall, 600 to 1400 px long) in #D93A1E, with a feathered mask on its tail end and Glow (radius 30 to 60, intensity 0.6 to 1) so it reads like the neon light lines in their banners. Animate Trim Paths or position along its own angle, fast (0.25 to 0.4 s), accelerating, usually in groups of two or three with uneven offsets.

To retime to a new voiceover, pair the pauses of the old and new audio into anchors, enable time remapping on the scene precomps, and key linear remap values at the anchors.

## Pitfalls

- Scale is ThreeD, so setTemporalEaseAtKey needs 3 eases.
- A text selector's Max Amount lives under "ADBE Text Range Advanced".
- Adding a property inside a shape group invalidates earlier references to it, so fetch them again by name.
- Parent while the parent is at identity. A parent scaled to 0 breaks parenting.
- A newly added shape group goes to the bottom of the contents. Move it to index 1 to paint it on top.
- Disable motion blur on counting numbers and stamped text.
- AE Gaussian Blur looks about 2.5 times stronger than a canvas blur of the same number.
- Right after enabling time remapping, set its values one by one with setValueAtTime.
- After AE restarts, helpers on $.global are gone, so redefine them.
- If a Hebrew font is missing, AE silently substitutes another font and the letters can come out in the wrong order. Check the first render for the right font and the right direction.
- When duplicating a main comp for a new version, re-point its layers with replaceSource.

## Replies to the user

Describe changes in viewing terms (what moves, when, on which word), not in layer or code names. Say which version comp holds the change and that the project was saved.$skill$,
'https://www.pazsport.co.il', 'demo/paz/logo.png', '{"cursor":"demo/paz/cursor.png"}'::jsonb, 'ZiofZHcEBTn5sRySe5h8', '["s0T0DT6EAPeX57MQpn3I","5ZuCTWWvxNUUVgzchR0n"]'::jsonb, 4, 2, 1);

-- ===== You, as admin =====
insert into members (email, role) values ('YOUR_EMAIL_HERE', 'admin');
