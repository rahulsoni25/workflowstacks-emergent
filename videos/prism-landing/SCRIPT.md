# PRISM by Fluo Digital: story and script

Thirty seconds, one take, no cuts. Built to play muted, so the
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
| `components/landing/ProductTour.jsx`, `components/landing/ProductTour.module.css` | The landing page's product tour: the brief screen, and the window and file styles |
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

**One thing to settle before this goes public.** The two pages describe who finds the insight differently. The story page calls PRISM "an AI strategy analyst" that reads the files and applies a strategy method itself (Chapter 4). The landing page says "People find the insight. AI makes it shine", lists "Human: strategists find every insight" among its facts, and its three steps are "Share the brief", "Strategists find the insights" and "AI polishes, a strategist signs off". This cut follows the story page for the middle of the film: the Mapper, the strategy method and the Council of 7 are its steps. It keeps the card's footer to "7 of 7 checks", which both pages support, and drops the landing page's "Strategist signed off". On the story page that is the whole film. On the landing page it would sit next to text that says the opposite about who does the finding. Pick one positioning, then either the film or the page copy changes to match.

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

The film answers the three questions a stranger has about PRISM: what do I give it, what does it do, and what do I get back. It takes the story page's six chapters as far as thirty seconds allow, in the order a viewer needs them: the brief and its questions, the problem (four files, ten hours), the split (a prism, the four lenses), the method (twenty minutes, four steps, seven checkers), the result (one card with its source line), the claim. The prism stays the spine of the picture: the files fall into it and the colours leave it. Chapter 2 (the chatbot) and Chapter 6 (the client's question) are in the longer version below, not on screen.

| Time | Picture | On screen | Voice |
| --- | --- | --- | --- |
| `0:00.3` | A white brief window wipes down over the night set. Brand and Audience land, then three numbered questions one by one | Thursday, 11:47 pm. Window: New brief · Snack brand · 18–24. Brief. Brand: Snack brand (sample). Audience: 18–24, metro India. Questions to answer: 1 Why is the 18–24 segment growing? 2 Which occasions should the launch own? 3 Where should the media budget go? | Tomorrow at 10 am, her team pitches a snack brand. |
| `0:04.6` | The window clears. Four files list in, each with its size | Four files, thousands of rows. GWI_snacking_India.xlsx 12 tabs. keyword_planner_export.csv 4,112 rows. konnect_social_listening.xlsx 3 months. client_brand_review.pptx 33 slides | Four files, thousands of rows. |
| `0:07.0` | The line resolves from grey. At 0:08.6 a white beam wipes in from the left and the four files fall into it, lowest first | She has ten hours to find it. | She has ten hours to find it. |
| `0:09.2` | A glass prism drops into the beam and lands at 0:09.95. The beam is cut at the glass, four colours burst out, and the fan opens from 0:11.0 | PRISM (from 0:10.4) | A prism doesn't invent anything. (0:09.9) PRISM does the same with research. (0:11.7) |
| `0:12.1` | The prism shrinks away as the camera moves right. The rays swing into four stripes named Content, Commerce, Communication, Culture. Four steps wipe in below, then the seven checkers | Friday, 12:05 am. Twenty minutes. Min 3 The Mapper checks the data. Min 5 A strategy method is applied. Min 12 The Council of 7 reviews every card. Min 20 Cards and a deck come out. ProofReader · StatChecker · FactAnalyzer · MathIntegrity · Coverage · BrandIsolation · InsightQuality | Twenty minutes. A strategy method is applied. Seven checkers review every card. (from 0:13.5) |
| `0:18.2` | Three stripes leave upward. The Culture stripe thins into the top edge of a card, which unrolls beneath it: tag, insight, figure, source line, so-what, checks | CULTURE. Illustrative example. Late-night snacking is a social ritual, not a hunger fix. 1.4× index vs. all adults for “snack while gaming with friends”. Source: GWI_snacking_India.xlsx · sheet “Occasions” · row 42. So what: Pitch shareable pack formats and a co-streaming partnership, not a solo “midnight craving” ad. ✓ 7 of 7 checks | Cards and a deck come out. |
| `0:21.3` | The source line lights up in pink behind its text | Every number traced to its source. | Every number traced to its source. |
| `0:24.0` | The card rolls up into its top edge. The camera returns, the four colours drop into a bar, and the prism mark fades in above it | Every market signal. One stronger pitch. (from 0:24.9) | Every market signal. One stronger pitch. |
| `0:26.4` | PRISM wipes in beside the mark, the button lands, the address follows | PRISM. Start a brief. prism-fluo.vercel.app · PRISM by Fluo Digital | PRISM, by Fluo Digital. Bring your next brief. |

