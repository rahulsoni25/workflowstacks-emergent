# Prism: story and script

Thirty seconds, one take, no cuts. Timecodes match `index.html` and `SPEC.md` in this folder.
Nothing in this repository says what Prism does, so the product facts are slots in square
brackets. The script reads cleanly with the slots left out; it reads better with them filled.

## The story

**The one thing.** White light looks like one thing. Pass it through a prism and it turns out
to have been seven colours all along. Prism does that for [what your customers bring to it].

**What the viewer remembers.** "It was all there. I just couldn't see it apart."

**Why this story.** Everyone has seen the experiment, so a stranger follows it with the sound
off, and the before and after is the whole argument: not "we have features" but "you could not
see this, and now you can". It also hands the brand its mark (the glass triangle and the
spectrum bar) and a colour system: the seven bands can become the product's own seven
categories, and the band labels are already variables in the film.

**The arc, in seven beats.**

1. **The flood.** A beam of light crosses an empty studio and runs off the edge of the set
   into a soft white smear. It is bright, it is everywhere, and it tells you nothing.
2. **The wait.** The smear spreads. More light, less detail. Staring harder does not help.
3. **The glass.** A prism drops into the beam. The beam is cut at the glass, and on the far
   side it leaves as seven colours. The name lands: Prism.
4. **Taking it apart.** The fan opens until every colour stands on its own.
5. **Lining it up.** The rays swing down and straighten into seven stripes, in order.
6. **Naming it.** Each stripe gets its name, one at a time.
7. **Seeing all of it.** The stripes grow until they are the whole frame, then fold into a
   thin bar under the name. The claim: see the whole spectrum. The button.

## The script

Voice: one speaker, unhurried, about 55 words in 30 s. The voice never says the words on
screen; the screen carries the short lines, the voice carries the argument.

| Time | Picture | On screen | Voice |
| --- | --- | --- | --- |
| 0:00 | A white beam crosses a dark studio and dies in a smear at the right edge. The camera eases toward it. | White light looks like one thing | Everything you need to understand arrives at once. One stream, one colour, no edges. |
| 0:03.5 | The smear spreads and dims. | Nothing separates | Look harder and it only gets brighter. Nothing comes apart. |
| 0:06.9 | A glass prism drops into the beam. The beam is cut at the glass; seven colours burst out the far side. | Prism | Prism takes it apart. |
| 0:09.6 | The fan opens wide; every colour stands alone. | Separate | Every part, on its own. |
| 0:13.6 | The rays swing down into seven neat stripes. | Sort | In order. |
| 0:17.5 | A label lands beside each stripe, one at a time. | Name | With a name. |
| 0:21.3 | The stripes grow until they fill the frame. | (no text) | (silence; the music holds its loudest bar) |
| 0:23.4 | The colours fold into a thin bar; the prism shrinks into the mark. | (no text) | |
| 0:24.8 | The claim lands over the mark. | See the whole spectrum | It was all there. Now you can see it. |
| 0:27.0 | The wordmark wipes in; the button lands and holds. | Prism · Get started | Prism. Get started at [your URL]. |

**Optional cold open (adds about 4 s before 0:00).** A black frame, one line of voice: "In
1666, Newton let a beam of sunlight through a piece of glass and proved that white light was
every colour at once." That is general history, not from your sources; verify the year before
client use.

## Music and sound

- Music enters on the prism landing at 0:06.9, not before: the first seven seconds sit near
  silence so the glass arriving feels like relief.
- The loudest bar runs under the flood, 0:21.3 to 0:24.3, then drops under the claim and fades
  under the button.
- Three effects only: a glass note when the prism lands (0:06.9), a soft tick per label
  (0:17.9 to 0:19.9, seven ticks 0.3 s apart), and nothing on the cuts, because there are none.
- The film in this folder is rendered silent. With a HeyGen sign-in, `npx hyperframes tts`
  can voice the lines; otherwise record them and add the file as an `<audio>` in the root.

## The slots

Fill these four and the generic lines above become the product's own.

| Slot | Where it goes | Example shape |
| --- | --- | --- |
| What arrives | Hook voice, 0:00 | "Every review, ticket and comment arrives at once." |
| The seven parts | Band labels (variables label1 to label7, 8 characters each) | the product's categories, segments or channels |
| What the viewer does next | Name voice, 0:17.5 | "With a name you can act on." |
| The first step | End card voice, 0:27 | "Prism. Start with [a free account / your first upload] at [URL]." |

With a product page or a one-paragraph brief, the film's copy can be taken from the real
source instead of these placeholders: `npx hyperframes capture <url>` pulls the page's own
words, colours and logo into the project.
