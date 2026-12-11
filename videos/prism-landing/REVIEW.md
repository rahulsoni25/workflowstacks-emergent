# Review: Prism landing hero

Silent 9 s hero for a landing page, 1920×1080 at 30 fps (270 frames), one composition (`main`).
Delivered file: `renders/prism-landing-hero.mp4` (h264, yuv420p, no audio stream, 3.0 MB).

## What it is

A white beam enters from the left, hits a glass prism and splits into seven bands. The camera
pulls back and the hero copy lands on the left: headline, tagline, button. One continuous take,
no cuts. The last 3.5 s are a hold in which the spectrum drifts ±2.5° so the loop point is quiet
but never frozen.

Copy is placeholder. Nothing in this repository names a product called Prism, so the composition
exposes three variables (`headline` "Prism", `tagline` "See the whole spectrum", `cta` "Get started")
and the real copy is swapped in without touching the animation. Max lengths are 12 / 40 / 20
characters; the headline is fitted down from 160 px if a longer name is used.

## Creative calls

- **Storyline A, "Studio prism", built.** Picked because the subject's own name supplies the whole
  visual and a landing-page hero autoplays muted, so the film has to read with no sound and no cuts.
- **Not built:** B "Paper spectrum" (flat white poster; cut-paper colour strips that become page
  sections) and C "Through the glass" (one endless zoom into the prism, WebGL). Both are in
  `STORYLINES.md` with enough detail to build next.
- Graphite seamless sweep with a key light, not a black void. Spectrum colours are the only
  saturated colour in the frame. Type is Inter 900 / 400 / 700 from the bundled set.

## v1 → v2

Looking at frames (not the checks) found the v1 defect: the opening camera framing (scale 1.45)
kept the beam outside the frame until about three frames before impact, so it popped in, and the
quartic ease back-loaded the travel. v2 reframes the opening (scale 1.25, offset −240 / −90), runs
the beam linearly over 0.6 s from t = 0.05 s so it is visibly travelling from about 0.28 s, and
cuts the film from 10 s to 9 s because the hold was dead air. Headline up to 160 px, type block
re-spaced, fan drift widened, tagline and button timings tightened.

## What was measured

`check --json --snapshots` on v2 (run id `prism-v2`): ok. Lint 0 errors, 5 warnings (below).
Runtime, layout, motion (181 samples), contrast (29 of 29 samples pass) and craft: 0 errors,
0 warnings. Audio: 1 info (`audio_none`, intended). `index.motion.json` asserts the headline is
on by 3.7 s, headline before tagline before button, the button stays in frame, and the film keeps
moving; all pass.

Render: `render --quality delivery` took 55.7 s on the software-GPU screenshot path (35.8 s of it
setup). ffprobe on the output: 1920×1080, 30/1, 270 frames, 9.000 s, no audio stream.

## What was looked at

- v2 snapshots at 0, 0.3, 0.45, 0.6, 1.2, 3.3, 5.3 and 8.9 s.
- v1 `snapshot --review` beats, seams and phone sheets (framing of the type block on a phone crop).
- Nine frames decoded from the delivered MP4 (frames 0, 12, 19, 40, 84, 110, 137, 162, 269).

Not done: the Studio preview. This was built in a cloud session where a localhost preview URL
cannot be reached; `npm run dev` in this folder opens it locally.

## Weakest shot

The beam travel, 0.05–0.65 s. It is a 4 px line crossing a dark set; on a phone crop it reads as
a flicker at the left edge before the impact sells it. A thicker beam or a softer glow halo would
fix it at the cost of the clean studio look. Second: the button is a flat white rectangle that
wipes on; functional, not memorable.

## Warnings kept on purpose

- `timeline_track_too_dense` (4 timed elements in one file) and 4 × `nested_structure_needs_subcomposition`:
  the film is one scene with one camera move, so it is a single root composition, the same
  structure `hyperframes init` scaffolds. Root-level variables reliably reach the root script;
  splitting into sub-compositions would add files without adding an edit point.

## Known limits

- Silent by design (hero autoplays muted). Add a separate `<audio>` if a sound bed is wanted.
- GSAP 3.15.0 is vendored in `lib/` so renders never fetch from a CDN.
- Rendered on the slow screenshot path (software GPU). Output is deterministic; only time differs.
