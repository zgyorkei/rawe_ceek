# RW.CAL-SYNC: each series in the user's own calendar, in one click, kept in step

The user, 2026-11-26, on RW.DESIGN (verbatim): "user should be able to sync each series to their own calendar with a
single click" and "race times might change later, so a steady sync must be held". Written 11 Dec 2026.

## 1. The way chosen

A subscribed iCalendar feed (RFC 5545) per series, and one for all the series the user shows, served by `api/` on
Vercel from the season documents in Firestore:

- `GET /api/cal/f1.ics` (also `f2`, `f3`, `f1academy`, `wec`, `fe`), and `GET /api/cal/all.ics?series=f1,wec&wec=lmgt3`
  for the series shown in the rail. `wec=lmgt3` follows the rail's WEC class switch (Hypercar by default).
- One click: the calendar button beside each series in the rail, and "Add my series" under the rows. The button opens
  the calendar app picked once per device under the rows (Google Calendar by default; Apple Calendar on an iPhone, iPad
  or Mac):
  - Google Calendar: `https://calendar.google.com/calendar/render?cid=<webcal URL, encoded>`, Google's add-by-URL page
    (the form in [Simon Willison's TIL](https://til.simonwillison.net/ics/google-calendar-ics-subscribe-link): "The
    format is `https://www.google.com/calendar/render?cid=webcal://` followed by your URL"; he notes it works only for a
    feed served over HTTPS, which Vercel does). Encoded here, because the all-series URL carries `&`.
  - Apple Calendar and the Outlook app: a `webcal://` link, which the device hands to its calendar app.
  - Outlook.com: `https://outlook.live.com/calendar/0/addfromweb?url=...&name=...`, Outlook on the web's "Subscribe from
    web" page. UNVERIFIED: this deep link is the form add-to-calendar tools use; no Microsoft page found for this item
    names it. The webcal choice works for Outlook.com too, through the Outlook app.
- Google's and Outlook.com's pages open in a Chrome tab (the app's ExternalLink); a webcal link stays in the window and
  hands over to the app.

Nothing runs in the desktop service: the feeds are built where the data already is (Firestore, read by `api/` with the
service account that RW.NOTIFY uses), so no new process and no new key.

## 2. How often the calendar apps fetch a subscribed calendar

| App | What the sources say | Status |
|---|---|---|
| Google Calendar | Google does not publish it. "Google Calendar polls for updates to the feed less than once every 24 hours ... this isn't documented anywhere" ([Simon Willison, 2022](https://til.simonwillison.net/ics/google-calendar-ics-subscribe-link)); "approximately every 8-9 hours" ([AddEvent help, updated 14 Apr 2026](https://help.addevent.com/docs/subscription-calendar-update-frequency)); "approximately every 12 to 24 hours ... The exact timing isn't published" ([Carly blog, 9 Mar 2026](https://usecarly.com/blog/google-calendar-ics-refresh-rate/)). No manual refresh. No source shows Google reading `REFRESH-INTERVAL` or `X-PUBLISHED-TTL`. | VERIFIED quotes; the interval itself is not documented by Google |
| Outlook.com, Outlook on the web | Microsoft: "This update can take more than 24 hours, although updates should happen approximately every 3 hours" (personal account) and "approximately every 6 hours" (Outlook on the web) ([Microsoft support](https://support.microsoft.com/en-us/office/import-or-subscribe-to-a-calendar-in-outlook-com-or-outlook-on-the-web-cff1429c-5af6-41ec-a5b4-74f2c278e98c)); AddEvent: "Outlook.com: Syncs every 3 hours". | VERIFIED |
| Outlook desktop app | AddEvent: "Syncs when the app opens and then every 1-3 hours". Classic Outlook's Internet Calendar subscription has an "Update limit" that follows the publisher's recommendation (`X-PUBLISHED-TTL`). | first VERIFIED; the update limit is UNVERIFIED (from memory, not re-read) |
| Apple Calendar (Mac) | A per-calendar choice: "Control-click the calendar's name, then choose Get Info. Click the Auto-refresh pop-up menu, then choose an option" ([Apple help, OS X 10.11](https://help.apple.com/calendar/mac/10.11/en.lproj/icl1024.html)); the page does not list the options (every 5 minutes to every week, from memory). AddEvent: "Syncs when the app/program opens and then every 1-3 hours". | VERIFIED quote; the option list UNVERIFIED |
| Apple Calendar (iPhone, iPad) | A calendar subscribed on the device follows Settings, Calendar, Accounts, Fetch New Data (community answers, such as [Apple Community, iOS 14.3](https://discussions.apple.com/thread/252298000)); users report changes arriving only with the app open. | community reports, UNVERIFIED by Apple |

The feed asks for hourly (`REFRESH-INTERVAL;VALUE=DURATION:PT1H` and `X-PUBLISHED-TTL:PT1H`): Apple and the Outlook app
can follow it; Google keeps its own pace.

**Is it fast enough for a late time change?** For a change days ahead, yes, in every app. For a change on the day,
no for Google Calendar (8 to 24 hours) and not reliably for Outlook.com (3 to 6 hours, sometimes more than 24); Apple
Calendar on a Mac set to a short auto-refresh is fine. The app says so under the buttons, per app, and adds that the
calendar in the app and its notifications (RW.NOTIFY: the hour-before reminder is planned from the time as it is then)
always have the latest time.

## 3. A faster route: route 1 is built (RW.CAL-SYNC.GOOGLE-API)

1. **Write the events into the user's Google Calendar** through the Google Calendar API: the PC's sync (or the
   15-minute schedule of RW.NOTIFY) patches the same event when a time moves, and Google shows it within a minute on
   every device. Cost: an OAuth client and a one-time consent; the refresh token is a secret the user keeps in an
   environment variable. A consent screen left in "Testing" gives refresh tokens that expire after 7 days.
   Microsoft Graph does the same for Outlook.

   **Built** (the user, 12 Dec 2026, verbatim: "raweceek proposal: Write the events into the user's Google Calendar
   through the Google Calendar API - okay"): `service/sync/google.mjs`, after each sync and every 15 minutes, in a
   calendar of the app's own per series, with the narrower scope `calendar.app.created` ("Make secondary Google
   calendars, and see, create, change, and delete events on them",
   [Choose Google Calendar API scopes](https://developers.google.com/workspace/calendar/api/auth), updated 3 Sep 2026)
   instead of `calendar.events`. The 7 days, now read from Google's pages: an External project in Testing "is issued a
   refresh token expiring in 7 days"
   ([Using OAuth 2.0 to Access Google APIs](https://developers.google.com/identity/protocols/oauth2#expiration),
   updated 19 Nov 2026). The way round it is the **Personal** user type: "Personal mode apps do not require OAuth app
   verification, are not subject to the OAuth user cap or 7-day test user token expiration, and do not display the
   unverified app screen" ([Manage App Audience](https://support.google.com/cloud/answer/15549945)); the fallback is
   External in production, unverified. The setup: [docs/GOOGLE-CALENDAR-SETUP.md](../GOOGLE-CALENDAR-SETUP.md).
   Outlook through Microsoft Graph is not built: a possible follow-up.
2. **A copy in the user's own Google account**: an Apps Script project such as GAS-ICS-Sync (named by
   [Simon Willison](https://simonwillison.net/2022/Jul/30/gas-ics-sync/)) fetches the feed every few minutes and writes it
   into a normal calendar. No key in this app; the script runs under his own account. Not built.

## 4. The feed

- One event per session, `UID:<series>-<season>-<session id>@rawe-ceek`. The UID never holds the time, so a moved
  session is the same event at a new time, never a second one.
- `SEQUENCE` is a stable hash of the event's own lines (its time, name, place, description, status and link), so it
  changes only when that event changes, never when another round of the season does. It is a hash, not a counter: it
  tells a calendar "this event changed", and does not only rise. `LAST-MODIFIED` comes from the season's last write by
  the PC's sync (`round.source.fetchedAt`; the sync writes a season only when its content changes), so it follows the
  season, not the one event. `DTSTAMP` is the moment the feed was made (RFC 5545 3.8.7.2, for a calendar with a METHOD).
- A session whose date cannot be read (a `startUtc` or `localDate` that is no date) is left out of the feed and logged
  with its series, season, round and session; the other sessions are served. Only when every session of the feed is
  left out for that reason is it an error (503), as an empty feed would look like a deleted calendar.
- Times in UTC (`DTSTART:20261206T130000Z`), so every calendar shows its owner's zone; the track's own time and zone are
  in the description ("Track time: Sun 6 Dec, 17:00 (Asia/Dubai)"). The end is the source's end, or a length by kind
  (a WEC race from its name: "8 Hours of Bahrain").
- A time "to be confirmed" is `STATUS:TENTATIVE`; a day with no time yet is a whole-day event, tentative; a cancelled
  session stays in the feed as `STATUS:CANCELLED`, so the apps mark or drop it.
- **No result, ever**: the builder is never handed a result document, and the specs check every feed against every
  driver name and summary in the demo data (winners are hidden by default, the user's answer to RW.DESIGN Q2).
- **Superseded by RW.CAL-SYNC.FEED-PRIVATE (the user, 12 Dec 2026): the feed is private**, on `/api/cal/<secret>/<series>.ics`
  only, and the answer is `Cache-Control: private, max-age=900` (no shared cache), not `s-maxage=900`; see the README,
  "The calendar feed is private", and docs/DECISIONS.md D-RAWECE-0004.
- A calendar app polls it, and each answer is built from Firestore reads. If a season
  cannot be read the answer is 503 with `Retry-After`, never a shorter feed: an app would delete what a short feed
  leaves out, and on an error it keeps its copy.
- No sign-in: a calendar app cannot sign in, so the secret in the link is the only gate (RW.CAL-SYNC.FEED-PRIVATE). The
  feeds hold only what the public race calendars hold; they are private because the sources' terms limit redistribution.

## 5. Settings

- `FIREBASE_SERVICE_ACCOUNT` (and the optional `FIREBASE_PROJECT_ID`, `FIREBASE_DATABASE_ID`): already set for
  RW.NOTIFY; the feeds read with it. Without it a feed answers 503 naming it.
- `RAWE_FEED_SECRET`, server only, an environment variable (RW.CAL-SYNC.FEED-PRIVATE): at least 32 characters of A-Z a-z
  0-9 - _. Without it every feed answers 404.
- `PUBLIC_ORIGIN`, optional, server: the site's address for each event's link back to its day.
- `VITE_PUBLIC_ORIGIN`, optional, page: only for the page run from this PC (127.0.0.1, the dev server the desktop app
  opens by default, or a LAN address: 192.168.x, 10.x, 172.16 to 172.31), since Google cannot fetch a feed from this PC.
  The deployed site needs nothing.

## 6. Desktop app, Chrome app and phone

The same rail in every one: the PC-sized window shows the buttons at the right of each series and the panel under the
rows; the phone has them in the drawer. On the folded rail the buttons hide with the names. The desktop app opened on
the deployed site (APP_URL) works as the Chrome app does; opened on 127.0.0.1 it needs `VITE_PUBLIC_ORIGIN`, and says so
on the buttons until it is set.

## 7. Open

- The Outlook.com deep link (UNVERIFIED above) and the Google link were checked by their form only: no sign-in was made
  for this item. A click by the user settles both.
- Google's interval is not documented; the figures above are observations.
