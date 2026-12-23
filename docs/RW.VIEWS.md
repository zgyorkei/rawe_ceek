# RW.VIEWS: the calendar views

What item RW.VIEWS built on `item/RW.VIEWS` (base 99b7516, item/RW.ART.FINAL), in the look the user picked on RW.DESIGN:
direction A "Pit wall" with Night glass mixed in, dark first. The same page shows in the Chrome app window, the desktop
app's window and the phone; it switches between its wide and narrow layout at 860 px of its own width.

## What is there

| Brief point | Where |
|---|---|
| 1. Collapsible series menu with the cars | `src/components/cal/SeriesMenu.tsx`: a left rail of 236 px with each series' side-view car, name and shown/hidden state, folding to 66 px (small car and series code); a drawer from the left on a phone. Since RW.MENU.PAGES-IN-HAMBURGER the menu starts with a Pages section (Calendar, Series settings, About, and This PC on a PC; the current page marked; a tap closes the drawer on a phone or tablet), and it is on every page: `src/components/PageFrame.tsx` puts the bar with the hamburger button and the menu round Series settings, This PC and About, and `src/components/cal/useMenu.ts` keeps its open and wide state. A phone or tablet never lists This PC (`src/lib/device.ts`), and `/pc` there opens the calendar. Screens: docs/screens/RW.MENU.PAGES-IN-HAMBURGER. The WEC row has the Hypercar and LMGT3 switch (Hypercar by default). Each row keeps an empty slot (`.si-slot`, `data-for="RW.CAL-SYNC"`) for RW.CAL-SYNC's one-click calendar sync button. |
| 2. Calendar, list and results views | `src/pages/Calendar.tsx` with Auto, Month, Weekend and List. Auto shows the weekend card on a race weekend (from the day before the first session to the last day) and the month otherwise. Month: `src/components/cal/Month.tsx` (full day cells on a PC; a compact month and the selected day's card on a phone). Weekend: `src/components/cal/WeekendView.tsx` (one card per venue, the series' three-quarter car in each block header, two or three cards side by side on a PC, stacked on a phone). List: `src/components/cal/ListView.tsx` (a banner per weekend with the outline, flag, city, country, race name and series chips, then one tile per session; it opens at the weekend now or next). Results: `src/components/cal/ResultsSheet.tsx` behind every Results button (final or provisional, the source and when it was read; Leclerc, #16 and the Ferrari #50 and #51 highlighted; the WEC lists the chosen class first). |
| 3. Day detail with live weather | `src/components/cal/DaySheet.tsx`: a side sheet on a PC, a bottom sheet of 90 percent on a phone. The program per series with both clocks and the state, the weather of every venue racing that day, the weekend's other days, the sources with their read times, the outline and picture credits. Weather: `src/lib/weather.ts` and `src/components/cal/Weather.tsx` (Open-Meteo from the page, no key; hourly temperature, rain chance, sky, wind, gusts and direction, from one hour before the first session to one hour after the last, session hours shaded; 15 minutes cache on the day, 60 otherwise, kept on the device; the last payload stays with its time when a call fails, and a failed call waits a minute; past 16 days it says when the forecast comes; older days from the archive, labelled modelled; "Weather data by Open-Meteo.com"). No rain radar in v1. |
| 4. Track silhouettes and corner pictures | `scripts/circuit-art.mjs` writes `src/art/circuits.json`, `public/corners/*.jpg` (16 pictures, 800 px) and `public/flags/*.svg` (flag-icons, MIT, with its LICENSE.txt). 30 outlines: F1DB (CC BY 4.0, Jules Roy) for 29 circuits in their 2026 and 2027 layouts, Le Mans from Wikimedia Commons (public domain). Pictures only for corners the user approved on RW.CORNERS.REVIEW, each under PD, CC0, CC BY or CC BY-SA, faded to 32 percent, tinted in the series colour, under a scrim. Credits in the day sheet and on About (`src/pages/About.tsx`). |
| 5. Firestore with offline cache | `src/lib/useRaceData.ts`: the season documents of last, this and next year per series through `watchSeason` (desktop-kit/sync's Firestore with its offline cache), meta/sync for the last sync, results read on demand. States: Firebase not set up, signed out (Sign in with Google), loading, error, no data yet. |
| 6. Device time zone | `src/lib/time.ts`: the viewer's time big, the track's time small, '+1d' when the dates differ; every session sits on the circuit's own date. |
| 7. PC window and phone | `src/calendar.css`, `data-mode` wide or narrow from the calendar's width (860 px); the app navigation becomes a slim top bar from 1200 px (`src/lib/nav.ts`, `src/styles.css`) so the series rail is the one column on the left. |

Also: Hide winners (on by default; with it off, the P1 chip shows on finished sessions), the preferences kept per device
(`src/lib/prefs.ts`), Home renamed About with the credits, and the corner pictures left out of the service worker's
precache (`vite.config.ts`, `skip: [/^corners\//]`).

## The photo credit (RW.VIEWS.PHOTO-CREDITS.MAKE)

The user picked option A, the small info mark (`docs/proposals/photo-credits/a-info-mark.html`), and answered: beside the
day number in a month cell; on the list banner and the weekend card a short line first, the full credit on a tap.

- Month: a round "i" button on every race day whose lead circuit has a picture, wide cells and the phone's
  selected-day card alike: `src/components/cal/Month.tsx:48`. It was beside the day number (to its left, in the top
  right corner); since RW.PLACE-NAME.UNDER-FLAG the day number stands under the place, so the mark stays in the corner of
  its cell, beside the flag row, and covers neither the place nor the day number (checked by `docs/parity/credit-check.mjs`).
  The compact phone grid has no room for one; the card under it has the mark.
- List banner and weekend card: a line "Photo: author, licence" with the same "i", the whole line is the button:
  `src/components/cal/ListView.tsx:34`, `src/components/cal/WeekendView.tsx:25`. Deviation from the picture on the
  design page: the line is the last row of the banner and the card's header (not beside the title), so the title and
  the series chips keep their room on a phone.
- The button and its credit: `src/components/cal/PhotoCredit.tsx`. A real `<button>` with an accessible name ("Photo
  credit, Lusail", or the short line plus "show the full credit"), `aria-expanded`, `aria-haspopup="dialog"` and
  `aria-controls` while open. It opens a dialog under itself (flipped above when it does not fit, the full width of the
  card on a phone) with the picture's file name, author, licence (linked) and its Commons file page (linked), and the
  note on what was done to it. Links are `ExternalLink`, so they open in a new tab. Focus moves into the dialog;
  Escape, a second tap, a tap outside, a scroll, a resize or Tab leaving it closes it, Escape and Tab give the focus
  back to the button. Position: `src/lib/popPlace.ts`.
- The credit comes from the existing photo data (`src/art/circuits.json`) through `creditParts` in
  `src/lib/circuitArt.ts`; the day sheet and About keep their credits.
- Tap size: 24 px on a PC cell, 40 x 40 on a phone's card (the "i" drawn 24 px inside it), 32 px high lines with the hit
  area widened; a coarse pointer gets bigger ones. `src/calendar.css:315` to `src/calendar.css:354`.
- Tests: `test/credit.test.ts` (the credit of every picture, the placement, the markup, the wiring, the CSS rules). In a
  real Chrome: `docs/parity/credit-check.mjs` over the PC (1400 x 900, dark and light), the same window narrowed to
  700 px, and a phone (390 x 844, touch, dark and light), month, list and weekend in each: 242 checks, all ok, and the list
  credit reads the same in every form. Results and pictures: `docs/parity/credit/`. Every form shows the credit, so
  there is no parity gap page.

## Q's follow-up on RW.DESIGN

1. PC month view, a race day shows the flag top left with the city and the country on the same row (since
   RW.PLACE-NAME.UNDER-FLAG the place stands under the flag, see the next section):
   `src/components/cal/Month.tsx:44` (the flag) and `src/components/cal/Month.tsx:45` (the place), `src/components/cal/Bits.tsx:43`
   (city and country in one row), `src/calendar.css:207` to `src/calendar.css:209` (one row where it fits, else the
   country under the city; a long country such as United Arab Emirates wraps between its words). Screens: pc-2-month.png.
2. The faded corner picture stays within 25 to 40 percent, with its scrim: `src/calendar.css:12` and `src/calendar.css:13`
   (`--pic-fade: .32`), `src/calendar.css:108` (the picture's opacity), `src/calendar.css:112` (the scrim),
   `src/components/cal/Bits.tsx:56` to `src/components/cal/Bits.tsx:63` (picture, tint, outline, scrim). Screens:
   pc-1-weekend-auto.png, pc-3-day-sheet-weather.png.

## The place under the flag, over the date (RW.PLACE-NAME.UNDER-FLAG)

The user, 21 Dec 2026: "on landscape mode in tablet, the event place name (like MEXICO or UNITED STATES) text appears at
the right hand side, one letter a line. it should appear under the flag, and over the date text (between the 2), in all
views (landscape and portrait)".

- Cause: a month cell sets `overflow-wrap: anywhere` (so a session name never pushes the cell wider), and the country
  inside `.loc` inherited it; in a 118 px cell (a 1180 px window with the series menu open) the flex box gave the country
  what was left beside the city, and with `anywhere` a box can shrink to one letter. `.rw .loc` now sets
  `overflow-wrap: normal`.
- Order, in every view and at every width: the flag, then the place, then the date, one under the other.
  Month cell and the phone's day card: `.rw .hd` is a column (`src/calendar.css:201`), the date being the day number in a
  cell and the long date in the card (the day number used to be top right, beside the place). Weekend card (`.wl`), list
  banner (`.lt`, its grid areas), day sheet and results sheet (`.pl`): the flag over the place, then the race name, then
  the date line. The mark of the photo credit stays in the corner of its cell, beside the flag row.
- Place: the city (bold) and the country (small capitals, grey) stay on one row where they fit, as the design showed them
  (the city is kept). Where they do not fit, the country goes under the city; a country wider than the cell wraps
  between its words (UNITED ARAB EMIRATES on two lines) and never inside a word; a word or a city wider than the box ends
  in an ellipsis (`src/calendar.css:207` to `src/calendar.css:209`). The full name is the `title` of `.loc`
  (`src/components/cal/Bits.tsx:43`) and the day header's button keeps it in its `aria-label` (`Month.tsx:37`).
- Screens, Edge started by Playwright itself over a pipe, the demo data pinned with `&at=`: tablet landscape 1180 x 820,
  tablet portrait 820 x 1180, PC 1366 x 768 and phone 390 x 844, January 2027 (Mexico City), February 2027 (Austin,
  Miami, Sao Paulo), then the weekend card, the list, the day sheet and the results sheet: `docs/screens/RW.PLACE-NAME.UNDER-FLAG/`
  (`before-*` the month before the change, `after-*` after, with the measures in `before-report.json` and
  `after-report.json`: the order of flag, place and date, no word of the place broken, no sideways scroll). Made by
  `node docs/screens/place-shots.mjs <before|after> [the folder of playwright-core]`.
- The Chrome app and the desktop app draw this one page from the same `src/calendar.css`, so a PC shows no difference
  between them: `docs/CHROME-PARITY.html` says so.

## The font (RW.FONT.F1-LIKE.APPLY)

The user, 23 Dec 2026, on the four choices of RW.FONT.F1-LIKE.CHOICES: "A Titillium Web", times, dates and tables "the same
font everywhere", headlines "wide (expanded)". Every view and page is now set in Titillium Web (self-hosted, OFL), through
one `--sans` stack in `src/calendar.css`; the pit wall's monospace is gone.

- Month cell and day card: the place (the city bold with `.04em` tracking, the country in small capitals), the date, the
  race name in weight 900 with `.05em` tracking on the day card (`.cell.card .rn`), the sessions' times in the same font
  with tabular figures.
- Weekend card (`.wh .rn`), list banner (`.lt > .rn`) and day sheet (`.ph .rn`): the race name in weight 900, `.07em`
  tracking, in capitals: the wide look. Titillium Web has no width axis, so tracking is how "wide" is met.
- The results table (`.rt`), the weather table (`.wxt`) and the champion ladder (`.ladder`): 13 to 13.5 px, tabular figures.
- Checked at a phone (390 x 844), a tablet in portrait (820 x 1180) and landscape (1180 x 820) and a PC window
  (1366 x 768), over the month, the weekend, the list, the day sheet and the results, and the Series settings and About
  pages: `docs/screens/RW.FONT.F1-LIKE.APPLY/` (Edge launched by Playwright itself, no debugging port). In every shot the
  browser reported Titillium Web (the Black, SemiBold, Bold and Regular faces) for the names, labels, times and tables, no
  element was left in a monospace, nothing came from outside, and there was no sideways scroll. The wider tracking cuts no
  place name and does not break the 118 px month cell.
- Accents: México, São Paulo and the Hungarian "Magyar Nagydíj, Mogyoród: őű ŐŰ árvíztűrő tükörfúrógép" put into the real
  name elements render in Titillium Web, the Latin Extended file loading for ő and ű (`accents-*.jpg`).
- Chrome and Edge at 1400 x 900 draw the same boxes (`parity-1400-*.jpg`): the desktop app window is that page.

## Looking at it without Firebase

A development build opened with `?demo` reads `test/fixtures/demo/race-data.json`: the real sync
(`service/sync/sync.mjs`) run over the source tests' fixtures by `scripts/demo-seasons.mjs`, pinned at 27 Nov 2026
16:30 UTC (the Qatar weekend). `&at=<ISO time>` looks at another moment of it. A production build never ships it (the
import sits behind `import.meta.env.DEV`; checked in dist).

## Gates

Type check (`tsc --noEmit`, which also covers the new scripts), the whole unit suite (vitest, `test/views.test.ts` added
with 23 cases) and the production build, all through `aao run --heavy`. The repository has no linter of its own; the
type check with strict mode is its lint.

## Screens (Edge, launched by Playwright itself; PC 1400 x 900, phone 390 x 844)

`docs/screens/RW.VIEWS/`: pc-1-weekend-auto, pc-2-month, pc-3-day-sheet-weather, pc-4-results,
pc-5-month-winners-shown, pc-6-rail-folded, pc-7-list, pc-8-weekend-two-series, pc-9-weekend-wec-lmgt3,
pc-10-about-credits, phone-1-weekend-auto, phone-2-month, phone-3-day-sheet, phone-4-menu-drawer, phone-5-list,
phone-6-month-day-card, phone-7-results.

## Gaps, for follow-up items

1. Corner pictures for 14 circuits: Commons has no free picture that shows their approved corner without race cars,
   sponsor boards or another corner (Shanghai, Bahrain, Jeddah, Red Bull Ring, Hungaroring, Monza, Imola, Madrid, Baku,
   Sepang, Las Vegas, Yas Marina, Portimao, Le Mans). They show the outline only. RW.VIEWS.CORNERS2 (11 Dec 2026)
   searched again and added four: Montreal (the Wall of Champions), Barcelona (Turns 1 to 6 from above, Turn 3 in it),
   Zandvoort (Tarzan from the dunes) and Istanbul (the whole circuit from the air, Turn 8 in it).
2. Hungaroring: settled by RW.VIEWS.HUNGARORING (11 Dec 2026). The user: "the last corner leading into the start/finish line",
   so the corner is "The Michael Schumacher corner, Turn 14 onto the start/finish straight". No Commons file shows Turn 14
   clear of cars, boards and faces, so it shows the outline only, as item 1.
3. Formula E's seven venues of their own: settled by RW.VIEWS.FE-ART (the user's picks, 12 Dec 2026). Outlines from
   Commons for six (Sao Paulo Anhembi, Sanya, Berlin Tempelhof, Jarama, Brands Hatch's Grand Prix circuit, Miami's main
   road course), none for Tokyo; corner pictures for three (Tempelhof's airfield with the radar tower, Tokyo past Tokyo Big
   Sight, Brands Hatch's Graham Hill Bend); the others show the outline only. Each outline is credited on the About page
   with its own file, author and licence.
4. The month cell has room for the viewer's time only; the track's time is its tooltip and is in the list, the weekend
   card and the sheets.
5. The demo data has no weekend with two venues, so the two cards side by side are covered by the CSS and a test, not by
   a screen.
6. Offline, the corner pictures (not precached, about 2 MB) do not show; the outline, the flags and the cars do.
7. Light theme: made in RW.THEME.LIGHT.MAKE as D "Overcast" (the pick on RW.THEME.LIGHT.DESIGN). It follows the
   device's light or dark setting, live; the series menu's Theme switch (System, Light, Dark) overrides it on that device
   (kept in localStorage, rw.prefs.v1, with the other choices). The track outlines sit in the middle of their tiles in
   both themes. Screens: docs/screens/RW.THEME.LIGHT.MAKE.
