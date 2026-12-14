GOAL:    A stranger who sees it once, muted, on the PRISM landing page understands what goes in
         (a brief with three questions, four research files), what the problem is (ten hours to
         find the one insight), what PRISM does in twenty minutes (checks the data, applies a
         strategy method, seven checkers review every card, cards and a deck come out) and what
         comes out (a card: the insight, its figure, the sheet and row it came from, the so-what,
         seven checks passed), and reads the name and the button.
SOURCE:  Every line of copy and every screen is the product's own, from
         github.com/rahulsoni25/prism-fluo at 9ae6d50 (13 Dec 2026): app/story/page.js (the
         /story page: chapters 1, 3, 4 and 5), components/landing/ProductTour.jsx (the brief
         screen), app/page.js and app/layout.js (landing page, site title, the "7 of 7 checks"
         line), app/story.module.css and components/landing/ProductTour.module.css (the card,
         file-list and window styles, the lens colours). SCRIPT.md maps each line to its source.
OUTPUT:  HyperFrames, 1920 x 1080, 30 fps
TIME:    30 s x 30 fps = 900 frames. No music: the page autoplays muted (sound.md 1).
LOOK:    ground: the story page's night. Backdrop #1B1B35 -> #0E0E1C down to the horizon at y=820;
         floor #12122A -> #050509 below it. Key light: radial white 10% centred (1230,430) r 980.
         Grain seed 7 at 6% overlay. Vignette 42% at the corners.
         ink #FAFAF7 (the page's paper white); quiet words, file sizes, minute stamps and the
         seven checkers #A3A3B8 (the page's muted-night). The only saturated colour is the four
         lenses, in the story page's order and values: Content #818CF8, Commerce #F59E0B,
         Communication #14B8A6, Culture #EC4899, each band white at its root for the first 10%
         of its length while it leaves the glass.
         type: the brand's three faces. Every stamp in Calistoga 400 (shipped as
         assets/fonts/Calistoga-400.woff2, SIL OFL 1.1), -0.02em, line-height 1.06, 72 px, in
         one slot at left 200 top 120, so the viewer always knows where the words are; the name
         160 px at left 200 top 110; the claim 72 px centred at y 300; the wordmark 128 px.
         Lens labels Inter 700 40 px #FAFAF7 (36 px on the frame under the 0.9 camera). The
         smallest text anywhere is 28 px on the frame.
         the product's screens, redrawn at film scale (the product's 12 px becomes 28 px):
         - the brief window (ProductTour.jsx BriefScreen): white, radius 16, 1 px #E2E8F0,
           900 wide at left 200 top 280; title bar #FAFAFD 56 px with three #E2E2EA dots and
           "New brief · Snack brand · 18–24" in Inter 600 28 px #5B6577; body #F8FAFC; labels
           Inter 700 28 px uppercase 0.08em #5B6577; Brand and Audience as white boxes with the
           label stacked over the value (28 px #5B6577 over 30 px #020617); the three
           questions Inter 32 px #334155 with mono numerals. Only the Brief column of the
           product's screen; its Data column names five sample files that are not the story's
           four, so it is not shown.
         - the four files (story page FILES): icon 36x46, gradient #3B3B5C -> #24243D with a
           15% white edge; name JetBrains Mono 32 px ink; size Inter 30 px muted-night; rows
           72 px apart from left 200 top 300.
         - the steps strip (story page TIMELINE, minutes 3, 5, 12, 20): four 380 px columns
           24 px apart from left 200 top 700, each a 2 px white rule at 35%, "Min N" in
           JetBrains Mono 28 px muted-night, the title Inter 700 34 px ink on two lines; the
           seven checkers (COUNCIL) in Inter 600 28 px muted-night at top 868, dot-separated.
         - the card (story page chapter 5 .card): white, 920 wide at left 500, top 232, padding
           30/36, radius 16 at the bottom only; its top edge is the Culture band itself (4 px,
           pinned in world space); tag pill Inter 700 28 px uppercase in #BE185D on 12% Culture
           pink; "Illustrative example" Inter italic 28 px #5B5B66 (the page's muted); the
           insight Inter 700 38 px #0B0B12; the stat row #FDF2F8 radius 14 with "1.4×" Inter
           800 76 px #BE185D and its label 28 px #444; the source line JetBrains Mono 28 px
           #5B5B66 with a 16% pink highlight that wipes in behind it; "So what:" at 800 then
           30 px ink; the checks chip Inter 600 28 px #047857 on #ECFDF5. The figure and the
           tag use the landing page's ink variant of the Culture colour (#BE185D,
           ProductTour.module.css --ci) because the story page's #EC4899 on the pink tint is
           3.2:1, under the contrast floor.
         medium: a studio set and a piece of glass. Glass fill white 12% -> 3%, 2 px edge at
         45%, 4 px highlight on the lit (left) slope at 50%, the beam inside the glass white
         90% -> 30%. Floor reflection of the prism at 7% fading over 300 px. Contact shadow
         black 55%, rx 300, blur 10.
