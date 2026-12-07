# Print That Talks: sample videos to record

Five of the eight products on `/ai-avatar/print-that-talks` play a film made
for something else (see the table in `docs/print-that-talks.md`). This is the
brief for replacing them with purpose-made samples. The QR codes do not change:
a new file goes behind the same `/t/<slug>` link.

## What to record

| Priority | Product (slug) | Presenter | Length | Why |
| --- | --- | --- | --- | --- |
| 1 | CEO Greeting Gifts (`ceo-gift`) | Rahul's twin, as himself | 25–30 s | Today's sample shows a twin, not a greeting |
| 1 | Seasonal Greeting Cards (`seasonal`) | Rahul's twin, as himself | 15–20 s | Today's sample is a brand film |
| 1 | Video Invitations (`invitation`) | Rahul's twin, as himself | 20–25 s | Today's sample is a birthday greeting |
| 1 | Talking Certificates (`certificate`) | Rahul's twin | 15–20 s | Today's sample is a birthday greeting |
| 1 | Property Brochures (`property`) | Rahul's twin, playing an agent | 25–30 s | Today's sample is an insurance pitch |
| 2 | Exhibition Kits (`exhibition`) | Rahul's twin, as himself | 25–30 s | Today's sample fits; this one sells FluoDigital at a real stand |
| 3 | Talking Menus (`menu`) | No twin: a Studio-style edit | 20–30 s | Would be the first sample of the cheaper Studio level |
| 3 | Talking Packaging (`packaging`) | Client's twin or no twin | 15–25 s | Today's sample fits |

For priority 3, ask the client first: Mavericks Foody House (a 20-second
"chef's pick" cut from their food footage) and Bougie Bloom (a "thank you for
your order" message). Only use their footage or twin with their written OK.

Every script below makes no claim about a real business other than
FluoDigital, and the facts about FluoDigital come from `/ai-avatar`
(45-minute capture, face and voice, English and Arabic, approval from the
phone, same-working-day replies).

## Specs for every sample

- Vertical 9:16, master at 1080×1920, MP4 (H.264). The page plays it on phones
  straight after a scan.
- Under 30 seconds. The presenter speaks in the first second: no logo intro.
- Captions burned in. Many people scan with the sound off.
- A small on-screen "AI twin" label, as on the other twin videos.
- The property sample also carries "Sample · not a real listing" on screen.
- Optional: an Arabic version of the CEO greeting and the seasonal card, to show
  "one print, two languages". Have a native speaker write and approve the
  Arabic before lip-sync.

## Scripts

### CEO Greeting Gifts (`ceo-gift`) · 25–30 s

On screen: lower third "Rahul Soni · Founder, FluoDigital".

> Hello, and thank you. I'm Rahul Soni, founder of FluoDigital.
> This gift comes with one simple message: this year you trusted us with your
> story, and we don't take that lightly.
> From all of us in Dubai and Mumbai, we wish you and your family a peaceful
> season and a strong year ahead.
> Thank you for being with us.

### Seasonal Greeting Cards (`seasonal`) · 15–20 s

> Season's greetings from all of us at FluoDigital.
> Whatever you're celebrating this season, we hope it gives you time with the
> people who matter most.
> Thank you for a wonderful year. See you in the next one.

Record two or three occasion versions with the first line changed ("Eid
Mubarak from all of us at FluoDigital.", "Happy Diwali …", "Happy New Year
…"). Swapping them behind the same code during the year shows "same code, new
video" for real.

### Video Invitations (`invitation`) · 20–25 s

A real invitation: to a Print That Talks demo. On screen: "You're invited ·
15-minute demo · WhatsApp +971 52 208 6253".

> You're invited.
> I'd like to show you, in fifteen minutes, how the cards, menus and brochures
> you already print can start to talk.
> Choose a time that suits you, send us a message on WhatsApp, and I'll walk
> you through it myself.
> I hope to see you there.

When this goes in, change the invitation mock-up's top line from "Together
with their families" to "A personal invitation", so the card matches.

### Talking Certificates (`certificate`) · 15–20 s

No institution is named, so nothing is implied about a real school.

> Congratulations.
> This certificate is proof of the hours you put in when nobody was watching.
> Be proud of it, share it, and keep going. The next chapter is yours.
> Well done.

### Property Brochures (`property`) · 25–30 s

Rahul's twin plays the agent. No address, price or developer is named, and the
screen says "Sample · not a real listing". Better still, if a broker client
agrees: their twin or footage on one of their real listings.

> Thanks for scanning.
> Photos show you the rooms. I'd rather tell you what it feels like to live
> here: light in the living room every morning, a kitchen made for real
> cooking, and a balcony you'll actually use in the evenings.
> If you'd like to see it in person, message me from this page and I'll book
> your viewing.

### Exhibition Kits (`exhibition`) · 25–30 s

Usable on FluoDigital's own stand at any show. On screen: WhatsApp number.

> Busy stand? Here's our pitch in thirty seconds.
> From one 45-minute capture, we build an AI twin of your face and voice. Then
> we make your videos, in English and Arabic, without another shoot, and you
> approve every one from your phone.
> Leave your number with the team, or message me right now. We reply the same
> working day.

## Handing the files over

Send the 1080×1920 masters (any file names). Each one then needs:

1. A web encode beside the other films (576×1024 H.264 with fast start, as in
   `use-cases/`) and a poster `.jpg` from the first strong frame, saved under
   `public/sites/founder-avatar-studio/print-that-talks/samples/<slug>.mp4|.jpg`.
2. In `sample.html`, that slug's `SAMPLES` entry: the new path, `tall: true`,
   `dur` as the player shows it, and an `origin` line saying it was made by
   FluoDigital as a sample (for `property`: "Rahul's AI twin plays the agent; it
   describes no real property").
3. On `index.html`, that product's "Sample plays" line.
4. For an Arabic version: a language switch on `sample.html` (not built yet).
