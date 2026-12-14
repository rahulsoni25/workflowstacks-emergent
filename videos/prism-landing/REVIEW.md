# Review: PRISM landing film, 30 s (product-detailed cut)

Silent 30 s landing-page film, 1920×1080 at 30 fps (900 frames), one composition (`main`).
Delivered file: `renders/prism-landing-film.mp4` (h264, yuv420p, no audio stream, 4.18 MB,
rendered in 1 m 20 s on the software-GPU screenshot path). It replaces the first grounded cut
(git 4fccc7a), which told the prism story with the product's lines but showed nothing of the
brief, the data or the pipeline. The 9 s hero is at 2c8a7d3, the placeholder 30 s cut at
a9fb1b7.

## The story

One continuous take, still on one night studio, now with the product's own screens in front
of it. "Thursday, 11:47 pm": a PRISM brief window opens with the brand, the audience and the
three questions the pitch has to answer. "Four files, thousands of rows.": the four research
files with their sizes. "She has ten hours to find it.": a white beam sweeps across the set
and the four files fall into it, one by one. A glass prism drops into the beam and splits it
into four colours: "PRISM". "Friday, 12:05 am. Twenty minutes.": the rays straighten into
four named stripes while four steps appear along the bottom, Min 3 to Min 20, and the seven
checkers of the Council. Three stripes leave; the Culture stripe becomes the top edge of a
card that unrolls beneath it: the insight, the 1.4× figure, the sheet and row it came from,
the so-what, seven checks passed. "Every number traced to its source." as the source line
lights up. The card rolls up, the colours drop into a bar under the mark: "Every market
signal. One stronger pitch.", the wordmark, "Start a brief", the URL line.

Every word and every screen is the product's own; `SCRIPT.md` names the file and the place
for each line. All copy stays exposed as composition variables (38 of them: the five stamps,
the window's title, brand, audience and questions, the four files, the product name, the four steps,
the seven checkers, the four lenses, the card's eight fields, the claim, button and URL, plus
color-ink and font-display). A file or step variable is "name · meta"; the first "·" splits.

## Creative calls

