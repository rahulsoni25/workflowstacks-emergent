GOAL:    A stranger who sees it once, muted, on the PRISM landing page remembers "the insight is
         already in my data; PRISM separates it into four lenses and traces every number to its
         source", and reads the name and the button.
SOURCE:  Every line of copy is the product's own, from github.com/rahulsoni25/prism-fluo at
         9ae6d50 (13 Dec 2026): app/story/page.js (the /story page), app/page.js and
         app/layout.js (landing page and site title), components/PrismMark.jsx (the mark),
         app/story.module.css (lens colours on dark). SCRIPT.md maps each line to its source.
OUTPUT:  HyperFrames, 1920 x 1080, 30 fps
TIME:    30 s x 30 fps = 900 frames. No music: the page autoplays muted (sound.md 1).
LOOK:    ground: the story page's night. Backdrop #1B1B35 -> #0E0E1C down to the horizon at y=820;
         floor #12122A -> #050509 below it. Key light: radial white 10% centred (1230,430) r 980.
         Grain seed 7 at 6% overlay. Vignette 42% at the corners.
         ink #FAFAF7 (the page's paper white); quiet words and the mono tags #A3A3B8 (the page's
         muted-night). The only saturated colour is the four lenses, in the story page's order
         and values: Content #818CF8, Commerce #F59E0B, Communication #14B8A6, Culture #EC4899,
         each band white at its root for the first 10% of its length.
         type: the brand's three faces. Display lines in Calistoga 400 (shipped as
         assets/fonts/Calistoga-400.woff2, SIL OFL 1.1), -0.02em, line-height 1.06: hook,
         tension 78 px at left 200 top 300 wrapping inside 1460 px (the hook breaks after "pitch"
         by design); the split line the same at top 150; the name 160 px at left 200 top 150;
         the stripe and source lines 72 px at left 200 top 110, above the stripes and clear of
         the glass, which sits at screen x 415-910 and y 360-792 under the 0.9 camera; claim 72 px centred at y 300;
         wordmark 128 px. Lens labels Inter 700 40 px #FAFAF7 (36 px on the frame under the 0.9
         camera). Mono tags JetBrains Mono: the feed on the beam 30 px, the source tag 32 px
         (29 px on the frame), the URL line 28 px. Button 300x76, radius 10, #FAFAF7 face with
         Inter 700 30 px #0B0B12 (the page's light button: white face, ink text).
         medium: a studio set and a piece of glass. Glass fill white 12% -> 3%, 2 px edge at
         45%, 4 px highlight on the lit (left) slope at 50%, the beam inside the glass white
         90% -> 30%. Floor reflection of the prism at 7% fading over 300 px. Contact shadow
         black 55%, rx 300, blur 10.
OBJECTS: the beam: 4 px white core at y=760, 16 px halo at 18%, a 3 px floor reflection at
         y=878. The feed: two copies of "GWI · keywords · social · decks" 900 px apart riding
         30 px above the beam at 212 px/s. The smear: a blurred white ellipse at (1850,760),
         60x22 growing to 170x60, where the beam runs off the set. The prism: base
         (955,820)-(1505,820), apex (1230,340). Four bands rooted at the exit point (1396,630).
         The source tag: two mono lines right-aligned to x 2500 at y 683 and 725, under the
         Culture stripe and clear of the glass's right slope (x 1426 at y 683), wiped in by a
         clip sized to the longer line. The mark: the same prism at 0.229 scale (126x110) at x 666-792,
         y 480-590, the wordmark 40 px to its right, the four colours compressed to a 588x12 bar
         (four 147 px segments) at y 620-632 under both; the URL line centred at y 792.
CAMERA:  one wrapper, origin (960,540). Default s=1 at (960,540). Hook push s=1.08 at
         (1100,600) over 0-3 s. Back to default 6.0-6.9. Split: s=0.9 at (1260,540) 9.0-10.2.
         Lenses: s=0.9 at (1560,540) 13.0-14.0. Source: a slow lean to s=0.93 at (1560,560)
         17.4-21.0. Default again 23.2-24.2, under the flood. The world canvas is 3480x1890 at
         (-720,-405), so no camera state shows an edge.
