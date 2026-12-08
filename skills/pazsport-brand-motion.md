---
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

Describe changes in viewing terms (what moves, when, on which word), not in layer or code names. Say which version comp holds the change and that the project was saved.