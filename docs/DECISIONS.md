---
id: rawece.decisions
title: Decisions log of rawe_ceek
status: live
summary: The user's decisions on rawe_ceek, each with the user's own words verbatim, the decision in one line, where it applies and its status.
---

# Decisions log of rawe_ceek

Each entry holds the user's words verbatim (a quote is the user's own, never an agent's paraphrase), the decision in one line, where it applies (a document section or a code path) and its status (live, or superseded by another entry). The id is D-RAWECE-nnnn. The log is made by aao docs decisions --extract rawe_ceek --write, which only adds entries and never removes a quote from its document; aao docs check fails when the log holds fewer quotes than its last committed version.

## D-RAWECE-0001: RW.CAL-SYNC: each series in the user's own calendar, in one click, kept in step

- Date: 2026-11-26
- The user: "user should be able to sync each series to their own calendar with a single click"
- Decision: Each series (and all the series shown) is a subscribed iCalendar feed the user adds to their own calendar with one click, and the calendar keeps it in step as session times move.
- Applies to: docs/research/RW.CAL-SYNC.md; lib/cal/feed.ts; lib/cal/route.ts; src/lib/calSync.ts
- Status: live

## D-RAWECE-0002: Hungaroring: the corner is the last one onto the start/finish straight

- Date: 2026-12-11
- The user: "the last corner leading into the start/finish line"
- Decision: The Hungaroring's corner is "The Michael Schumacher corner, Turn 14 onto the start/finish straight"; with no free Commons picture of it clear of cars, boards and faces, it shows the outline only.
- Applies to: docs/RW.VIEWS.md, Gaps, for follow-up items (item 2); src/art/circuits.json; scripts/circuit-art.mjs
- Status: live

## D-RAWECE-0003: RW.SCHEDULE.VERCEL-LIMIT: one schedule calls both apps' job routes