OBJECTS: the beam: 4 px white core at y=760, 16 px halo at 18%, a 3 px floor reflection at
         y=878; it does not exist until 8.6 s, when it wipes in from the left as the four files
         fall into it. The smear: a blurred white ellipse at (1850,760) where the beam runs off
         the set, 9.0-9.85. The prism: base (955,820)-(1505,820), apex (1230,340); drops in at
         9.2, shrinks and fades away at 12.1 once the colours have left it, fades back in at
         its mark position for the end card. Four bands rooted at the exit point (1396,630):
         ray, open fan, 780x100 stripe at x 1720-2500 and y 235+118i; then three leave upward
         and the Culture band thins to 4 px and travels to (1388.89,167.56) x 1022.22, the
         card's top edge under the 0.9 camera at (1900,512); all four end as 147x12 bar
         segments at x 666-1254, y 620-632. The mark: the prism at 0.229 scale (126x110) at
         x 666-792, y 480-590, the wordmark 40 px to its right, the bar under both; the URL
         line centred at y 792.
CAMERA:  one wrapper, origin (960,540). Still at s=1 (960,540) through the brief and the files:
         the product's screens are HTML in screen space and the set is only their backdrop.
         10.2-11.4 to s=0.9 at (1260,540) for the burst. 12.1-13.3 to s=0.9 at (1900,512) for
         the stripes (on the frame: stripes x 798-1500, y 246-654, labels ending at x 776,
         clear of the stamp above and the steps below). Held there while the card is up,
         because the Culture band is pinned to the card's edge in world space. 24.3-25.3 back to
         default once the card has gone. The world canvas is 3480x1890 at (-720,-405), so no
         camera state shows an edge.
MOTION:  enter: stamps either word by word (blur 6 -> 0 px in 0.13 s, 0.067 s apart) or as one
         clip-path wipe (0.35 s power3.out), or resolve from #A3A3B8 to ink word by word
         (0.22 s, 0.09 s apart) for the two lines about the problem and the proof; the name
         letter by letter from 30% opacity. Windows and the card wipe down (clip-path inset
         from the bottom, 0.5-0.55 s power3.out); their lines rise 10 px with opacity in
         0.25-0.3 s, 0.1-0.15 s apart; questions slide 16 px from the left, 0.4 s apart; file
         rows blur in 0.15 s apart.
         move: camera power2.inOut 1.0-1.2 s. Beam wipe power3.out 0.5 s. File rows fall into
         the beam 0.55 s power2.in, opacity power3.in so each vanishes at the beam, lowest row
         first 0.1 s apart so no row falls through another. Prism drop expo.out 0.75 s. Fan
         burst expo.out 0.8 s, 70 ms apart. Fan open expo.out 1.1 s, 80 ms apart. Sort
         power3.inOut 1.3 s, 80 ms apart. Steps: rule scaleX power3.out 0.4 s, 1.1 s apart.
         Three stripes leave upward power2.in 0.5 s; the Culture stripe thins in place 0.3 s
         then travels power3.inOut 0.45 s. Compress to the bar power3.inOut 1.0 s. Source
         highlight wipes left to right 0.6 s. Prism shrink power2.inOut 1.0 s with a 0.6 s fade.
         exit: blur 8 px and opacity in 0.12-0.25 s, 20-30 ms apart, shorter than entries; the
         card rolls up to its top edge 0.35 s power3.in.
         linear only for the spec sweep on the icon and the sheen along the bar.
