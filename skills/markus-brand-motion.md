---
name: "markus-brand-motion"
description: "House style for motion videos made for Ruchami Markus CPA (רו״ח רוחמי מרקוס, markus.co.il): brand colours, Hebrew RTL type, name lockup (no logo), motifs and the shared motion rules, for After Effects work."
---

# Ruchami Markus CPA brand motion

Client skill for Ruchami Markus, CPA (רו״ח רוחמי מרקוס, רואת חשבון), who runs a boutique accounting office for self-employed people (עוסק פטור and עוסק מורשה), small and medium businesses and companies (חברות בע״מ). Services: accounting and audit (ראיית חשבון), annual reports (דו״ח שנתי), bookkeeping (הנהלת חשבונות), tax refunds for employees (החזרי מס), opening a business file with the tax authorities (פתיחת תיק), a paid guidance session for opening an עוסק פטור, and capital declarations (הצהרת הון). Tax refunds are a big part of her public-facing content (blog posts such as tax refunds after maternity leave or for reservists). The audience is Israeli business owners and salaried employees who find tax and bureaucracy stressful.

The motion rules are the studio's house rules (shared with every client skill). Only the brand layer is Markus-specific. The brand was taken from the live website (markus.co.il, December 2026) because the client has no brand-assets pack. Anything marked VERIFY should be confirmed with the client before a final delivery.

Use this skill together with the After Effects Bridge tools (run_jsx, render_frames, get_comp_info). If this is the first script in the conversation, read the bridge's ae_scripting_guide first.

## Order of work (do not skip steps 1 and 2)

Every video starts with a storyboard and is animated only after that, even when the request sounds like "just animate it". Frames are cheap to change, and animation built on a layout nobody approved has to be redone.

0. Footage videos only: when you receive a video, first cut the silences and edit it (see Working with footage). The storyboard and everything after it are timed to that edit.
1. Voiceover, then approval.
   - Skip this step when the user says they made the voiceover themselves (or Ruchami recorded it) and the audio file is in the video's Audio folder: use that file as the approved voiceover. Do not generate a new one and do not ask for approval of it. Only skip on the user's explicit word; an audio file that happens to be in the folder is not enough.
   - Otherwise, when the video has narration and no recording was supplied, generate it from the approved script with the ElevenLabs connector (creative_generate_speech) in Ruchami's own voice. The voice is an ElevenLabs clone made from her recording ~/Movies/Markus/Footage/IMG_2283.MOV (about 19 s of speech; the clean mono WAV is ~/Movies/Markus/Voice/Ruchami_voice_IMG_2283.wav). Find it with creative_list_voices (search "Ruchami") and use its voice_id; never take a voice_id from memory. If no Ruchami voice exists yet, stop and ask the user to create the clone in ElevenLabs (Voices > Add voice > Instant voice clone, uploading that WAV); the connector cannot clone, and cloning needs Ruchami's consent, which the user confirms in ElevenLabs. Never substitute a stock voice without asking. If takes sound thin or unlike her, a longer, cleaner recording (1 to 2 minutes, quiet room) makes a better clone: suggest it rather than tuning endlessly. Leave the default of two takes.
   - Download both takes from the generation's content URL (creative_get_flow_run_status) into the video's Audio folder, send them to the user so they can listen in the chat, and keep each take's word timings.
   - Wait for the user to pick a take, or ask for changes (wording, pace, emphasis, a mispronounced term), before storyboarding. Every generation spends credits, so never regenerate to retry without asking. A script change after this point means a new voiceover and a new approval.
   - Hebrew: listen for names and terms (רוחמי, מרקוס, רו״ח, מע״מ, ביטוח לאומי, עוסק פטור, בע״מ, and abbreviations with ״). If one comes out wrong, fix it in the prompt with spelling or niqqud, or spell an abbreviation out ("רואת חשבון" instead of "רו״ח").
   - Before a final delivery, confirm the ElevenLabs plan in use allows commercial use.
