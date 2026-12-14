# PRISM by Fluo Digital: story and script

Thirty seconds, one take, no cuts. Built for a landing page that autoplays muted, so the
pictures and the on-screen lines carry the story alone; the voice is for the version with
sound.

## Where every word comes from

Everything in this document comes from one place: the PRISM repository,
`github.com/rahulsoni25/prism-fluo`, branch `main` at commit `9ae6d50` (13 Dec 2026, the
merge of PR #13 "Public PRISM landing page and brand restyle"). The files read:

| Source | What it is |
| --- | --- |
| `app/story/page.js` | The public story page (`/story`): "The story of one brief" |
| `app/page.js` | The public landing page (`/`) |
| `app/layout.js` | Site title, description and the production URL |
| `components/PrismMark.jsx`, `app/story.module.css` | The mark and the lens colours |
| `README.md`, `PRISM_SYSTEM_SUMMARY.md` | What the app does, the production URL |

Nothing comes from anywhere else. Every on-screen line and every voice line below is quoted
from these files, and the table at the end names the file for each one. Where a sentence is
shortened, the full sentence is given beside it. Everything the pages say about PRISM is the
product's own description of itself, not independently verified.

## What PRISM is, in the product's own words

- Site title: "PRISM — Every market signal. One stronger pitch." (`app/layout.js`,
  `app/page.js`)
- "PRISM is an AI strategy analyst for agencies. You give it the research files you already
  pay for. It gives you back a verified brief and a presentation, sorted into four lenses.
  Every number traced to its source." (`app/story/page.js`, hero)
- The four lenses: Content ("What story should the brand tell, and in what format?"),
  Commerce ("Where and why do people actually buy?"), Communication ("Which channels, which
  voice, which moment?"), Culture ("What is the audience living through right now?")
  (`app/story/page.js`, PILLARS)
- "7 checking agents on every analysis": ProofReader, StatChecker, FactAnalyzer,
  MathIntegrity, Coverage, BrandIsolation, InsightQuality (`app/page.js`, FACTS and COUNCIL;
  `app/story/page.js`, COUNCIL)
- What goes in: "GWI, keyword plans, social listening, Helium10, PDFs, decks, spreadsheets"
  (`app/story/page.js`, "It is"); on the landing page: Search demand, Social conversation,
  Marketplace sales, Trend signals, Consumer surveys, Category data, Decks & PDFs
  (`app/page.js`, SOURCES)
- What comes out: "insight cards and a PowerPoint deck" (`app/story/page.js`, "It is")
- What it is not: "A chatbot that fills gaps with plausible guesses", "A data provider. You
  bring the data, PRISM makes sense of it", "A replacement for the strategist. It's the
  analyst behind them" (`app/story/page.js`, "It isn't")
- Who it is for: "agency strategy teams, independent agencies, and in-house brand teams"
  (`app/story/page.js`); "For agencies, brands and media owners" (`app/page.js`, hero eyebrow)
- Where it lives: https://prism-fluo.vercel.app (`app/layout.js` metadataBase;
  `PRISM_SYSTEM_SUMMARY.md`)
- Sign-off: "PRISM by Fluo Digital" (`app/story/page.js`, footer)

**One thing to settle before this goes public.** The two pages describe who finds the insight
differently. The story page calls PRISM "an AI strategy analyst" that reads the files and
applies strategy methods itself. The landing page says "People find the insight. AI makes it
shine" and, in its FAQ, "The insights come from people, not from a model. AI only presents
what our strategists found." The film and script below only use lines that are true under
both readings, and never say who does the finding. Pick one positioning and the voice-over
can lean into it.

## The story the product tells

The `/story` page follows one strategist through one brief. The pictures below are the
page's own, chapter by chapter, with the page's words.

**Chapter 1. Thursday, 11:47 pm.** "Meet Ananya. She's a strategist at a mid-sized agency in
Mumbai. Tomorrow at 10 am, her team pitches a snack brand that wants to win over 18–24 year
olds." On her desktop: `GWI_snacking_India.xlsx` (12 tabs), `keyword_planner_export.csv`
(4,112 rows), `konnect_social_listening.xlsx` (3 months), `client_brand_review.pptx`
(33 slides). "She has everything she needs. That's the problem. Four files, thousands of
rows, and somewhere inside them is the one observation that makes a client lean forward."
"She has ten hours to find it. She also needs to sleep."

**Chapter 2. The shortcut that isn't one.** "She pastes a chunk of the data into a chatbot and
asks for insights. It answers in seconds, fluently and confidently. Then she spots a
statistic she can't find in any of her files." The chatbot's "68% of Gen Z" is "Not in any
sheet. Not in any row." "Now every other line is suspect. The fast answer can't be trusted,
and checking it by hand takes as long as doing the work."

**Chapter 3. Why it's called PRISM.** "A prism takes plain white light and splits it into the
colours that were inside it all along. It doesn't invent anything. PRISM does the same with
research. Raw exports go in. They come out separated into the four lenses every brand
strategy is built on": Content, Commerce, Communication, Culture.

**Chapter 4. Friday, 12:05 am. Twenty minutes.** Min 0 "She frames the brief". Min 2 "She
drops the files". Min 3 "The Mapper checks the data". Min 5 "A strategy method is applied".
Min 12 "The Council of 7 reviews every card". Min 20 "Cards and a deck come out".

**Chapter 5. What lands on her screen.** One card, labelled "Illustrative example": Culture,
"Late-night snacking is a social ritual, not a hunger fix", "1.4× index vs. all adults for
'snack while gaming with friends'", "Source: GWI_snacking_India.xlsx · sheet 'Occasions' ·
row 42". "Before she saw it, seven separate checkers went over this card." "On another card,
they caught a set of percentages that added up to 104 and sent it back."

**Chapter 6. Friday, 10:00 am.** "When the client's head of insights asks 'where's that
number from?', she names the sheet and the row." "Her thinking is still the part that wins.
PRISM did the digging, sorting and checking that used to eat her Thursday night." "And she
slept."

The page's own footnote: "Ananya is a composite character. The card above is an illustrative
example."

## The 30-second film

The film takes Chapter 3 as its spine, because it is the one chapter a muted viewer can
follow with no words: white light goes into a prism and comes out as the colours that were
in it. The hook is the story page's headline, the proof beats are its four lenses and its
card citation, and the claim is the site title. Ananya, the chatbot and the Council of 7 are
in the voice-over and in the long version below, not on screen.

| Time | Picture | On screen | Voice |
| --- | --- | --- | --- |
| 0:00 | A white beam crosses a night studio; "GWI · keywords · social · decks" rides along it; the camera pushes toward the smear where it dies | The insight that wins the pitch / is already in your data. | The insight that wins the pitch is already in your data. |
| 0:03.4 | The smear spreads and dims: more light, less detail | Nobody has time to find it. | Nobody has time to find it. |
| 0:06.9 | A glass prism drops into the beam. The beam is cut at the glass and four colours burst out | PRISM (at 0:07.4) | A prism takes plain white light and splits it into the colours that were inside it all along. |
| 0:09.6 | The fan opens wide | It doesn't invent anything. | It doesn't invent anything. |
| 0:13.6 | The rays swing into four stripes; Content, Commerce, Communication and Culture land beside them | Sorted into four lenses. | PRISM does the same with research. Raw exports go in. They come out separated into four lenses: Content, Commerce, Communication, Culture. |
| 0:17.4 | A source line wipes in under the Culture stripe; the camera leans in | Every number traced to its source. | Every number traced to its source. |
| 0:21.3 | The stripes grow until they are the whole frame | | (silence; music at its loudest) |
| 0:24.6 | The colours compress into a bar; the prism shrinks into the mark | Every market signal. One stronger pitch. | Every market signal. One stronger pitch. |
| 0:26.4 | PRISM wipes in beside the mark; the button lands; the URL line follows | PRISM · Start a brief · prism-fluo.vercel.app · PRISM by Fluo Digital | PRISM, by Fluo Digital. Bring your next brief. |

Seventy-six words of voice in 30 seconds. Read it slowly; the pauses fall at the prism
landing and the flood.

The source line on screen reads "Illustrative example · Source: GWI_snacking_India.xlsx ·
sheet 'Occasions' · row 42". It is the story page's example card citation, and it carries the
page's own "Illustrative example" label because it is not a real client file.

## Music and sound

The film ships silent: a landing-page video autoplays muted, and this session has no music
source. For the version with sound: music enters on the prism landing (0:06.9), climbs
through the four lenses, holds its loudest bar under the flood (0:21.3 to 0:24.6), and
resolves on the claim. Three effects only: a glass note when the prism lands, a soft tick
as each lens name lands, nothing on cuts because there are none. No whoosh on the title. The
exact `<audio>` tag to add is in `REVIEW.md`.

## The long version (60 to 90 seconds, not built)

If the page ever needs the full story, the six chapters are already a shot list. Open on
the files on a desk at 11:47 pm (Chapter 1). Cut to the chatbot answer and the flagged 68%
(Chapter 2). The prism and the four lenses as in this film (Chapter 3). The twenty-minute
timeline as six on-screen stamps, Min 0 to Min 20 (Chapter 4). The card, with its seven
checks ticking on (Chapter 5). "Where's that number from?" and the answer: the sheet and the
row (Chapter 6). End on "And she slept." and the sign-off. All of it exists in
`app/story/page.js`; nothing would need inventing.

## Every line and its source

| On screen or in the voice | File | Where in the file |
| --- | --- | --- |
| The insight that wins the pitch is already in your data. Nobody has time to find it. | `app/story/page.js` | hero `<h1>` |
| GWI · keywords · social · decks | `app/story/page.js` | `PrismDiagram`, the two labels on the in-beam |
| PRISM | `app/story/page.js`, `app/page.js` | nav wordmark, always in capitals |
| A prism takes plain white light and splits it into the colours that were inside it all along. It doesn't invent anything. | `app/story/page.js` | Chapter 3, first paragraph |
| PRISM does the same with research. Raw exports go in. They come out separated into the four lenses every brand strategy is built on | `app/story/page.js` | Chapter 3, second paragraph (the voice drops "the" and "every brand strategy is built on") |
| Content, Commerce, Communication, Culture | `app/story/page.js` | `PILLARS`; also `app/page.js` FACTS "4 lenses" |
| Sorted into four lenses. | `app/story/page.js` | hero paragraph: "sorted into four lenses" |
| Every number traced to its source. | `app/story/page.js` | hero paragraph, last sentence |
| Source: GWI_snacking_India.xlsx · sheet "Occasions" · row 42 | `app/story/page.js` | Chapter 5, the example card's source line |
| Illustrative example | `app/story/page.js` | Chapter 5, the example card's label |
| Every market signal. One stronger pitch. | `app/layout.js`, `app/page.js` | site title and landing hero `<h1>` |
| Start a brief | `app/story/page.js` | nav and closing CTA buttons ("Start a brief →") |
| Bring your next brief. | `app/story/page.js` | closing CTA `<h2>` |
| prism-fluo.vercel.app | `app/layout.js`, `PRISM_SYSTEM_SUMMARY.md` | `metadataBase`; "Production URL" |
| PRISM by Fluo Digital | `app/story/page.js` | footer "© … PRISM by Fluo Digital" |

Brand references used for the look, not the words: Calistoga display serif, Inter and
JetBrains Mono (`app/page.js`, the type-system comment and font imports); the four lens
colours on dark, #818CF8, #F59E0B, #14B8A6, #EC4899 (`app/story.module.css`); the mark, a
prism outline with the four-colour spectrum inside (`components/PrismMark.jsx`); the night
backgrounds #0B0B14 and #14142A and the paper white #FAFAF7 (`app/story.module.css`).

## Limits

- Every claim here is the product's own copy. Nothing was checked against the running app.
- The landing page's "Human-led insight" framing and the story page's "AI strategy analyst"
  framing disagree (see above). The film avoids the question; the pages should not.
- "Built with strategists at Lowe Lintas as design partners" is on the story page. It is not
  used here, because a partner's name in a public film needs that partner's approval.
- Ananya is a composite character and the card figures are illustrative, as the page says.
  Keep the "Illustrative example" label on screen for as long as the example figure is.
- Before this goes on the page, a person should read every line against the live site once,
  because the pages can change after the commit this was built from.
