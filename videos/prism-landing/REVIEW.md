# Review: Prism landing film, 30 s

Silent 30 s landing-page film, 1920×1080 at 30 fps (900 frames), one composition (`main`).
Delivered file: `renders/prism-landing-film.mp4` (h264, yuv420p, no audio stream, 4.4 MB).
It replaces the 9 s hero from the previous turn, which stays in git history (commit 2c8a7d3).

## The story

One continuous take on one studio stage. A white beam runs across the set and dies in a smear
("White light looks like one thing"); the smear spreads and nothing changes ("Nothing
separates"); a glass prism drops into the beam and splits it ("Prism"); the fan opens
("Separate"), the rays straighten into seven stripes ("Sort"), each stripe gets a name
("Name"); the stripes grow until they are the whole frame; the colours compress into a bar and
the prism shrinks into the mark; "See the whole spectrum", the wordmark wipes in, "Get started".

Every line is a placeholder exposed as a composition variable (hook, tension, name, verb1-3,
label1-7, claim, cta, plus color-ink and font-display), because nothing in the repository
names a Prism product. The band labels default to the colour names; keep replacements under
8 characters so they clear the prism on the lowest stripes.

## Creative calls

- **Storyline A, "White light", built.** The before/after of the school experiment is the
  argument, a stranger follows it with the words covered, and it extends the hero already built.
- **Not built:** B "Seven triangles" (match cuts: one triangle holds while seven worlds change
  around it, cut on the beat, flat poster look; needs music) and C "Through the glass" (the
  result first, then an endless zoom through WebGL glass). Both are in `STORYLINES.md`.
- **Silent by design.** The film is over 15 s and tells something, so the craft check asks for
  a music bed. It plays muted on a landing page, and this session has no music source (no
  HeyGen sign-in, no local model). To add one: drop a track in `assets/`, add
  `<audio id="bed" src="assets/bed.mp3" class="clip" data-start="0" data-duration="30"
  data-volume="0.8" data-fade-in="0.4" data-fade-out="1.5">` to the root, and enter it on the
  prism landing at 6.9 s.
- One file, not sub-compositions: the film is one camera move on one set with no cut, and the
  root variables reach the root script reliably. Lint's structural warnings are the price.

## What was measured

`check --json` on the final file: ok. Lint 0 errors, 11 warnings (one `timeline_track_too_dense`,
ten `nested_structure_needs_subcomposition`). Runtime, layout (10 samples), motion (300
samples), contrast (5 samples) and craft: 0 errors. Craft: 1 warning, `film_silent`, kept on
purpose (above). `index.motion.json` asserts the hook is on by 0.6 s, hook before title before
first verb, last verb before claim, the button stays in frame, and the film keeps moving.

Render: `render --quality delivery` took 2 m 0.5 s on the software-GPU screenshot path.
ffprobe on the output: 1920×1080, 30/1, 900 frames, 30.000 s, no audio stream. Nobody heard
anything because there is nothing to hear.

## What was looked at

- The beat sheet (`snapshot --review`): 20 beat frames, 14 seam strips (−0.2 to +0.2 s around
  every cut), and the beat frames at phone width.
- QA frames at 0, 0.43, 3, 3.67, 6.9, 8, 11, 15, 18.5, 18.67, 19.8, 22, 22.9, 23.6, 24, 24.5,
  26, 27.67 and 29.97 s across three snapshot passes.
- Twelve frames decoded from the delivered MP4 (frames 0, 60, 110, 207, 240, 340, 460, 594,
  660, 720, 780, 899).

Not done: the Studio preview. Built in a cloud session where a localhost preview URL cannot be
reached; `npm run dev` in this folder opens it locally.

## Found by looking, fixed

- The prism's base showed at the top of the frame before it dropped (it parked 760 px up; the
  hook camera looks 100 px higher). Parked at 900 px.
- The hook line wrapped with a one-word widow. `text-wrap: balance`.
- The flood showed five of seven bands: the bands were sized to the whole world canvas, not the
  visible frame. Resized to 1300 px total with a 50 px overshoot so the 40 px drift never
  exposes the set.
- `motion_frozen`: the Name beat held still for 2.8 s. Labels now land 0.3 s apart.
- Stripes kept the white root of the ray gradient and read as loading bars. The gradient stop
  closes during Sort.
- Labels at 32 px rendered at 28.8 px under the 0.9 camera, on the type floor. Now 40 px, and
  the stripes sit 60 px further right.

## Weakest shot

The smear at the right edge in the hook (0–6.9 s). It says "the light runs off the set", but a
blurred white ellipse is a small thing to carry six seconds; a matte screen the beam lands on,
angled to the camera, would read as the classic experiment and make the spectrum land
somewhere. Second: the end-card claim at 72 px sits a long way above the lockup until the
wordmark and button arrive (24.6–27.2 s). Third: band labels are unreadable at phone width;
nothing under about 60 px survives a 360 px crop, and the labels are secondary.

## Warnings kept on purpose

- `film_silent`: muted autoplay, no music source here (above).
- `timeline_track_too_dense` and `nested_structure_needs_subcomposition` ×10: one continuous
  take in one file (above).

## Known limits

- Rendered on the slow screenshot path (software GPU); output is deterministic, only time
  differs.
- GSAP 3.15.0 is vendored in `lib/`; nothing is fetched at render time.
- Band positions are driven by tweening the SVG `transform` and `points` attributes as strings,
  so every state is a plain attribute Studio can read; the camera is the only CSS transform.