SHOTS:   f0-126    Thursday. "Thursday, 11:47 pm" word by word at 0.3; the brief window wipes
                   down at 0.5; its title at 0.9; Brief, Brand, Audience, Questions to answer
                   from 1.0; the three questions at 1.6, 2.0, 2.4. Stamp leaves 4.0, window
                   4.1. The camera does not move.
         f138-285  Files. "Four files, thousands of rows." wipes in at 4.6; the four rows blur
                   in from 4.7; stamp leaves 6.8; "She has ten hours to find it." resolves from
                   grey at 7.0; the beam wipes in from the left 8.6-9.1; the rows fall into it
                   8.8-9.65, lowest first; the smear forms where the beam runs off the set.
         f276-372  Reveal. The prism drops from above and lands at 9.95: the beam is cut at
                   the glass, the smear dies, the hit flashes, the wedge lights, four bands
                   burst 10.1-10.3; camera out to 0.9 and right 10.2-11.4; "PRISM" letter by
                   letter 10.4-10.9; the fan opens 11.0-12.2; the name leaves 12.05.
         f360-552  Twenty minutes. Beam, wedge, shadow and reflection fade at 12.0; the prism
                   shrinks and fades 12.1-13.1 as the camera moves right 12.1-13.3 and the
                   rays swing into four stripes 12.1-13.6; "Friday, 12:05 am. Twenty minutes."
                   wipes in at 12.5; Content, Commerce, Communication, Culture land 12.9-13.9;
                   Min 3, Min 5, Min 12, Min 20 wipe in at 12.7, 13.8, 14.9, 16.0; the seven
                   checkers 15.3-16.0; everything leaves 18.05-18.35.
         f546-732  The card. Three stripes leave upward 18.2-18.8; the Culture stripe thins at
                   18.2 and travels to the card's edge 18.55-19.0; the card wipes down at 18.9;
                   tag and label 19.05, insight 19.15, figure 19.3, source 19.45, so-what 19.6,
                   checks 20.05; "Every number traced to its source." resolves from grey at
                   21.25 as the pink highlight wipes behind the source line at 21.4; stamp
                   leaves 23.6; the card rolls up 24.0-24.35.
         f729-900  End card. Camera back 24.3-25.3; the prism fades in at its mark position
                   25.0-25.5, once the camera has nearly settled; the four bands drop into the bar 24.35-25.5; "Every market
                   signal. One stronger pitch." at 24.9; wordmark wipes in at 26.4; button at
                   27.2; URL line at 27.45 (2.55 s on screen); spec sweep across the icon
                   26.8-28.8; sheen along the bar 28.7-29.7; hold to the end.
BANNED:  a dark void with small things floating in it (the set has a floor, a horizon and a
         key light); glow, bloom, particles; a generic purple gradient (the backdrop is the
         page's own night, #1B1B35 to #0E0E1C, nothing else); everything centred (only the end
         card is); everything fading and sliding up; three cards; a docked logo; a pill button;
         a beam that pops in; every line entering the same way; titles that drift after
         landing; product UI that is not the product's own (the window mirrors ProductTour's
         BriefScreen and the card mirrors the story page's example card; nothing else may be
         drawn as a screen); a loading-bar or progress-bar look on the steps; a cursor with
         nothing real to click; the chatbot beat (chapter 2) played straight, because 30 s
         leaves no time to make clear it is the wrong answer; any claim, number or customer
         name that is not on the product's own pages; the page's illustrative card shown
         without its "Illustrative example" label.
QA:      f6 stage only, not empty for long: the stamp lands at f9. f84 the window with all
         three questions. f126 window gone. f162 four files and "Four files, thousands of
         rows.". f228 "She has ten hours to find it." resolved. f267 beam across, rows
         falling, smear at the end. f300 prism landed, beam cut at the glass. f327 "PRISM"
         sharp, four rays. f405 stripes, labels, stamp, Min 3. f498 four steps and the seven
         checkers. f555 three stripes gone, a 4 px pink edge where the card will be. f615 the
         whole card. f660 the source line highlighted and "Every number traced to its
         source.". f735 card gone, camera moving, bars dropping. f780 claim landed, prism and
         bar in place. f850 wordmark, button and URL line. f899 complete, nothing cut.