MOTION:  enter: words blur 6 -> 0 px in 0.13 s, 0.067 s apart, no translate; the name letter by
         letter, 0.18 s each, 0.1 s apart, from 30% opacity; quiet words from #A3A3B8 to ink
         in 0.22 s, 0.09 s apart; wipes as clip-path inset, 0.35 s power3.out; the source tag
         wipes left to right over 1.2 s power2.out.
         move: camera power2.inOut 0.9-1.2 s; the lean power1.inOut 3.6 s. Fan burst expo.out
         0.8 s, bands 70 ms apart. Fan open expo.out 1.5 s, 80 ms apart. Sort power3.inOut
         1.4 s, 80 ms apart. Flood power2.inOut 0.7 s, 50 ms apart. Compress power3.inOut
         1.0 s, 50 ms apart. Prism drop expo.out 0.75 s; prism shrink power2.inOut 1.0 s.
         exit: blur 8 px and opacity in 0.13-0.15 s, 30 ms apart, 40-50% shorter than entries.
         linear only for the feed along the beam, the spec sweep on the icon and the sheen
         along the bar.
SHOTS:   f0-105    Hook. The beam runs off the set into the smear; the feed rides it; camera
                   pushes 8% toward the smear; "The insight that wins the pitch / is already in
                   your data." lands word by word at 0.3 s; leaves at 3.15.
         f105-186  Tension. The smear spreads and dims (more light, less detail); "Nobody has
                   time to find it." resolves from grey at 3.5; leaves at 5.95 as the camera
                   eases back; the feed fades at 6.3.
         f186-282  Reveal. The prism drops from above and lands at 6.9: the beam is cut at the
                   glass, the smear dies, the hit flashes, the wedge lights, four bands burst in
                   0.8 s; "PRISM" letter by letter at 7.4; leaves at 9.28.
         f282-396  Split. Camera out to 0.9 and right; the fan opens to 36 deg of spread and
                   shortens to 700 px so every tip is in frame; "It doesn't invent anything."
                   blurs in whole at 9.6.
         f396-516  Lenses. Camera further right; the rays swing down and straighten into four
                   780x100 stripes 118 px apart at x 1720-2500; "Sorted into four lenses." wipes
                   in at 13.6; Content, Commerce, Communication, Culture land left of their
                   stripes 300 ms apart from 14.0.
         f516-636  Source. "Every number traced to its source." resolves from grey at 17.45;
                   the source tag wipes in under the Culture stripe from 17.9; the camera leans
                   in 3% over the beat.
         f636-702  Payoff. Beam, wedge, shadow and reflection fade at 21.0; from 21.3 the
                   stripes grow until they are the whole frame (0.7 s), then drift up 40 px.
         f702-738  Carry. The camera returns under the flood; the bands compress into the
                   bar; the prism shrinks into the mark position.
         f738-900  Claim and end card. "Every market signal. One stronger pitch." at 24.6;
                   wordmark wipes in at 26.4; button at 27.2; URL line at 27.45 (2.55 s on
                   screen, the closing-line minimum); spec sweep
                   across the icon 26.8-28.8; sheen along the bar 28.7-29.7; hold to the end.
BANNED:  a dark void with small things floating in it (the set has a floor, a horizon and a
         key light); glow, bloom, particles; a generic purple gradient (the backdrop is the
         page's own night, #1B1B35 to #0E0E1C, nothing else); everything centred (only the end
         card is); everything fading and sliding up; three cards; a docked logo; a pill button;
         a beam that pops in; every line entering the same way; titles that drift after
         landing; a made-up dashboard or product UI; side-by-side panels standing in for a
         scene; a cursor with nothing real to click; any claim, number or customer name that
         is not on the product's own pages; the page's illustrative card figure shown without
         its "Illustrative example" label.
QA:      f0 beam, feed, smear and stage, no text, not empty. f13 first hook word sharp. f90
         hook gone, camera at the push. f110 tension landed. f207 prism landed, beam cut at the
         glass, smear and feed gone. f240 burst and "PRISM" sharp. f330 fan open with tips in
         frame, "It doesn't invent anything.". f450 four stripes landed, labels landing,
         "Sorted into four lenses.". f570 labels, source tag and "Every number traced to its
         source.". f660 the flood covers the frame, no text. f735 bar and icon in place,
         camera default. f780 claim landed. f850 wordmark, button and URL line. f899 complete,
         nothing cut.