2. Storyboard, then approval.
   - If a "Markus Design System" artifact exists (list artifacts of type "Design System"), it is the source of truth for the brand. If it doesn't exist, use the Brand section below, and offer to build that artifact from it.
   - Tie each frame to its line in the approved voiceover. For a generated take, use the word timings ElevenLabs returned with it. For a recording the user or client supplied, time it with ffmpeg silencedetect plus a word map from a Hebrew transcript.
   - Build a storyboard canvas from the Design artifact type: one frame per scene at the video's size (1080x1920 by default) showing its key moment, each titled "NN · start to end · spoken line", with a sticky note under it that describes the motion and the timing of each beat.
   - Send the storyboard and wait for approval or redlines before opening After Effects. If the user supplies their own frame designs, rebuild those instead of designing new ones.
3. Animate the approved frames to the approved voiceover in After Effects (see Workflow).
4. Review the render (see Review), then deliver.

## Brand

### Colours (hex, from the site's Elementor global colours)

- Teal (the primary brand colour: highlighted phrases, round buttons, key shapes): #0C7595. Deep teal #09576F for pressed states, shadows of teal shapes and teal-on-teal depth.
- Pink (the accent: CTA pills, the dot, eyebrow labels on dark): #FF518B. Deeper pink #CC3366 for hover or a pressed pill only.
- Stone (warm off-white panels and cards on white): #F4F3EF.
- White #FFFFFF (main light ground) and #FEFEFE for text on dark.
- Charcoal (dark sections: about, reviews): #19191B. Cards on charcoal are #4F4C4D at about 14% opacity (a soft raised panel, about #252527).
- Ink and greys: text #000000 or #1F2124 on light; secondary grey #4F4C4D; card titles #565656; muted grey #969595 for a second headline line on dark ("נעים להכיר!").
- Pale tints (use sparingly, for background glows and light fills): ice #DFF8FF, mist #DFEBEE, periwinkle #C5D7FF.
- Not the brand: WhatsApp green #25D366, Facebook blue #3B5998, the accessibility-plugin blue, and the gold #FFD700 of the Google review stars (keep gold only inside the stars of a Google rating badge). Never use them as brand colours.

