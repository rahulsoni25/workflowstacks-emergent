GOAL:    A stranger who sees it once, muted, on a landing page remembers "white light looks
         like one thing; the prism shows what is inside", and reads the name and the button.
OUTPUT:  HyperFrames, 1920 x 1080, 30 fps
TIME:    30 s x 30 fps = 900 frames. No music: the page autoplays muted (sound.md 1).
LOOK:    ground: graphite seamless sweep. Backdrop #3A3F47 -> #272B31 down to the horizon at
         y=820; floor #2A2E33 -> #141619 below it. Key light: radial white 11% centred
         (1230,430) r 980. Grain seed 7 at 6% overlay. Vignette 42% at the corners.
         ink #F2F4F6 (quiet words #7A8089 until they resolve). The only saturated colour is
         the spectrum: #FF3B30 #FF9500 #FFD60A #30D158 #32ADE6 #0A84FF #BF5AF2, each band
         white at its root for the first 10% of its length.
         type: Inter 900 throughout. Hook and tension 96 px, -3% tracking, left 200 top 300,
         wrapping inside 1150 px. Title and verbs 160 px, left 200 top 150, fitted down if a
         variable is longer. Claim 72 px centred at y 300. Wordmark 128 px. Band labels
         Inter 700 40 px #E6E9ED (36 px on the frame under the 0.9 camera). Button 300x76, radius 10, #F5F6F7 with Inter 700 30 px
         #16181B.
         medium: a studio set and a piece of glass. Glass fill white 12% -> 3%, 2 px edge at
         45%, 4 px highlight on the lit (left) slope at 50%, the beam inside the glass white
         90% -> 30%. Floor reflection of the prism at 7% fading over 300 px. Contact shadow
         black 55%, rx 300, blur 10.
OBJECTS: the beam: 4 px white core at y=760, 16 px halo at 18%, a 3 px floor reflection at
         y=878. The smear: a blurred white ellipse at (1900,760), 60x22 growing to 170x60,
         where the beam runs off the set. The prism: base (955,820)-(1505,820), apex
         (1230,340). Seven bands rooted at the exit point (1396,630). The mark: the same
         prism at 0.229 scale (126x110) at x 696-822, y 480-590, the wordmark 40 px to its
         right, the spectrum compressed to a 528x12 bar at y 620-632 under both.
CAMERA:  one wrapper, origin (960,540). Default s=1 at (960,540). Hook push s=1.08 at
         (1100,600) over 0-3 s. Back to default 6.0-6.9. Separate: s=0.9 at (1260,540)
         9.0-10.2. Sort and Name: s=0.9 at (1560,540) 13.0-14.0. Default again 23.2-24.2,
         under the flood. The world canvas is 3480x1890 at (-720,-405), so no camera state
         shows an edge.
MOTION:  enter: words blur 6 -> 0 px in 0.13 s, 0.067 s apart, no translate; a name letter by
         letter, 0.18 s each, 0.1 s apart, from 30% opacity; quiet words from #7A8089 to ink
         in 0.22 s, 0.09 s apart; wipes as clip-path inset, 0.35 s power3.out.
         move: camera power2.inOut 0.9-1.2 s. Fan burst expo.out 0.8 s, bands 55 ms apart.
         Fan open expo.out 1.5 s, 60 ms apart. Sort power3.inOut 1.4 s, 60 ms apart. Flood
         power2.inOut 0.7 s, 40 ms apart. Compress power3.inOut 1.0 s, 40 ms apart. Prism
         drop expo.out 0.75 s; prism shrink power2.inOut 1.0 s.
         exit: blur 8 px and opacity in 0.13-0.15 s, 30 ms apart, 40-50% shorter than entries.
         linear only for the spec sweep on the icon and the sheen along the bar.
SHOTS:   f0-105    Hook. The beam runs off the set into the smear; camera pushes 8% toward
                   it; "White light looks like one thing" lands at 0.3 s (reads 2.3 s);
                   leaves word by word at 3.15.
         f105-186  Tension. The smear spreads and dims (more light, less detail); "Nothing
                   separates" resolves from grey at 3.5; leaves at 5.95 as the camera eases
                   back.
         f186-282  Reveal. The prism drops from above and lands at 6.9: the beam is cut at
                   the glass, the smear dies, the hit flashes, the wedge lights, seven bands
                   burst in 0.8 s; "Prism" letter by letter at 7.4; leaves at 9.28.
         f282-396  Separate. Camera out to 0.9 and right; the fan opens from 27 deg to 36
                   deg of spread and shortens to 700 px so every tip is in frame; "Separate"
                   blurs in whole at 9.6.
         f396-516  Sort. Camera further right; the rays swing down and straighten into seven
                   780x70 stripes 82 px apart at x 1720-2500; "Sort" wipes in at 13.6.
         f516-636  Name. Labels land left of each stripe 100 ms apart from 17.4; "Name"
                   resolves letter by letter from grey at 17.5.
         f636-702  Payoff. Beam, wedge, shadow and reflection fade at 21.0; from 21.3 the
                   stripes grow until they are the whole frame (0.7 s), then drift up 40 px.
         f702-738  Carry. The camera returns under the flood; the bands compress into the
                   bar; the prism shrinks into the mark position.
         f738-900  Claim and end card. "See the whole spectrum" at 24.6; wordmark wipes in
                   at 26.4; button at 27.2; spec sweep across the icon 26.8-28.8; sheen
                   along the bar 28.7-29.7; hold to the end.
BANNED:  a dark void with small things floating in it (the set has a floor, a horizon and a
         key light); glow, bloom, particles; purple or blue gradients; cream paper and serif;
         everything centred (only the end card is); everything fading and sliding up; three
         cards; a docked logo; a pill button; a beam that pops in (v1 of the hero); every
         line entering the same way; titles that drift after landing; a made-up dashboard or
         product UI; side-by-side panels standing in for a scene; a cursor with nothing real
         to click.
QA:      f0 beam, smear and stage, no text, not empty. f13 first hook word sharp. f90 hook
         gone, camera at the push. f110 tension landed. f207 prism landed, beam cut at the
         glass, smear gone. f240 burst and "Prism" sharp. f330 fan open with tips in frame,
         "Separate". f450 seven stripes landed, "Sort". f560 labels and "Name". f660 the
         flood covers the frame, no text. f735 bar and icon in place, camera default. f780
         claim landed. f830 wordmark and button. f899 complete, nothing cut.