About 71 words of voice in 30 seconds. Read it plainly: the pauses fall at the prism landing (0:09.95), at the camera move (0:12.1) and after the card lands (0:20.5). About 180 words are on screen, counted from the default copy, which is why the picture carries the story and the voice only names it.

The card is the story page's illustrative example, so the film keeps the page's own "Illustrative example" label on screen for as long as the card is up.

## Music and sound

The film ships silent: it is built to play muted, and this session has no music source. For the version with sound: music enters as the prism drops (0:09.2), sits low under the steps and the card so the voice stays clear, and resolves on the claim. Three effects only: a glass note when the prism lands, a soft tick as each lens name lands (0:12.9 to 0:13.9), and a page-turn as the card wipes in (0:18.9). Nothing on cuts, because there are none. The exact `<audio>` tag to add is in `REVIEW.md`.

## The longer version (45 to 60 seconds, not built)

Thirty seconds is dense for this much product. A 45 to 60 second cut would give each screen time to be read and would restore what was cut:

- **Chapter 2.** The chatbot answers fluently, then the viewer sees "68% of Gen Z" and the page's own verdict, "Not in any sheet. Not in any row." It is the clearest proof of why PRISM traces numbers, and it needs about six seconds to read as the wrong answer.
- **Min 0 and Min 2.** "She frames the brief" and "She drops the files" as two more steps before Min 3, so the strip reads as the page's full six steps.
- **The card in full.** The observation line ("18–24s in the sample over-index on snacking while gaming or streaming with friends, and under-index on snacking alone.") and all seven check chips ticking on, one per checker.
- **The caught error.** "On another card, they caught a set of percentages that added up to 104 and sent it back."
- **Chapter 6.** "When the client's head of insights asks 'where's that number from?', she names the sheet and the row." Then "And she slept." and the sign-off.

All of it exists in `app/story/page.js`; nothing would need inventing.

## Every line and its source