Lead: a light, airy brand. White and stone with ink type and teal, with charcoal sections as the contrast beat (Ruchami's introduction, testimonials). Pink is a small accent: under about 8% of a frame (a pill, a dot, an eyebrow), never a whole background or a large shape. Teal can carry larger shapes (a round button, a card, a full-frame transition wipe).

### Type (Hebrew, right to left)

- Headlines and body: Google Sans, as on the site. Headlines are big and light in weight, not heavy: the hero "אנחנו עוזרים לעסקים לגדול." is 64 px Regular (400) on the site, and the global headline style is 500. Use 400 to 500 for headlines, 400 for body, 700 for small labels, and 900 only for short accent words. A Google Sans with Hebrew is installed on the studio Mac (December 2026). Before setting text, render one Hebrew test line in it: an older Google Sans without Hebrew shows empty boxes or bars. If Hebrew is missing, fall back to Rubik (free on Google Fonts, Hebrew, similarly rounded and geometric) and say that you did.
- In After Effects, Hebrew text layers set to right-to-left need LEFT_JUSTIFY to anchor at their right edge (RIGHT_JUSTIFY lays the line out to the right of the position). Check with sourceRectAtTime: left should be negative.
- Big numbers (stats): Plus Jakarta Sans Thin (100), Latin digits with "+" and "%", very large and airy (the site's "240+", "15+", "100%"). Free on Google Fonts. Never set Hebrew in it.
- Eyebrow labels: 16 px bold (700) with wide letter spacing (about 4 px, roughly tracking 250 in AE), short questions such as "מה אנחנו עושים?" and "מי אני?". Pink on charcoal, black or teal on light.
- The site's theme also defines Almoni Tzar Bold styles, but they don't appear on the home page. Don't use Almoni unless the client asks for it (it is a commercial AAA font: VERIFY licensing if so).
- Hero headlines in a 1920-wide frame are about 120 to 150 px, regular weight, tight line spacing, ending in a full stop.

RTL in After Effects:
- Set Hebrew text layers to right-to-left paragraph direction and the Middle Eastern (Universal) text engine, through the TextDocument direction and composer settings where this AE version supports them, or through File > Project Settings > Text Engine. Check how the bridge handles this in ae_scripting_guide.
- Check every reveal in a render: the text sweep must travel right to left, from the first Hebrew letter to the last. Index-based selectors count in logical (reading) order, so offset 0 is the rightmost letter. Confirm this on the first line you build.
- Punctuation, Latin words and numbers inside Hebrew lines (״, %, ₪, years such as 2025): check their placement in a render, because the full stop belongs at the left end.
- Right-align multi-line Hebrew text. Centred text is fine for single hero lines and the stats.

### No logo: the name is the mark

- The client does not want a logo in her videos. Never use the RM monogram from the website (or any logo file), and never design, redraw or suggest a new logo.
- Where a video needs a sign-off or identity, set her name as type: "רו״ח רוחמי מרקוס" (or "רוחמי מרקוס" over "רואת חשבון" as two lines), in Google Sans, ink on light or white on charcoal, with the pink dot as the only ornament. "רו״ח" or "רואת חשבון" can be set in teal on light.
- The name is always רוחמי (not רוחמה), in every caption, lower third, voiceover and end frame.

### Signature motifs (use these, so the videos read as Markus and not as generic)

1. The tab notch. The site's panels have an inverted, rounded step: the hero portrait card has a stepped cut-out at one bottom corner, and the charcoal "about" section rises into the white page through a raised tab at one corner, joined with concave curves. Use this shape as the brand's own framing device: cards and full-width panels with one corner stepped or tabbed (16 px radii, concave joins), and transitions where a charcoal or teal panel slides up into frame tab first. It is solid shape, never an outline.
2. The pink dot. A small solid pink disc (#FF518B) sits on the corner of the portrait card, and every headline ends with a full stop. Use one dot per scene as punctuation: it pops in (scale 0 to 110 to 100) on the last word of a headline or lands in a tab notch. The end frame's last beat is the dot.
3. Two-tone headlines. A headline's first line is ink, and its closing phrase turns teal ("עם תוצאות אמיתיות בשטח.") on light; on charcoal the first line is white and the second line muted grey ("רו״ח רוחמי מרקוס / נעים להכיר!"). A two-tone line is one text layer coloured with a Fill Color animator.
4. Thin big numbers. Huge Plus Jakarta Sans Thin figures that count up, with "+" or "%" after, and a small Hebrew caption under each ("עסקים ולקוחות מלווים", "שנות ניסיון", "שקט נפשי בניהול העסק"). Only figures the client confirmed (see Voice and claims).
5. Eyebrow then headline. A short, widely tracked eyebrow question appears first (it can open from the tracking: letters start slightly wider and settle), then the headline sweeps in under it.
6. Pills and the round button. CTA pills are fully rounded (radius 999), pink with white text ("כל השירותים לעסק"). The secondary button is a teal circle with a white diagonal arrow ↖ next to its label ("כאן מתחילים"); the arrow can nudge on the spoken word.
7. Line icons with sparkles. Service icons are light grey line drawings (documents, chat bubbles, envelopes) with tiny "+" sparkles around them. Draw them in as strokes, then let the "+" sparkles twinkle (scale 0 to 100 with a slight rotation). These icon strokes are the one place thin lines belong.
8. Social proof. A white Google "5-Star Review" badge (G logo plus gold stars) and review cards: charcoal cards with a reviewer name, five gold stars and the text. Stars fill in one by one.

### Imagery

Ruchami's professional portraits: a studio portrait in a navy blazer on a dark backdrop, used on a rounded card with the tab-notch corner on the stone panel, and a dark portrait on the charcoal section. Cut-out and background versions are on the site (wp-content/uploads/2026/07/Ruchami-Markus-C_Blue2.png, 594x744, and 2026/08/Ruchami-Markus-BG.png, 376x514); both are small, so ask for the original photos (VERIFY). Use only photos the client supplied, and never stock photos standing in for Ruchami or a named client. For generic scenes (an invoice, a pay slip, a tax form, a laptop), prefer clean designed UI and document graphics in the brand colours over stock photography.

### Voice and claims

- Hebrew. Ruchami speaks in the first person ("אני מאמינה", "אני מזמינה אתכם") and the office as "אנחנו"; the viewer is addressed directly, in the plural or the singular ("שלך"). Warm, personal, calm and precise. The promise is peace of mind and clarity: no middlemen, no being bounced between representatives, no surprises.
- Key messages: a boutique office with a full personal service, precise numbers and smart tax planning that protects the bottom line ("שורת הרווח"), full representation before the tax authorities, and help that removes bureaucracy.
- Lines from the site: "אנחנו עוזרים לעסקים לגדול.", "פתרונות פיננסיים מדויקים מותאמים לכל עסק עם תוצאות אמיתיות בשטח.", "מעטפת שירותים עסקיים ממוקדת לשורת הרווח שלך.", "כאן מתחילים", "בלי מתווכים, בלי גלגולים בין נציגים ובלי הפתעות.". Some site copy has typos (for example "לעצאיים", "וייעןץ"); never copy them into a video.
- Claims: never promise a tax refund, a refund amount or a refund time. Write "בודקים אם מגיע לכם החזר", not "תקבלו החזר". Review quotes ("תוך 5 ימים הכסף נכנס", "עשרות אלפי שקלים") are one client's experience: quote them only word for word, with the reviewer's name as it appears on Google, and only with the client's approval. Never invent reviews, numbers or reviewers.
- Confirmed figures (December 2026): "15+ שנות ניסיון" and "240+ עסקים ולקוחות מלווים". Use 15+, not the "מעל 12 שנות ניסיון" in the site's bio. "100% שקט נפשי" is a slogan, so don't present it as a measured figure. Any other number needs the client's confirmation.
- Accountants in Israel have professional rules on advertising. Keep claims factual and not comparative ("רואת חשבון מספר 1" stays a quote, never our claim), and have the client approve the script before the voiceover.

### Highlights

One key phrase per headline, coloured teal on light (or muted grey for the second line on charcoal, with pink only for an eyebrow or the dot). For a key number, use the thin big-number style or a teal circle with white text. Do not use a yellow or pink highlight strip (a box behind a phrase of running text).

## Off-brand, never use

- Any logo, including the RM monogram on her website.
- Other clients' colours and assets (Freemius purple, mint and yellow; Orens navy and orange).
- WhatsApp green, Facebook blue, the accessibility-plugin blue, and gold outside the review stars.
- Heavy black headlines in the hero style, which on the site are light and airy.
- Large pink areas or pink backgrounds.
- Whole scenes in pure black (charcoal #19191B is the dark).
- Thin outline circles as decoration or to lead a reveal (the grey avatar outlines on the site's review cards are a plugin default, not the brand). The service line icons of motif 7 are the only thin-line exception.
- A highlight strip behind text.
- Any pointer other than the house cursor image (see Mouse cursor).
- Left-to-right reveals on Hebrew text.

## Their current videos

Not reviewed. If the user shares links to videos Ruchami already posts on social media, look at the latest ones before storyboarding, so new work fits in but clearly raises the level, and offer to note their caption style and formats here. Otherwise skip this step.

## Two kinds of Markus video

At the start of each job, decide which kind it is, and name it in the storyboard. When there is no presenter or footage, the job is a motion-graphics video, not a reason to ask for footage.

1. Motion graphics (no presenter). A fully designed piece, such as a service explainer ("מה זה הצהרת הון?"), a tax-refund check promo, a deadline reminder (annual report, capital declaration), an announcement or an ad. Everything in this skill applies as written: the motifs (tab notch, pink dot, two-tone headlines, thin numbers, line icons), text sweeps, transitions and drifting light backgrounds. Ruchami's portrait can sit on a tab-notch card, but the graphics carry the video. A voiceover drives the timing as usual. Without one, time the beats to the music, and use the reading times for text the voice doesn't speak. Storyboard frames are designed frames.
2. Footage with graphics (Ruchami talking to camera, or a client testimonial). Their own filmed material, with our captions, eyebrow-and-headline title cards, lower thirds and end card on top. Follow Working with footage below, plus the motion principles for every graphic element.

Both kinds are made vertical by default (see Comp).

## Working with footage (vertical Shorts and Reels)

This section is for footage videos. Its safe zones apply to every vertical video, motion graphics included.

- Safe zones in 1080x1920: keep text and key graphics out of the bottom 420 px (the account name, caption and buttons cover it on Reels, Shorts and TikTok), out of the right 140 px from y 900 down (the like, comment and share buttons), and out of the top 160 px. Captions sit between y 1050 and 1400, centred.
- Captions: Google Sans Medium (500), white, 64 to 76 px, at most two lines of about 18 characters each, with a soft dark shadow (charcoal, 55% opacity, distance 0, softness 18); or ink text on a stone pill (radius 999) when the footage is bright. Avoid hard black strokes. Each phrase reveals with the smooth sweep (right to left) on its first spoken word. Change phrases on the voice's natural breaks, never mid-word. One stressed word per caption at most can turn teal (on a stone pill) or pink (on footage).
- Title cards: a stone or charcoal panel that slides up tab first (motif 1), with an eyebrow and a two-tone headline, and the pink dot landing last.
- Lower third for Ruchami or a person: a white card with a tab-notch corner, the name in ink (Google Sans 500) and the role in teal ("רואת חשבון"), entering from the right edge. Names must match what the client supplied.
- Footage treatment: no heavy colour grades. Keep a slow push-in (100 to 104%) on static talking shots. Hard cuts between footage shots are fine. House transitions are for moments between graphics and footage.
- Ask for the original footage files (not downloads from social) and the transcript before storyboarding. Storyboard frames for a footage video are stills from the footage with the planned graphics drawn on top.
- Edit first: when you receive a video, before storyboarding, cut the silences and edit the video. Remove long pauses, false starts and repeated sentences, keeping the clean take, and hide jump cuts with a small punch-in. Then storyboard and time everything to that edited cut, and say in the storyboard what was cut.
- Voice quality: clean her talking-head audio with ElevenLabs Voice Isolator (in the ElevenLabs app, or through the connector if it offers it) before mixing, and use the isolated track as the voice. Mix the voice to about -15 to -13 LUFS with peaks under -1 dB, and the music about 15 dB under the voice, rising a few dB over the end frame.
- Colour: her iPhone clips are HDR (HLG, Dolby Vision). After Effects shows them blown out and too warm, and tone-mapping makes them dark. The look she approved is the plain conversion: crop, convert the matrix to BT.709 and tag it BT.709 without tone-mapping (ffmpeg: zscale=m=bt709:min=bt2020nc, then ProRes 422), the same as the storyboard stills. Use that copy in After Effects and leave the original untouched.
- Vertical crop from her 3840x2160 clips: crop 1600x2160 around her (x 650 in IMG_2283) and scale to 1920 tall.
- Faces: use Ruchami and her clients only in footage the client supplied. Their consent is the client's to confirm.

## Keep every video looking new

Each new Markus video must look clearly different from the previous Markus videos. Before storyboarding, look at the last one or two (their storyboards or renders) and pick a different main layout idea, background treatment, colour lead (light-led vs a charcoal-led video) and transition style, while staying inside these rules. Say in the storyboard what is new compared with the previous video.

## End frame

There is no logo (see No logo). The default end frame is her name lockup alone, centred: "רוחמי מרקוס" large over "רואת חשבון" smaller (or "רו״ח רוחמי מרקוס" as one line), on white or stone with ink type and the title in teal, or on charcoal with white type and the title in muted grey. It sweeps in right to left, holds with a slow scale-up (100 to 106% over the hold), and the pink dot pops in as the last beat. In a vertical frame, centre it slightly above the middle, clear of the bottom safe zone. Add extras (a pink CTA pill such as "כאן מתחילים", the site markus.co.il, or the phone number) only when the user asks for them for that video. The phone number is 054-2563021 (her calls line); never use the other WhatsApp number on the site.

## Mouse cursor

Always use the house cursor image. Never draw a vector arrow or use any other pointer. The file is `cursor.png` (191x236, a solid near-black arrow with rounded corners), kept at ~/Movies/BFCM_2026/Assets/cursor.png.
- Copy it into the new video's `Assets` subfolder and import it into an "Assets" folder in the project. Use it as a footage layer, with the anchor at the tip (about [8,8]), scale about 32%, and a soft drop shadow (charcoal, about 30% opacity, distance 8, softness 16).
- On charcoal, add a thin white outer stroke or a white glow of about 2 px to the cursor so it stays visible.
- A click is a short scale press (100% to about 88% and back over about 0.25 s) on the spoken word, with the clicked item changing state on the same frame.
- In storyboards, use the same image (uploaded as an asset).

## Comp

Vertical 1080x1920 is the default for both kinds of Markus video (Reels, Shorts, TikTok). Use 1920x1080 only when the user asks for it, for example for the website or YouTube long-form. Both at 30 fps, motion blur on, shutter angle 200. In vertical frames, scale the type sizes given for 1920x1080 to the 1080-wide frame (a hero line is about 110 to 140 px), and respect the safe zones in Working with footage. In vertical motion graphics, keep the focal element in the upper middle (y 500 to 1300). Keep one project folder per video, for example ~/Movies/Markus/<Video name>/, with an Assets subfolder.

## Motion principles (house rules, shared across clients)

1. Calm and organic, never shaky. No bounces or overshoot on text. Text and UI arrive on long soft eases (AE influence out 10, in 92, the default "land"). This suits Markus especially: the brand promise is calm.
2. Text reveals are one smooth sweep from the first character to the last (right to left for Hebrew). They are not word by word and not letter pops. A soft edge about 3 characters wide travels across the line: letters arrive from opacity 0, blur 7, 14 px lower. The newest letters carry an accent tint (teal on light, pink on charcoal) that fades once the line is done. The edge must keep its width to the very end (see Recipes), or the last letters snap on. A line with a coloured phrase is ONE text layer, with the phrase coloured by an index-range Fill Color animator.
3. Stickers, badges and stamped numbers (the Google review badge, a pill) appear at full opacity at about 175% scale, tilted. They slam down to about 94% in about 0.16 s (accelerating), spring to 102%, and settle at 100% and the design angle. Add a short decaying jolt to the scene camera on impact. Never type a sticker letter by letter, and turn motion blur off on its text layer. Use stamps sparingly for this client: one per video at most.
4. Time everything to the voiceover. Reveals start on the spoken word and finish by the end of the phrase. List items appear when they are spoken.
5. Nothing freezes. Keep a slow camera push (scale 100 to 103 over the scene) and drifting background glows (sine drift): on light, stone and faint ice or mist glows on white; on charcoal, a #4F4C4D glow and a faint teal glow at 10 to 20%. Decor gets gentle idle motion after it lands. Never wobble content that should read as a grid.
6. Transitions: soft blur dissolves (the outgoing scene blurs up and scales to about 112%, the incoming one fades in from blur), match cuts where an element carries across (the pink dot travels into the next scene, a card becomes the next background), or the tab-panel wipe (motif 1). Incoming scenes start at 100% scale or larger. Turn on Gaussian Blur "Repeat Edge Pixels" on full-frame layers that blur. A transition never starts before the outgoing text was readable.
7. Continuity across cuts: carry the same object between shots (same position, scale, rotation, blur), handing off on the exact same frame.
8. Long list scenes need progression: items wait greyed out (#969595) and switch on in turn on their spoken word (they darken to ink, lift slightly, and a teal check or the pink dot appears). No glows around items. Service lists suit this well.
9. Name intro: when a video opens on her name, set the name lockup large in the centre, then glide it to its final place (smaller, upper area) while the scene layout sweeps in around it. Never use a logo.
10. Frames are video, not slides: one focal element at centre stage, and elements entering over and covering each other. Opening lines start large and central, then move up and shrink when the main visual arrives. Never open on a small caption in an empty frame. For Hebrew, the mirror of the usual rule applies: no presentation layout with text on one side and a visual on the other.

## Motion types (pick per event)

- Entry: the house "land" ease.
- Exit: shorter than the entry (about 0.3 to 0.4 s) and accelerating away.
- State change (an element moving to a new place): asymmetric ease-in-out that keeps the object's identity.
- Impact (objects landing): a gravity curve and then a small settle. For objects only, never for text.
- Drop (building a structure level by level, such as a stack of documents or cards): each piece fades in about 100 px above its rest position (opacity reaches 100% in the first quarter of the fall) and falls with gravity, slow at first and speeding up, over about 0.3 to 0.35 s (ease out 70 on the first key, in 8 on the landing key; in code, cubic-bezier(0.7, 0, 0.92, 1)). On landing it settles up 6 px and back over about 0.2 s. Vertical motion blur only while it falls, light (no more than about 5 px). Pieces drop one after another with overlapping starts (about 0.23 to 0.28 s apart), bottom level first. Any label on a level pops in (scale 30 to 100%, about 0.35 s) as that level lands. Never draw a dropping piece in from the side.
- Weight: large elements move slower and land softer than small ones.
- Stagger: vary it by meaning. Never use equal offsets on everything.
- Elements entering near a headline come in from the sides, not across the text.
- Count-up (motif 4): the number counts on a land ease over 1 to 1.4 s, starting on the spoken figure; the "+" or "%" fades in as the count lands; motion blur off on the number.
- Icon draw (motif 7): Trim Paths End on the land ease over about 0.6 s, then the sparkles twinkle in with small, varied offsets.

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
7. Claims: no unapproved numbers, no promised refunds, amounts or timelines, and review quotes word for word with approval.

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
// Markus accent: teal [0.047,0.459,0.584] on light; pink [1,0.318,0.545] on charcoal.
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

Drifting light background: a #FFFFFF solid plus large solids (about 3600x2600) in #F4F3EF, #DFEBEE and a faint #DFF8FF or #0C7595 (8 to 15% opacity). Give them feathered elliptical masks (feather 300 to 550 px) and position expressions like `value+[Math.sin(time*0.32)*160, Math.cos(time*0.256)*112]`. Use feathered masks, not blurred shapes. Drifting charcoal background: the same with a #19191B base, #4F4C4D at 30 to 40% and a faint #0C7595 glow at 10 to 20%.

Tab-panel wipe (motif 1): a solid panel (charcoal, teal or stone) built as one shape: a rounded rectangle plus a raised tab at one top corner, joined with concave quarter-circles of 16 px (in a 1080-wide frame, scale the radii to about 24 to 32 px). It rises from below the frame on the land ease over about 0.6 s, tab first, and becomes the next scene's background, or serves as the incoming scene's alpha track matte (layer.setTrackMatte(panel, TrackMatteType.ALPHA)). The pink dot can ride in on the tab. Solid only, never an outline.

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

Describe changes in viewing terms (what moves, when, on which word), not in layer or code names. Say which version comp holds the change and that the project was saved.