- **The product's screens, not a dashboard.** The brief window is ProductTour's BriefScreen
  (its Brief column only: the product's Data column names five sample files that are not
  the story's four) and the card is the story page's chapter 5 card, both redrawn at film
  scale so the smallest type is 28 px on the frame. Nothing else is drawn as a screen.
- **The files become the beam.** Instead of a label riding a beam that was already there,
  the beam now enters when the files drop into it, so "raw exports go in" is shown, not
  captioned. The feed line "GWI · keywords · social · decks" from the earlier cut is gone.
- **One slot for the words.** Every stamp sits at left 200, top 120, in the brand's
  Calistoga, so the viewer never hunts for the line while the screens change beneath it.
- **The Culture stripe becomes the card's edge.** The card is tagged Culture on the story
  page, so that lens hands over to it physically; the camera holds still while the card is
  up because the band is pinned in world space.
- **What was cut for time.** Chapter 2 (the chatbot's "68%" that is in no sheet) needs its
  own beat to read as the wrong answer; Min 0 and Min 2 are shown as the window and the
  files themselves; the card's observation paragraph and its seven check chips are replaced
  by the landing page's "7 of 7 checks · Strategist signed off" line, since the seven names
  already appear in the steps beat. `SCRIPT.md` has the 45-60 s version that gives them back.
- **The figure's colour.** The story page sets "1.4×" in the Culture pink (#EC4899) on a
  pink tint, which is 3.2:1; the film uses the landing page's ink variant of the same lens
  colour (#BE185D, 5.5:1) for the figure and the tag.
- **The checks line is neutral.** The first draft carried the landing page's "Strategist signed off"
  under the card. That phrase is the landing page's human-led framing; the story page, whose
  pipeline this film shows, does not say a strategist signs off. The film keeps "7 of 7 checks",
  which both pages support. `card-checks` is a variable if the owner wants the landing wording.
- **Silent by design.** The film is over 15 s and tells something, so the craft check asks
  for a music bed. It plays muted on a landing page, and this session has no music source.
  To add one: drop a track in `assets/`, add
  `<audio class="clip" data-start="9.2" data-duration="20.8" src="assets/music.mp3"></audio>`
  inside `#root`, and let it enter on the prism landing and sit under the card.

## What was measured

- `check --json`: ok, zero errors. Lint 0 errors (17 warnings, all structural: one file,
  15 timed elements, every clip nested; kept on purpose, the film is one scene in one root
  file). Runtime 0. Layout 0. Motion 0 (keepsMoving, the five ordering assertions and the
  button's staysInFrame all pass). Contrast 0. Craft 1 warning (`film_silent`, above).
- Two check findings were fixed on the way: the layout audit's four `content_overlap`
  infos at 9.2-9.4 s (file rows falling through each other) by sending the lowest row
  first; the craft audit's `line_unread` on the so-what line (17 words on screen 3.67 s,
  floor 4.20 s) by revealing the card's lines 0.15 s apart and rolling the card up later.
  It now clears the 4.20 s floor, so the audit no longer flags it, but it is under the 5.6 s the rule recommends.
- Type floor: the smallest text on the frame is 28 px (window labels, minute stamps, the
  seven checkers, the card's small lines, the URL line); the floor is 28.
- Render: `ffprobe` reports 1920×1080, 30/1, 900 frames, 30.000 s, no audio stream.

## What was looked at

Three contact sheets of 27 frames across every beat, two further sheets on the band-to-card
handoff and the end-card seam, 12 frames decoded from the MP4 every 2.5 s, and four seam frames
decoded from the MP4 at 12.9, 20.4, 24.6 and 25.1 s.

Found by looking, not by the checks, and fixed before the render:

1. The Culture stripe cut across the other three stripes on its way to the card's edge,
   because all four moved at once; now the three leave first, the fourth thins in place and
   travels once they are gone.
2. The shrinking prism slid across the left edge of the frame while the camera panned away
   from it; it now fades out during the shrink. Its first fade-back for the end card, at
   24.4 s, slid in from the left edge as a sliver while the camera was still returning; it
   now fades in at 25.0 s, once the camera has nearly settled. Checked on frames decoded
   from the MP4 at 12.9 s and 24.6 s.

Weakest shot: 12.3-13.3 s, the hinge between the prism and the stripes. The camera moves,
the rays swing, the prism fades and the stamp wipes in at once; it is busy for one second.
It holds, but a slower hand-off would read better in a longer cut.

The quietest moment is 24.4-24.9 s, between the card and the claim: for about half a second
the frame holds a pink hairline and bars falling in. It is deliberate breath before the claim,
and the audits pass it.

## Known limits

- Thirty seconds is dense for this much product: about 180 words are on screen
  (counted from the default copy), most of them in the window, the steps and the card. The viewer takes the shapes of those screens;
  the stamps carry the story. A 45-60 s cut would let each screen be read.
- The card is the story page's illustrative example, not a client file, and the frame says
  so. Keep the label if the example ever changes.
- Calistoga ships as the Latin subset only; a non-Latin product name would fall back to
  EB Garamond.
- The render used the software-GPU screenshot path; output is deterministic, a local GPU
  render only finishes faster.
- The pages this was built from can change; read every line against the live site once
  before it goes on the page.
- The brief window sits under the story's "Thursday, 11:47 pm", but in the story she frames the brief at Min 0, 12:05 am. It shows what the pitch asks, not when it was typed.
- The story page's Min 0 says "the two questions the pitch has to answer"; the product tour's window, which the film copies, lists three. The voice does not count them.
- The end card's button is the story page's "Start a brief". The landing page's primary button is "Book a pilot"; change the `cta` variable if the film lives there.

## Using it on the landing page

The question was whether this film belongs in the header of the PRISM landing page. The page was read at main 9ae6d50 in the prism-fluo repository. Nothing there was changed; this session has that repository read-only.

Verdict: not in the header. The header already tells this story, live, and the film would be a smaller, softer copy that disagrees with it.

- **The hero already has this story.** `HeroProduct` (`app/page.js`), in the hero's right column, is a live window: a "Brief · Snack brand · 18–24" bar, four uploaded files, a pipeline of "Brief, Strategist, Compile, AI polish, Brief check", and the Culture card with 1.4× and "7 of 7 checks · Strategist signed off". It is HTML, so it stays sharp at every size.
- **It would disagree with the film.** The hero's file names are consumer_survey.xlsx, search_demand.csv, social_listening.xlsx and client_review.pptx, not the story's four. Its pipeline starts with a Strategist. The page's facts list says "Human: strategists find every insight", and its three steps are "Share the brief", "Strategists find the insights" and "AI polishes, a strategist signs off". The film's middle is the story page's flow (the Mapper, a strategy method, the Council of 7) with no strategist in it.
- **Text size.** The hero grid (`.hero` in `app/home.module.css`: 1240 px maximum, 48 px side padding, 64 px gap, columns 1fr and 1.05fr) makes the right column about 553 px wide at most. A 1920 px frame scaled to that width shows the film's 28 px text at about 8 px. On a 390 px phone, an assumed typical width that leaves 358 px after 16 px side padding, it is about 5 px. At full block width under the hero, about 1144 px if it follows the hero's maximum and padding, it is about 17 px, which reads.
- **Density.** About 180 words are on screen in 30 seconds.
- **Button.** The landing page's primary button is "Book a pilot". The film's end card says "Start a brief", the landing page's secondary route.
- **Weight.** The file is 4.18 MB and the repo has no video today, so there is no poster or lazy-load pattern to follow. Whether the weight matters depends on the hosting plan, which is not in the repo.

Options, best first:

1. Leave the header as it is. Add the film as its own full-width block under the hero or the product tour, with a poster and a play button instead of autoplay. Set `cta` to "Book a pilot". Before that, settle the positioning: either re-cut the film's middle to the landing page's own three steps, or change the landing copy.
2. Put this cut on the `/story` page only, where it matches the page's positioning, and leave the landing page alone.
3. Replace the hero window with a 10 to 12 second silent loop (the prism split, the four lenses, the example card with its source line) in larger type. It can be cut from this film and makes no claim about who finds the insight. It swaps a sharp live element for a video, so it is the weakest of the three.
