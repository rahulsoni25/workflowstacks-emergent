# Review: PRISM landing film, 30 s

Silent 30 s landing-page film, 1920×1080 at 30 fps (900 frames), one composition (`main`).
Delivered file: `renders/prism-landing-film.mp4` (h264, yuv420p, no audio stream, 5.5 MB,
rendered in 1 m 59 s on the software-GPU screenshot path). It replaces the placeholder cut of
the same film (git a9fb1b7), which carried invented copy because the product had not been
identified. The 9 s hero is still in git history at 2c8a7d3.

## The story

One continuous take on one night studio. A white beam of raw research crosses the set with
"GWI · keywords · social · decks" riding along it and dies in a smear ("The insight that wins
the pitch / is already in your data."); the smear spreads and nothing changes ("Nobody has
time to find it."); a glass prism drops into the beam and splits it into four colours
("PRISM"); the fan opens ("It doesn't invent anything."); the rays straighten into four
stripes that get their names, Content, Commerce, Communication, Culture ("Sorted into four
lenses."); a citation wipes in under the Culture stripe ("Every number traced to its
source."); the stripes grow until they are the whole frame; the colours compress into a bar
and the prism shrinks into the mark; "Every market signal. One stronger pitch."; the PRISM
wordmark wipes in; "Start a brief"; the URL line.

Every word is the product's own. The source of each line is in `SCRIPT.md`; the short
version: the hook, tension, lens and source lines come from the story page's hero
(`app/story/page.js` in the prism-fluo repository), "It doesn't invent anything." from its
Chapter 3, the citation from its Chapter 5 example card (with the page's own "Illustrative
example" label kept on screen), the claim from the site title (`app/layout.js`), the button
and sign-off from the story page's CTA and footer. All copy stays exposed as composition
variables (hook, tension, name, feed, line1-3, lens1-4, source, claim, cta, url, plus
color-ink and font-display); a `/` in `hook` or `source` forces the line break.

## Creative calls

- **Storyline A, "White light", kept and re-grounded.** The product's own story page makes
  the prism the explanation ("A prism takes plain white light and splits it into the colours
  that were inside it all along. It doesn't invent anything. PRISM does the same with
  research."), so the take built for the placeholder cut was the right take; only the copy,
  the band count (four lenses, not seven colours) and the brand moved.
- **The brand's type and colour, not the generic set.** Calistoga for every display line
  (the landing page's "editorial display serif for headlines"), Inter for the lens labels and
  the button, JetBrains Mono for the feed, the citation and the URL ("JetBrains Mono for
  sources"). Lens colours are the story page's values for dark backgrounds. The earlier
  spec's ban on "cream paper and serif" was a brand-less default and is gone: the serif is
  the brand's own. The night backdrop is the page's own night, not a decorative gradient.
- **Nothing about who finds the insight.** The story page says "AI strategy analyst"; the
  landing page says "People find the insight. AI makes it shine." The film uses only lines
  true under both. That is a positioning call for the owner, flagged in `SCRIPT.md`.
- **Not built:** B "Seven triangles" and C "Through the glass" (both in `STORYLINES.md`),
  and the 60-90 s six-chapter version of the story page, outlined in `SCRIPT.md`.
- **Silent by design.** The film is over 15 s and tells something, so the craft check asks
  for a music bed. It plays muted on a landing page, and this session has no music source.
  To add one: drop a track in `assets/`, add
  `<audio class="clip" data-start="6.9" data-duration="23.1" src="assets/music.mp3"></audio>`
  inside `#root`, and let it enter on the prism landing and peak under the flood (21.3-24.6).

## What was measured

- `check --json`: ok. Lint 0 errors (13 warnings, all structural: one file, 11 timed
  elements, every text clip nested; kept on purpose, the film is one scene in one root
  file). Runtime 0. Layout 0. Motion 0 (keepsMoving, the five ordering assertions and the
  button's staysInFrame all pass). Contrast 0. Craft 1 warning (`film_silent`, above).
- Type floor: the smallest text on the frame is the citation at 29.8 px (32 px under the
  0.93 lean) and the URL line at 28 px; the floor is 28.
- Render: `ffprobe` reports 1920×1080, 30/1, 900 frames, 30.000 s, no audio stream.

## What was looked at

Two contact sheets of 15 QA frames, the 22-beat review sheet, 15 seam strips, the phone
sheet, two further sheets after fixes, and 12 frames decoded from the MP4 itself.

Found by looking, not by the checks, and fixed before the render:

1. The three mid-film lines sat at the bottom left and crossed the glass (the layout audit
   caught one of the three as `text_over_line`); all three now sit top left, above the
   stripes and clear of the apex.
2. The closing URL line was on screen 2.04 s, under the 2.17 s a closing line needs
   (`line_unread`); it now enters at 27.45 s.
3. The citation's first words ran across the prism's right slope at 20.5 s; it is now two
   right-aligned mono lines that clear the glass.
4. The first font download was the Vietnamese subset of Calistoga (10 KB, no Latin
   glyphs); replaced with the Latin subset (41 KB) before any frame was made.

Weakest shot: the feed on the beam in the first four seconds. It is readable but small, and
on a phone it is texture rather than words; the hook line carries that beat on its own.

## Known limits

- The citation is the story page's illustrative example, not a client file, and the frame
  says so. Keep the label if the example ever changes.
- Calistoga ships as the Latin subset only; a non-Latin product name would fall back to
  EB Garamond.
- The render used the software-GPU screenshot path; output is deterministic, a local GPU
  render only finishes faster.
- The pages this was built from can change; read every line against the live site once
  before it goes on the page.