- Date: 2026-12-12
- The user: "Vercel's limit of 5,000 scheduled runs per period. Rawe Ceek and SmakMal each make about 2,900, so on one free team, notifications stop late in each period. I recommend one schedule calling both apps - ok"
- Decision: One 15-minute schedule, declared in SmakMal's vercel.json (route /api/schedule/run), runs SmakMal's reminders and calls Rawe Ceek's POST /api/notify/run with a shared secret kept in environment variables (RAWE_CEEK_URL, RAWE_CEEK_CRON_SECRET in SmakMal's Vercel project, the same value as CRON_SECRET here). Rawe Ceek's vercel.json declares no schedule. 2,976 runs a 31-day period against Vercel's 5,000 (https://vercel.com/docs/schedules/limits, updated 2026-12-16).
- Applies to: README.md, section "2. The Vercel project"; vercel.json; lib/notify/route.ts; test/notify.test.ts
- Status: live

## D-RAWECE-0004: RW.CAL-SYNC.FEED-PRIVATE: the calendar feed only behind a secret link

- Date: 2026-12-12
- The user: "I recommend keeping the feed private, behind a secret link. - ok"
- Decision: The iCalendar feed is private: it answers only on /api/cal/<secret>/<series>.ics, where the secret is RAWE_FEED_SECRET (an environment variable, at least 128 bits, compared in constant time), and with no secret or a wrong one it answers 404, never 401. Why: the feed republishes the race schedule publicly, and the sources' terms limit redistribution (firestore.rules); a private feed is the user's own copy for the user's own calendar.
- Applies to: README.md, The calendar feed is private; lib/cal/route.ts; lib/cal/secret.ts; src/lib/feedSecret.ts; src/lib/calSync.ts
- Status: live

## D-RAWECE-0005: RW.CAL-SYNC.GOOGLE-API: the sessions written into the user's Google Calendar through its API

- Date: 2026-12-12
- The user: "raweceek proposal: Write the events into the user's Google Calendar through the Google Calendar API - okay"
- Decision: Route 1 of RW.CAL-SYNC section 3 is built beside the feed: the local service's sync writes each series into a calendar of the app's own in the user's Google Calendar (scope calendar.app.created), after each sync and every 15 minutes, its secrets only from user environment variables; the Google Cloud project is set up in Personal mode so the access does not expire after 7 days.
- Applies to: docs/research/RW.CAL-SYNC.md, section 3; docs/GOOGLE-CALENDAR-SETUP.md; service/sync/google.mjs; service/rawe-ceek-daily.mjs; scripts/google-consent.mjs; src/components/cal/GoogleCal.tsx
- Status: live

## D-RAWECE-0006: RW.PLACE-NAME.UNDER-FLAG: the place name under the flag and over the date, in every view

- Date: 2026-12-21
- The user: "on landscape mode in tablet, the event place name (like MEXICO or UNITED STATES) text appears at the right hand side, one letter a line. it should appear under the flag, and over the date text (between the 2), in all views (landscape and portrait)"
- Decision: A day's header is the flag, then the place (city and country), then the date, one under the other, in every view and at every width; the city stays beside the country where both fit and the country goes under it where they do not; the country wraps between words, never inside one, and a name too wide for its box ends in an ellipsis, its full text kept in the title and the accessible label.
- Applies to: docs/RW.VIEWS.md, The place under the flag, over the date; src/calendar.css (.rw .hd, .rw .loc); src/components/cal/Bits.tsx (Place)
- Status: live

## D-RAWECE-0007: RW.MENU.PAGES-IN-HAMBURGER: the pages in the hamburger menu on every page, This PC hidden on a phone or tablet

- Date: 2026-12-21
- The user: "the series settings screen, about and the calendar should be accessible via the hamburger menu, a phone or tablet should hide the this pc section completely"
- Decision: The hamburger button and its menu are on every page (Calendar, Series settings, About and This PC), and the menu starts with a Pages section: Calendar, Series settings, About, and This PC on a PC, the current page marked, a tap closing the drawer on a phone or tablet. A phone or tablet hides This PC completely (the bar, the rail, the menu, any text), and /pc there opens the calendar; the device decides (user agent, userAgentData, touch, pointer), not the window's width, so a narrow PC window still shows This PC.
- Applies to: README.md, The rules this app keeps; docs/RW.VIEWS.md, What is there (point 1); src/lib/device.ts; src/lib/nav.ts; src/components/PageFrame.tsx; src/components/cal/SeriesMenu.tsx
- Status: live

## D-RAWECE-0008: RW.FONT.F1-LIKE.APPLY: Titillium Web in the whole app, the same font for times and tables, wide headlines

- Date: 2026-12-23
- The user: "also try to check and see if the official FIA / F1 font can be used, or something real close to it"
- The user: "1. Which font do you pick for the whole app? Answer: A Titillium Web. Comment: (none) 2. Times, dates and the tables: the same font as the names, or keep today's monospace for numbers? Answer: the same font everywhere. Comment: (none) 3. Headlines (race and place names): wide, expanded letters, or normal width? Answer: wide (expanded). Comment: (none)"
- Decision: The official Formula 1 and FIA fonts cannot be used (their licences forbid it), so the app is set in Titillium Web, the open font (SIL OFL) Formula 1 itself names, self-hosted and never loaded from an outside site; the times, dates and tables are in the same font (tabular figures) and the monospace is gone; Titillium Web has no width axis, so the "wide" race and place names are its weight 900 with open tracking (.07em, .05em on a day card), as choice A showed them.
- Applies to: README.md, The font; docs/RW.VIEWS.md, The font; docs/research/RW.FONT.F1-LIKE.html; public/fonts/titillium-web/; src/fonts.css; src/calendar.css (--sans, .rn rules); src/pages/About.tsx (the credit)
- Status: live

## D-RAWECE-0009: PWA.SERVICE.EXIT.RW: the page connects to the tray's event stream, so the app can come back from Exit

- Date: 2026-12-28
- The user: "the chrome apps should have an exit (close) option that truly closes them, not just to the tray"
- Decision: The tray's Exit closes Rawe Ceek for real (icon, timed jobs and windows), and the app returns from it only when a window opens and its page's event stream connects (desktop-kit's README, Exit, point 4), so the page holds that link (src/lib/trayService.ts, called once from src/App.tsx on a PC, pwa-kit 0.8.0 vendored) and the app comes back from an Exit only after the deployed page has it; the icon's count is 0, as the app keeps no count of unseen things
- Applies to: README.md, The tray's Exit, and the way back; src/lib/trayService.ts; src/App.tsx; test/trayService.test.ts
- Status: live

## D-RAWECE-0010: The Leclerc window obeys Hide winners

- Date: 2026-12-12
- The user: "3. Leclerc window - yes"
- Decision: The floating Leclerc (champion) window obeys the Hide winners setting: while winners are hidden it shows no standings, gaps, leader or clinched / out-of-reach state, says in one line why, and offers a button that turns Hide winners off.
- Applies to: src/lib/champion.ts (hiddenView, championView with hideWinners); src/components/Champion.tsx (ChampionWindow, ChampionBody); test/champion.test.ts (Hide winners)
- Status: live

## Left out

Quotes the extractor found that are not the user's own words (a template, an agent's example, a quote of someone else), kept so a re-run does not add them again.
