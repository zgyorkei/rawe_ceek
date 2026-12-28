# Rawe Ceek

Rawe Ceek is a racing calendar PWA for Formula 1, Formula 2, Formula 3, F1 Academy, the FIA WEC and Formula E, for private use. The RW work items build it: research and design first, then the app. The folder, the repository and the npm package are `rawe_ceek`; the display name is "Rawe Ceek" (`app.config.ts`, `APP.title`, the one place it is stated); the app id, the service names and the Vercel domain are `rawe-ceek`, because desktop-kit's app names allow only lower case letters, digits and hyphens (a host name cannot hold an underscore).

Made by `desktop-kit create` (desktop-kit's README, "A new app"). One app on every device: the web app on its Vercel site, installed from Chrome as an app window on the PC and on the home screen of a phone. On a PC the app window shows the desktop layout and does everything a desktop app does (desktop-kit's README, "The standard: the Chrome app matches the desktop app"); what a browser cannot do (the scraping, the sync into Firestore) runs in desktop-kit's local service on the PC. There is no Electron shell and no `desktop/` folder: the PC uses the PWA in Chrome plus the local service and its tray (decision D13).

| Part | Where |
| --- | --- |
| The page (Vite, React, react-router) | `index.html`, `src/` |
| The PWA (manifest, worker, install, update, navigation) | `pwa.config.ts`, `src/sw.ts`, from pwa-kit |
| The server routes (Vercel) | `api/index.ts`, `lib/api.ts` |
| The data (Firestore, Google sign-in) | `src/lib/firebase.ts`, `src/lib/raceData.ts`, `firestore.rules`, from desktop-kit/sync |
| What runs on the PC (the sync, the scrapers, the writer's key) | `service/`, on desktop-kit's local service |
| The name, the title and the port | `app.config.ts` |

**The port is 47341** (strict, on 127.0.0.1): Brick Tracker 47321, SmakMal 47331, Rawe Ceek 47341, the local service 47380. It is the next free one after desktop-kit's list; the kit's README, "Ports", gets the row `| Rawe Ceek | 47341 |` when the kit is next changed.

## Every day

```powershell
npm run dev
```

The page and the API on http://127.0.0.1:47341/ with hot reload. The port never moves to another one, so the browser's storage, the installed app and the local service's origins stay the same.

```powershell
npm run app
```

The app in its own window (Chrome, else Edge), 1400 x 900, in the desktop layout. `APP_URL` opens another address (the Vercel site), `APP_ID` the installed app.

```powershell
npm run check
```

The type check, the tests and the web build (`dist/`). `npm run preview` serves the build on the same port.

```powershell
npm run lint
```

ESLint with typescript-eslint's type-aware rules (`eslint.config.mjs`). It fails on an error. The plain `.mjs` code (the sync service, the scripts) has no types, so its `any` findings show as warnings until that code gets JSDoc types.

## The data

The race data is in Firestore, so the phone and every PC see the same calendar and the same results (`src/lib/raceData.ts` has the types and the paths; RW.RESEARCH 6.2 has the reasons):

```text
series/{seriesId}                                       f1, f2, f3, f1academy, wec, fe
series/{seriesId}/seasons/{year}                        ONE document: the season and rounds[] with sessions[] embedded
series/{seriesId}/seasons/{year}/results/{sessionId}    one document per session
series/{seriesId}/seasons/{year}/standings/{kind}       drivers, teams
meta/sync                                               last sync time, per-series version, source notes
settings/notifications                                  the page writes
pushSubscriptions/{deviceId}                            the page writes
dueNotifications/{id}                                   server only: no client access
```

The desktop service writes `series/**`, `meta/**` and `dueNotifications/**` as a Google service account (IAM, which the rules do not apply to). The page reads them and writes only `settings/**` and `pushSubscriptions/**`.

### The rules (`firestore.rules`)

- The owner is pinned by a uid placeholder, `OWNER_UID_PLACEHOLDER`. **Never commit the real uid**: paste it into the copy you publish in the console (step 1 below). The test `test/rules.test.ts` fails when the file in the repository holds anything but the placeholder. While the placeholder stays, every read and write is refused.
- `series/**` and `meta/**`: read by the owner, `write: if false` for every client.
- `settings/**` and `pushSubscriptions/**`: read and write by the owner.
- Everything else is denied.
- The read rule of race data is ONE function, `canRead()`, owner only for now. Who else may read it (a phone that is not signed in, a second family account) is not decided: RW.RESEARCH 6.3 gives the options, and the answer changes only that function.

## The sync

The desktop service's leased job `rawe-ceek-daily` (`service/rawe-ceek-daily.mjs`, the parts in `service/sync/`) reads each series from its own source and writes the documents above:

| Series | Source (`service/sync/sources/`) |
| --- | --- |
| Formula 1 | Jolpica-F1 (schedule, results, standings), OpenF1's sessions for the session ends when it answers (`f1.mjs`) |
| Formula 2, Formula 3 | the official sites' round and standings pages, their embedded data (`fia.mjs`) |
| F1 Academy | the official site's embedded data (`f1academy.mjs`) |
| FIA WEC | the official calendar files and classification pages (`wec.mjs`) |
| Formula E | the official site's server-rendered pages (never its `/api/`): the calendar page's JSON-LD, each race page's schedule table, the results and standings pages; the 2027 season (season 13) only (`fe.mjs`) |

- **When:** the calendars, a backfill of every past result not yet final, and the standings at 04:00 each day (the clock of the machine holding the lease); the results every 5 minutes while a session's results are due (from its start until its window after the end, then once an hour for a day); the standings again after each race or sprint result. A season document is written only when its content changed.
- **Polite reading:** one request at a time, a pause between requests to the same site, the user agent `RaweCeek/0.1` with this repository's address. The recorded answers in `test/fixtures/` are what the tests read; the unit tests use no network.
- **No AI on Formula 1, F2, F3, F1 Academy or Formula E content** (decision D3): their summaries are fixed text templates (`service/sync/texts.mjs`). The one AI step reads a WEC results or standings page whose layout the parser no longer knows, with Gemini, and only when you set its key on the PC (optional; without it the step is off):

  ```powershell
  [Environment]::SetEnvironmentVariable('RAWE_CEEK_GEMINI_API_KEY', '<the key>', 'User')
  ```

  The key is read from the environment at each call and sent only to Google's endpoint, in a header.
- **What fails** (a source down, a page redesigned) is written to `meta/sync` beside the data, at most 20 entries, and the run goes on with the other series.

The service's routes, at `http://127.0.0.1:47380/services/rawe-ceek-daily/` (the local service's port; the kit checks the page's origin):

| Route | Answer |
| --- | --- |
| `GET /status` | the run under way, the last run and the last daily run (when, written, errors, warnings), whether the key file and the Gemini key are set (never their values or paths), the schedule and the series |
| `POST /fetch-now` | `202` when a daily run started, `409` while a run is under way |
| `GET /last` | the last run's time and outcome, or `null` |
| `GET /google/status` | the Google Calendar writer: on, or off and why (the variables missing, by name), the series and the WEC class, the schedule, the write under way, the last write and the last error, the calendars it made; never a secret |
| `POST /google/write-now` | `202` when a write started, `409` while one is under way, `503` with `{ started: false, why }` while it is off |

A leased service's routes answer only on the machine holding the lease. The page's This PC view reads them as the sync panel (the last fetch, the last daily run, the schedule, the errors and the warnings, **Fetch now**); on a PC without the lease it says where the sync runs. A warning is a result row its source names no driver for, in any series' results (RW.SYNC.F2-RESULT-NO-NAME, RW.SYNC.NO-NAME-PARSERS): it is kept as "Unknown driver" while it has a position or a car number, else left out. A standings row with no driver or team name is kept as "Unknown driver" or "Unknown team" while it has points, else left out. The rest of the series is written either way, and a row said once is listed once per run. A race summary never names an "Unknown driver" as a winner: the line is left out, and a notification with the winners shown then only says the results are in (with the winners hidden, the default, it names nobody).

**The tray (RW.TRAY.FETCH-NOW).** On the PC that runs the sync, the app's tray menu has **Fetch now** (the same run as the This PC button, greyed while a run is under way) and below it the last fetch on a greyed line; a balloon says how the run ended (the documents written, the errors to read on This PC, or why it failed), and the icon's tooltip shows a run under way. The menu is desktop-kit's tray (its README, "A service's own entries on the tray menu"), from the desktop-kit that runs the service; desktop-kit 0.1.0, vendored here, has no tray, and with it the menu stays as it was. The tray shows the app once it is named on the PC, with the app id from `chrome://apps`, in desktop-kit's folder:

```powershell
node bin/desktop-kit-service.mjs tray app rawe-ceek <chrome app id> --name "Rawe Ceek" --icon <this repository>\public\favicon.ico
```

`--icon` gives the tray the app's own icon (`public/favicon.ico`, the same drawing as the Chrome app); without it desktop-kit draws a tile with the name's first letter. Run the line again on a PC that has the tray without `--icon`.

**The tray's Exit, and the way back (PWA.SERVICE.EXIT.RW).** The tray menu of every app named on the PC ends with **Exit** (desktop-kit's README, "Exit (DK.TRAY.EXIT)"): it removes the icon, stops the app's timed jobs and services (`rawe-ceek-daily` among them) and closes its windows, so the app is really closed, not just in the tray. By that README an app comes back from Exit only when a window of it opens **and its page's event stream connects** (`GET /tray/rawe-ceek/events`). The page does that in `src/lib/trayService.ts` (`startTrayService`, from `pwa-kit/service`'s `connectService`, app `rawe-ceek`, the service's key and the app id): `useTrayService(thisPcShown())` in `src/App.tsx` opens the link once while a window of the app is open on a PC, and closes it when the page goes. A phone or a tablet opens none. There is no `onAction`: pwa-kit 0.8.0's link closes the window on the tray's Exit itself (Chrome allows that only for a window that has not moved around; desktop-kit's own close does the rest). The icon's number is 0, as the app keeps no count of unseen things. Where the service does not run, the link is silent and tries again with a backoff. **The app returns from an Exit only after the deployed page has this link:** until the next deploy, an Exit of `rawe-ceek` on a PC leaves its icon and its daily job off there (`node bin/desktop-kit-service.mjs tray status` lists it as exited). `test/trayService.test.ts` checks the link against a fake service.

### Your Google Calendar (RW.CAL-SYNC.GOOGLE-API)

Beside the iCalendar feed, which stays as it is, the sync can write the sessions straight into your own Google Calendar through the Google Calendar API (`service/sync/google.mjs`):

- **Where:** one calendar of the app's own per series ("Rawe Ceek: Formula 1" and so on), made on the first run, never the primary calendar. The one scope, `calendar.app.created`, reaches only calendars the app made. Their ids are kept at `meta/googleCalendar` in Firestore (not secrets), so a lease that moves finds them.
- **When:** after each sync on the PC holding the lease, and every 15 minutes; **Write now** in the app starts one. At most 250 writes a run; a first run's rest follows in the next ones.
- **Kept in step:** each event's id is the feed's stable UID (in base32hex), so a rerun finds it: a moved session patches the same event, a session gone from a season that was read cancels it, nothing is written twice. The content is the feed's: UTC times, the track time in words, never a result.
- **Secrets:** `RAWE_CEEK_GOOGLE_CLIENT_ID`, `RAWE_CEEK_GOOGLE_CLIENT_SECRET` and `RAWE_CEEK_GOOGLE_REFRESH_TOKEN`, user environment variables on that PC, read at each run; optional `RAWE_CEEK_GOOGLE_SERIES` (such as `f1,wec`) and `RAWE_CEEK_GOOGLE_WEC_CLASS` (`hypercar` or `lmgt3`). Without the three the writer is off, says which are missing, and the sync runs as before; a failed write never fails the sync.
- **The consent, once:** `npm run google-consent` (`scripts/google-consent.mjs`), the loopback flow with PKCE in your normal browser; it prints the refresh token once and writes it nowhere.
- **In the app:** the series menu, **Your calendar**, **Google Calendar**: "Google Calendar: on" or "off (why)", the last write, the last error, **Write now** (`src/components/cal/GoogleCal.tsx`; the same page in the installed app and in Chrome).

[docs/GOOGLE-CALENDAR-SETUP.md](docs/GOOGLE-CALENDAR-SETUP.md) (and its HTML copy, with check boxes) is the setup, step by step, with why the Google Cloud project is in Personal mode (no 7-day expiry, no unverified-app page).

## Your settings: export and import (RW.BACKUP)

The About page's **Your settings** saves the user's own settings as one JSON file, and reads one back: this device's choices (the series shown, the WEC class, Hide winners, the view, the menu, the theme, the calendar app) and, while signed in, the notification settings. The file (`rawe-ceek-settings-<day>.json`) is `{ "format": "rawe-ceek-settings", "version": 1, "exportedAt", "device": { "prefs", "calApp" }, "notifications"? }`: settings only, never a key, token, push subscription or credential. Import shows what it would change and applies it on Apply; a file of another format, a newer version, an unknown key or a value the app cannot use is refused whole, with the reason (`src/lib/backup.ts`). The notification settings' **Name the winners** (`resultNames`) came after the format was set: a version 1 file may leave it out, and is then read with it off, which the list of changes shows. On a PC Chrome asks where to save; a phone downloads the file.

## The calendar feed is private (RW.CAL-SYNC.FEED-PRIVATE)

**The feed is private by the user's decision** (12 Dec 2026: "I recommend keeping the feed private, behind a secret link. - ok"; `docs/DECISIONS.md`, D-RAWECE-0004). The subscribed calendar (RW.CAL-SYNC, `lib/cal/route.ts`) republishes the race schedule, and the sources' terms limit redistribution (the note in `firestore.rules`), so the feed is the owner's own copy for the owner's own calendar, not a public page.

- **The link:** `https://<the site>/api/cal/<secret>/<series>.ics` and `/api/cal/<secret>/all.ics?series=f1,wec&wec=lmgt3`. The old public links (`/api/cal/f1.ics`) no longer answer: add the calendar again.
- **The answer:** without the secret, with a wrong one, with a secret that is too short, or with no secret set on the server, the answer is `404` (never `401`, so the feed's existence is not told), the same bytes as any `/api` route that does not exist, and never cached. The secret is compared in constant time (both sides are hashed with SHA-256, then `crypto.timingSafeEqual`).
- **The cache:** the right secret gets `Cache-Control: private, max-age=900` (no shared cache or CDN keeps it, and the secret in the path makes every URL its own cache key), `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex, nofollow`. A wrong secret gets `no-store`, so a `404` is never kept for the right link.
- **Making the secret:** at least 32 characters of `A-Z a-z 0-9 - _` (128 bits or more). It is set only as the environment variable `RAWE_FEED_SECRET`: in Vercel's Environment Variables (Production and Preview) and in the local `.env` for `npm run dev`. Never in a file of the repository, never a `VITE_` variable (it would be baked into the public page), never in an OS key store.

  ```powershell
  node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
  ```

- **On each device:** under **Your calendar** the buttons stay off until the secret is pasted once on that device. It is kept in that device's own storage (the same in the desktop app and in the Chrome app), builds the link there, and is never sent to the site's server, never part of **Your settings**'s export and never in the page's code. The calendar app you then choose (Google, Apple, Outlook) necessarily sees the link, and so does Vercel's request log: treat the secret as a password for the schedule, not for anything else.
- **Rotation:** set the new value of `RAWE_FEED_SECRET` in Vercel (and in `.env`), redeploy, paste the new secret on each device (**Forget** the old one first), add the calendar again, and remove the old subscription from the calendar app. The old link answers `404` from the redeploy on.
- **Not needed for writing into a calendar directly:** RW.CAL-SYNC.GOOGLE-API writes into the user's own Google calendar and needs no public or private feed.

## The icon (RW.ICON.MAKE)

The icon is the calendar on `#1f2a24`, drawn once as vector: `public/icon.svg` (rounded), `public/icon-maskable.svg` (full bleed, the motif inside the safe zone) and `public/icon-series.svg` (the Series shortcut). The user's pick on 17 Dec 2026 was to keep this drawing, so nothing redraws it. Windows, Android and the iPhone need PNGs, so `npm run icons` (`scripts/icons.mjs`, with `@resvg/resvg-js`) renders them into `public/`: `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` (180 x 180, no alpha channel), `favicon-32.png`, `favicon.ico` (16, 32 and 48 px) and `icon-series-96.png`. Run it after a change to an SVG and commit the PNGs: Vercel serves `public/` as it is. `pwa.config.ts` lists them in the manifest (the PNGs, then the SVG), `index.html` links the ICO, the SVG and the touch icon, and `vercel.json` lets each icon path through ahead of the rewrite that answers `index.html` for every other path. In a build pwa-kit also serves every icon under a name that carries its content (`/app-icons/icon-192.<hash>.png`, PWAKIT.ICONS.HASHED): the manifest and the page's links point at those, an installed Chrome app that stored the old picture under the old name sees a new picture as a new address, and `vercel.json` lets `/app-icons/` through ahead of the rewrite that answers `index.html` and serves it as immutable. The notification's icon (`src/sw.ts`) names the plain `/icon-192.png`, so `vite.config.ts` keeps that one's plain copy in the precache (`keepPlainIcons`). The installed Chrome app takes its icon from the manifest, so after a deploy, uninstall the app and install it again (or refresh the shortcut) to see a new icon; the tray (desktop-kit's service, outside this repository) is given `public/favicon.ico` with `--icon` (see The sync). There is no Electron shell, `.desktop` file or other `.ico` in this repository. `test/icons.test.ts` checks the files, the manifest, the links and the rewrites.

## The font (RW.FONT.F1-LIKE.APPLY)

**The app is set in Titillium Web, in every view and on every page, times, dates and tables included** (the user's pick A on RW.FONT.F1-LIKE.CHOICES, 23 Dec 2026: "the same font everywhere", headlines "wide (expanded)"; `docs/DECISIONS.md`, D-RAWECE-0008; the research is `docs/research/RW.FONT.F1-LIKE.html`). The official Formula 1 typeface and the FIA's own fonts cannot be used (their licences forbid it); Titillium Web is the open font Formula 1 itself names, and it keeps the unofficial look this app wants.

- **Files:** `public/fonts/titillium-web/`, the four weights the app uses (400 text, 600 labels, 700 bold, 900 race names) as woff2, each in a Latin and a Latin Extended subset (8 files, about 72 KB; the Latin Extended ones are fetched only when a name needs the Hungarian ő and ű, Czech, Polish or Turkish letters), and `OFL.txt`, the SIL Open Font License 1.1 with the copyright. They are the Fontsource copies of the Google Fonts files (`@fontsource/titillium-web` 5.3.1), taken once and kept here: **nothing is loaded from an outside site**, so the app looks the same offline.
- **Rules:** `src/fonts.css` (`@font-face`, `font-display: swap`, the unicode ranges), imported first in `src/main.tsx`. `src/calendar.css` has one stack, `--sans: "Titillium Web", "Segoe UI", system-ui, sans-serif` (the old Segoe UI stays behind it as the fallback); the monospace and `--mono` are gone. The figures are tabular (`font-variant-numeric: tabular-nums`, which Titillium's digits are by default) so the times and the result tables line up.
- **Wide names:** Titillium Web has no width axis, so the race and place names are its heaviest weight (900) with open tracking (`.07em` on the weekend card, the list banner and the day sheet, `.05em` on a day card), as choice A showed them.
- **Offline:** the service worker precaches the font folder with the rest of `public/` (the production build lists the 8 files and the licence); with the network cut, the About page still shows in Titillium Web.
- **Credit:** the About page names the font, its licence and its copyright, and says it gives no right to any Formula 1 or FIA mark.
- **Checked:** `test/font.test.ts` (the files, the rules, the stack, the credit) and, in a real browser, `docs/screens/font-shots.mjs` (`node docs/screens/font-shots.mjs dev|prod [the folder of playwright-core]`): every view at phone, tablet portrait and landscape, and PC widths, the accented names, Chrome against Edge at 1400 x 900, and the offline About page; the results and screens are in `docs/screens/RW.FONT.F1-LIKE.APPLY/`.

## The kits

`desktop-kit` and `pwa-kit` are in `vendor/` as tarballs, pinned by `file:vendor/...` in `package.json`, because Vercel clones only this repository. **This is temporary:** once the kits have release tags (DK.RELEASE), `package.json` pins the tags instead, and `vendor/` and `scripts/kits-refresh.mjs` go. Until then, a newer kit is taken in by:

```powershell
npm run kits:refresh
npm install
```

`npm run pwa-kit:refresh` does the same for pwa-kit alone (`kits:refresh --only pwa-kit`), leaving desktop-kit's tarball as it is. It builds and packs the sibling checkouts `..\desktop-kit` and `..\pwa-kit` (`--desktop-kit <dir>`, `--pwa-kit <dir>` or `DESKTOP_KIT_DIR`, `PWA_KIT_DIR` for others). Commit `vendor/`, `package.json` and `package-lock.json` together. Today's tarballs are desktop-kit 0.1.0 from its `item/APPS.TEMPLATE` and pwa-kit 0.8.0 from its master (PWA.SERVICE.EXIT.RW: `pwa-kit/service`, whose link closes the window on the tray's Exit, and the content-named icons came with it).

### The overrides

`package.json`'s `overrides` lift two packages past their parents' pins, for high and critical advisories (RW.MERGE-CHAIN1):

- `@grpc/grpc-js` `~1.13.6`: Firestore (`@firebase/firestore`, under `firebase` 12 and 13 alike) pins `~1.9.0`, whose last release, 1.9.16, has GHSA-m9gg-hp2v-232j and GHSA-f596-whhp-79r4. The app reads Firestore in the browser, which does not load grpc-js; only Firestore's Node build does. Drop the override once a `firebase` release pins a fixed grpc-js.
- `tinypool` `~2.1.2`: vitest 3 asks for `^1.1.1`, and every 1.x has GHSA-5gmw-xhrv-c9v3 and GHSA-85c8-ppgw-ccpr. tinypool 2 is a major step under vitest 3.2.7: its whole suite (11 files, 198 tests) passed on tinypool 2.1.2 after `npm ci` when the override went in; if `npm test` ever hangs or fails in the worker pool, look here first. Drop it when vitest moves to a major whose own pin is fixed.

`websocket-driver` (under `firebase`'s Realtime Database client, through `faye-websocket`) needs no override: `faye-websocket` takes any `>=0.5.1`, so `npm update websocket-driver` brought it to 0.8.3. What `npm audit` still shows is moderate and dev only: `@vitest/mocker` (GHSA-82fw-gwwq-j7x9, GHSA-qxg6-89mg-rqv8), fixed only in vitest 5, a major step left for later.

## The first setup, once (your steps)

Nothing below is done by the code: you create the projects and set the variables. For the live site they are done (17 Dec 2026): the Vercel project is `rawe-ceek`, the Firebase project `rawe-ceek-8e9f3`; the steps stay here for a second install.

### 1. The Firebase project

1. In the Firebase console (https://console.firebase.google.com), add a project for Rawe Ceek, **with your personal Google account** (an organisation's policy can block the service account key of step 4).
2. **Authentication** > Sign-in method: switch on **Google**.
3. **Firestore Database**: create the database (a region near you; production mode). For a named database rather than `(default)`, put its id in `VITE_FIREBASE_DATABASE_ID`.
4. **Project settings** > Your apps: add a **web app**. Its config goes into `.env` (copy `.env.example`) as the `VITE_FIREBASE_*` values. That config is public by design: the rules guard the data.
5. Sign in once with Google (`npm run dev`, the Series page). **Authentication** > Users then shows your **uid**.
6. **Firestore** > Rules: paste `firestore.rules`, replace `OWNER_UID_PLACEHOLDER` with your uid in the console's copy only, and publish.

### 2. The Vercel project

1. In Vercel, **Add New** > Project, and import this repository (GitHub, `origin`). The framework is Vite; `vercel.json` sends `/api/*` to `api/index.ts` and every other path to the page.
2. **Settings** > Environment Variables: the same `VITE_FIREBASE_*` values as in `.env`, and each server key the app adds (`EXAMPLE_API_KEY` is the template's example; RW.NOTIFY replaces it) for Production and Preview. A server key is read at run time by `lib/api.ts`: it is never a `VITE_` variable, never in `src/` and never in the page. The calendar feed's secret `RAWE_FEED_SECRET` is one of them (see "The calendar feed is private"); without it the feed answers 404.
3. Deploy. The site's address is the app's address from now on: `https://raweceek.gykovacszoltan.hu` (the domain added in the project's Settings > Domains), and `https://rawe-ceek.vercel.app`, which Vercel keeps answering.

**What calls the notification sender: SmakMal's one schedule** (RW.SCHEDULE.VERCEL-LIMIT, the user's pick of 12 Dec 2026: "one schedule calling both apps"). The sender is `POST /api/notify/run` with `Authorization: Bearer <CRON_SECRET>` (`lib/notify/route.ts`), and this app's `vercel.json` declares **no schedule** (a spec in `test/notify.test.ts` keeps it so). Why: Vercel gives a team 5,000 scheduled runs a billing period, scheduled and manual runs both count, and it skips every run past the cap ([Schedules limits](https://vercel.com/docs/schedules/limits), page updated 2026-12-16, read 2026-12-18). A 15-minute schedule is 96 runs a day: 2,976 in a 31-day period (2,880 in 30 days, 2,688 in 28). Rawe Ceek's and SmakMal's together are 5,952 on one team, so notifications would stop about the 26th of a 31-day period. SmakMal's one schedule runs its own reminders and then calls this route, so the pair costs **2,976 runs a period, 60 % of the cap**, with 2,024 left for manual runs.

- Set it in **SmakMal's** Vercel project (Settings > Environment Variables, Production), then redeploy SmakMal: `RAWE_CEEK_URL` (this site's https address, such as `https://rawe-ceek.vercel.app`, no path) and `RAWE_CEEK_CRON_SECRET` (the same value as `CRON_SECRET` here, at least 16 random characters). Neither value is written in either repository.
- The times are kept: the schedule still runs every 15 minutes, so the Monday 09:00 week and the reminders a day and an hour before a session come as before, as does the result message (on Hobby each call starts up to 15 minutes after its slot). Each message is sent once, as the sender records what went.
- Until SmakMal's two variables are set and it is redeployed, no notification of this app goes out, since this app no longer calls itself: SmakMal's answer names what is missing (`RAWE_CEEK_URL` or `RAWE_CEEK_CRON_SECRET`) in its run log.
- Neither repository records which Vercel team a project is on (the `.vercel` folder is git-ignored). Look at **Settings** > **General** of each project in Vercel: on two teams the caps are separate, but the one schedule costs nothing extra there either.

### 3. Google sign-in: the authorized domains and the OAuth client

Firebase **Authentication** > Settings > **Authorized domains**: add the Vercel site's domain. `localhost` is there already; add `127.0.0.1` for `npm run dev`. Firebase's Google sign-in makes its own OAuth client, so the page needs none of your own. (A Google OAuth client, "desktop app" type, is needed only if a later item adds a sign-in on the PC itself; its file, `oauth-client.json`, is git-ignored.)

### 4. The writer's service account (the PC)

The desktop service writes the race data as a service account, never with a kept sign-in (no DPAPI, no Electron safeStorage, no Windows Credential Manager, no key store):

1. Google Cloud console, project of step 1: **IAM** > Service accounts > create `rawe-ceek-writer` with the one role **Cloud Datastore User** (`roles/datastore.user`).
2. Create a JSON key for it and save the file under your profile, **outside every repository** (the name must not end up in git: `*-key.json` and `*service-account*.json` are ignored).
3. Set the path, once, as a user environment variable on the PC that runs the service:

   ```powershell
   [Environment]::SetEnvironmentVariable('RAWE_CEEK_FIREBASE_KEY_FILE', '<the full path of the key file>', 'User')
   ```

   Only the path is in the variable. The service refuses to write while it is missing and never logs the key. Restart the service afterwards.

4. Only if the Firestore database is not the project's `(default)` one, name it the same way:

   ```powershell
   [Environment]::SetEnvironmentVariable('RAWE_CEEK_FIRESTORE_DATABASE', '<the database id>', 'User')
   ```

### 5. The first install

Open the Vercel site in Chrome on the PC and choose **Install** (the button on This PC or on About, or the install icon in the address bar). On an Android phone, Chrome's menu > **Add to home screen**. From then on the app updates itself: a new deployment shows the update line, and **Reload** takes it.

### 6. The local service, on each PC

desktop-kit's README, "The local service", sets the service itself up once per machine. Then, in the desktop-kit folder of that machine:

```powershell
node bin/desktop-kit-service.mjs services add C:\git_personal\rawe_ceek\service\rawe-ceek-daily.mjs
node bin/desktop-kit-service.mjs services add C:\git_personal\rawe_ceek\service\rawe-ceek-local.mjs
node bin/desktop-kit-service.mjs origins add https://raweceek.gykovacszoltan.hu
node bin/desktop-kit-service.mjs origins add https://rawe-ceek.vercel.app
node bin/desktop-kit-service.mjs services on rawe-ceek-daily
node bin/desktop-kit-service.mjs services on rawe-ceek-local
```

The folder is where this repository is on that machine. Pages on `http://127.0.0.1:47341` need no `origins add`.

- **The data sync** (`rawe-ceek-daily`) is leased: it runs only on the machine holding the app's lease, however many PCs have it on (desktop-kit's README, "The shared lease"). `node bin/desktop-kit-service.mjs lease` shows the setting. It writes with `RAWE_CEEK_FIREBASE_KEY_FILE` (step 4); "The sync" above says what it does and when.
- **The local service** (`rawe-ceek-local`) answers on its own PC only. Its key comes from an environment variable you set once on that PC, never from a key store or a file:

  ```powershell
  [Environment]::SetEnvironmentVariable('RAWE_CEEK_LOCAL_KEY', '<the key>', 'User')
  ```

  The name is `KEY_VARIABLE` in the module. Restart the service (`stop`, then `start`) so it sees the new variable.

### 7. Optional: the sessions in your Google Calendar

On the PC holding the sync's lease, follow [docs/GOOGLE-CALENDAR-SETUP.md](docs/GOOGLE-CALENDAR-SETUP.md): a Google Cloud project in Personal mode with a Desktop app client, the Calendar API on, two user variables, `npm run google-consent` once, the third variable, a restart of the service. Skipped, the writer stays off and the app says so.

## The rules this app keeps

- Secrets are read at run time from the environment: `.env` here (never committed), Vercel's settings on the site, an environment variable on the PC for the local service and the writer's key path.
- No DPAPI, no Electron safeStorage, no Windows Credential Manager, no OS key store, anywhere. The template does not wire desktop-kit/google-signin's kept session; nothing here uses it.
- Links to other sites open in a Chrome tab (`src/components/ExternalLink.tsx`), never inside the app window.
- The navigation (`src/lib/nav.ts`, pwa-kit/nav) is a bar under 600 px, a rail from 600 and the expanded rail from 1200; every quick action in `pwa.config.ts` is one of its routes (the tests check it).
- The hamburger menu (`src/components/cal/SeriesMenu.tsx`) is on every page, not only the calendar (`src/components/PageFrame.tsx` puts it round Series settings, This PC and About): its Pages section at the top lists Calendar, Series settings and About (and This PC on a PC), marks the current page and, as a drawer on a phone or tablet, closes when a page is tapped; the series switches and the theme follow it. The foot bar, the rail and the top bar still show the same places, so they duplicate the Pages section.
- This PC is hidden completely on a phone or a tablet (`src/lib/device.ts`): not in the bar, the rail, the menu or any text, and `/pc` there opens the calendar. The device decides, not the window's width: `navigator.userAgentData.mobile`, an iPhone, iPad or Android user agent (also an iPad that says Mac but has touch), or, where the user agent names no operating system, a coarse pointer with no hover; a Windows, ChromeOS or Mac user agent is a PC even with a touch screen. A PC keeps This PC at any window width, and so does the desktop app.
- The font is Titillium Web, self-hosted (`public/fonts/titillium-web/`), never loaded from an outside site; no monospace anywhere, the figures tabular; the About page keeps its credit (The font, above).
- No AI on Formula 1 group content (decision D3): the texts are templated.
