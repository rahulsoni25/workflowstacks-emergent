# Storylines: PRISM landing film, 30 s

Three different films for the same brief: a 30 s landing-page video with a story, playing muted
on the page. The product is PRISM by Fluo Digital (github.com/rahulsoni25/prism-fluo, main at
9ae6d50). Its own story page says why the metaphor fits: "A prism takes plain white light and
splits it into the colours that were inside it all along. It doesn't invent anything. PRISM does
the same with research." (app/story/page.js, Chapter 3). Earlier versions of this film used
placeholder copy because the product had not been identified; the current build swaps in the
product's own lines, its four lenses (Content, Commerce, Communication, Culture), its type
(Calistoga, Inter, JetBrains Mono) and its lens colours. SCRIPT.md maps every line to its
source. The 9 s hero is in git history (2c8a7d3); the placeholder 30 s cut at a9fb1b7.

The one thing: the insight is already in your data; PRISM separates it into four lenses and
traces every number to its source.
What the viewer should remember: "it was all there, sorted, with the row it came from."

## A. White light (recommended, built; now on the product's own copy)

**Device:** life before and after, with the object as the explanation. **Form:** one continuous
take on one studio stage. The viewer watches a beam of light run across a set and die in a
white smear, then a glass prism drops into the beam and the light splits into seven colours
that line up, get names, and flood the frame. It feels like the school experiment done with
a film crew's light.

**First two seconds:** a 4 px white beam already crosses a graphite studio at three quarters
height and runs off the right edge into a soft white smear. The camera eases 8% toward the
smear. At 0.3 s "White light looks like one thing" lands word by word, each word blurring in,
top left in 96 px Inter.

**Beats:** hook (the beam, the smear, the line) → tension (the smear spreads, "Nothing
separates") → reveal (the prism drops in, the beam splits, "Prism") → proof: Separate (the fan
opens), Sort (the rays become stripes), Name (labels land) → payoff (the stripes grow until
they are the whole frame) → carry (the colours compress into a bar; the prism shrinks into the
mark) → claim ("See the whole spectrum") → end card (wordmark wipes in, button).

**Look:** graphite seamless sweep with a key light and a floor; Inter 900; the only saturated
colour is the spectrum; glass is a 12% white fill with a lit edge.

**Sound:** silent by design; the page autoplays muted. A music bed would enter on the prism
landing and hold its loudest bar for the flood.

Picked because a stranger follows it with no words at all, the before and after is the whole
argument, and it extends the hero already built instead of replacing it.

**Grounded build (current):** same take, four bands instead of seven, in the story page's lens
order and colours. Lines, in order: "The insight that wins the pitch / is already in your data."
(story hero), "Nobody has time to find it." (story hero), "PRISM", "It doesn't invent anything."
(Chapter 3), "Sorted into four lenses." (story hero) with Content, Commerce, Communication and
Culture landing by their stripes, "Every number traced to its source." (story hero) with the
page's example card citation wiping in under the Culture stripe, "Every market signal. One
stronger pitch." (site title), the PRISM wordmark, "Start a brief", and the URL line. The feed
"GWI · keywords · social · decks" (the story page's diagram labels) rides the beam into the
prism. Type is the brand's Calistoga for display lines, Inter for labels and the button,
JetBrains Mono for the feed, the source tag and the URL.

## B. Seven triangles (the bold one)

**Device:** match cuts. **Form:** cut on the beat. One white triangle holds dead centre while
the world around it changes every 0.8 s: a road sign, a play button, a mountain, a sail, a
tent, a slice of cake, a roof. On the eighth cut the triangle is glass, a beam hits it, and the
seven colours that pour out are the seven worlds' colours. Feels like a poster that keeps
re-printing itself.

**First two seconds:** a white triangle on a flat #E8E8E6 ground; a hard cut at 0.8 s puts a
red road-sign border on it ("Everyone sees a triangle"); at 1.6 s it is a black play button on
a white screen.

**Beats:** seven worlds (hook and tension, 0 to 6.4 s) → the eighth is glass (reveal, "Prism")
→ the colours leave the prism one per world they came from (proof) → every world returns at
once as seven colour fields (payoff) → "See the whole spectrum" → end card.

**Look:** flat poster, no gradients: one ground colour per world, black ink, Archivo Black
caps, hard cuts, no camera moves.

**Sound:** needs music; the cuts are on the beat (about 150 BPM, a cut every two beats).
Silent, it loses half its idea, which is why it is not first.

## C. Through the glass

**Device:** the result first. **Form:** an endless zoom. The film opens inside the spectrum:
seven colour bands fill the frame and the camera pulls back until they are a fan leaving a
prism; then it dives into the glass, and inside the glass is the beam, and inside the beam is
the next prism. Feels like falling through the idea.

**First two seconds:** seven full-frame colour bands, slightly out of focus, sharpening as the
camera begins to pull back; a white hairline (the beam) appears at the left edge at 1.5 s.

**Beats:** inside the colours → pull back to the prism (reveal) → "Prism" → dive through the
glass to the beam (proof, three dives: Separate, Sort, Name) → the final pull-back shows the
whole stage (payoff) → claim → end card.

**Look:** WebGL refraction, real dispersion, dark glass; Inter 900. **Sound:** a low
continuous tone that rises on each dive; silent, it still works because the zoom carries it.
Not first because the endless zoom needs WebGL and a day of tuning before it looks like glass
rather than a screensaver.