| On screen or in the voice | File | Where in the file |
| --- | --- | --- |
| Thursday, 11:47 pm | `app/story/page.js` | Chapter 1 heading |
| New brief · Snack brand · 18–24; Brief; Brand: Snack brand (sample); Audience: 18–24, metro India; Questions to answer; the three questions | `components/landing/ProductTour.jsx` | `BriefScreen`, the landing page's product tour |
| Tomorrow at 10 am, her team pitches a snack brand. | `app/story/page.js` | Chapter 1, first paragraph: "Tomorrow at 10 am, her team pitches a snack brand that wants to win over 18–24 year olds." (the voice stops at "brand"; the window carries the audience) |
| Four files, thousands of rows. | `app/story/page.js` | Chapter 1: "Four files, thousands of rows, and somewhere inside them is the one observation that makes a client lean forward." (the line stops at "rows.") |
| GWI_snacking_India.xlsx 12 tabs; keyword_planner_export.csv 4,112 rows; konnect_social_listening.xlsx 3 months; client_brand_review.pptx 33 slides | `app/story/page.js` | `FILES` |
| She has ten hours to find it. | `app/story/page.js` | Chapter 1 pull quote: "She has ten hours to find it. She also needs to sleep." (the line keeps the first sentence) |
| PRISM | `app/story/page.js`, `app/page.js` | nav wordmark, always in capitals |
| A prism doesn't invent anything. PRISM does the same with research. | `app/story/page.js` | Chapter 3: "A prism takes plain white light and splits it into the colours that were inside it all along. It doesn't invent anything. PRISM does the same with research." (the voice turns "It" into "A prism") |
| Content, Commerce, Communication, Culture | `app/story/page.js` | `PILLARS`; also `app/page.js` FACTS "4 lenses" |
| Friday, 12:05 am. Twenty minutes. | `app/story/page.js` | Chapter 4 heading |
| Min 3 The Mapper checks the data; Min 5 A strategy method is applied; Min 12 The Council of 7 reviews every card; Min 20 Cards and a deck come out | `app/story/page.js` | `TIMELINE` (Min 0 and Min 2 are left out; the window and the files stand in for them) |
| ProofReader · StatChecker · FactAnalyzer · MathIntegrity · Coverage · BrandIsolation · InsightQuality | `app/story/page.js`, `app/page.js` | `COUNCIL` |
| Twenty minutes. A strategy method is applied. Seven checkers review every card. | `app/story/page.js` | `TIMELINE`: the Min 5 title, and the Min 12 body "Seven checkers look for wrong numbers, ..." |
| CULTURE; Illustrative example; Late-night snacking is a social ritual, not a hunger fix; 1.4× index vs. all adults for “snack while gaming with friends”; Source: GWI_snacking_India.xlsx · sheet “Occasions” · row 42; So what: Pitch shareable pack formats and a co-streaming partnership, not a solo “midnight craving” ad. | `app/story/page.js` | Chapter 5, the example card |
| ✓ 7 of 7 checks | `app/page.js` | the hero window and the sample cards read "7 of 7 checks · Strategist signed off"; the film keeps the first half. The story page's card shows the same seven checkers as chips |
| Cards and a deck come out. | `app/story/page.js` | `TIMELINE`, Min 20 |
| Every number traced to its source. | `app/story/page.js` | hero paragraph, last sentence |
| Every market signal. One stronger pitch. | `app/layout.js`, `app/page.js` | site title and landing hero `<h1>` |
| Start a brief | `app/story/page.js` | nav and closing CTA buttons ("Start a brief →") |
| Bring your next brief. | `app/story/page.js` | closing CTA `<h2>` |
| prism-fluo.vercel.app | `app/layout.js`, `PRISM_SYSTEM_SUMMARY.md` | `metadataBase`; "Production URL" |
| PRISM by Fluo Digital | `app/story/page.js` | footer "© … PRISM by Fluo Digital" |

Brand references used for the look, not the words: Calistoga display serif, Inter and JetBrains Mono (`app/page.js`, the type-system comment and font imports); the four lens colours on dark, #818CF8, #F59E0B, #14B8A6, #EC4899 (`app/story.module.css`); the mark, a prism outline with the four-colour spectrum inside (`components/PrismMark.jsx`); the night backgrounds #0B0B14 and #14142A and the paper white #FAFAF7 (`app/story.module.css`); the window, file-list and card styles (`components/landing/ProductTour.module.css`, `app/story.module.css`), redrawn at film scale.

## Limits

- Every claim here is the product's own copy. Nothing was checked against the running app.
- **Who finds the insight.** The film's middle is the story page's version: the Mapper, a strategy method, the Council of 7. The landing page says "Human: strategists find every insight" in its facts list and "Strategists find the insights" in its step 2. On the landing page the film would sit next to text that says the opposite, so settle the positioning before it goes there (see "One thing to settle" above, and `REVIEW.md`).
- **The brief window and the clock.** The window is the landing page's product-tour screen, shown under the story's "Thursday, 11:47 pm". In the story she frames the brief at Min 0, which is 12:05 am. The window shows what the pitch asks, not when it was typed.
- **Two questions or three.** The story page's Min 0 says "the two questions the pitch has to answer". The product tour's window, which the film copies, lists three. The voice does not count them.
- **The window's Data column is not shown.** The product tour lists five sample files (consumer_survey.xlsx and four more). They are not the story's four files, so the film shows only the Brief column.
- **The checks line.** The landing page's card reads "Passed 7 of 7 checks · Strategist signed off". The film keeps "7 of 7 checks" and drops the second half, which is the landing page's human-led framing.
- **The end card.** "Start a brief" is the story page's button. The landing page's primary button is "Book a pilot", and "Start a brief" is its secondary route. Change the `cta` variable if the film lives on the landing page.
- "Built with strategists at Lowe Lintas as design partners" is on the story page. It is not used here, because a partner's name in a public film needs that partner's approval.
- Ananya is a composite character and the card figures are illustrative, as the page says. Keep the "Illustrative example" label on screen for as long as the card is.
- Before this goes on a page, a person should read every line against the live site once, because the pages can change after the commit this was built from (main at 9ae6d50, 13 Dec 2026).
