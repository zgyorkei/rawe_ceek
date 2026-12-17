# Your race sessions in your Google Calendar: the one-time setup

Rawe Ceek, item RW.CAL-SYNC.GOOGLE-API, written 17 Dec 2026. `docs/GOOGLE-CALENDAR-SETUP.html` is the same page with check boxes. The user, 12 Dec 2026 (verbatim): "raweceek proposal: Write the events into the user's Google Calendar through the Google Calendar API - okay". Google's pages were read on 17 Dec 2026; each link gives the date the page itself shows.

## What this sets up

- **Where:** the local service on the PC that runs the data sync (`rawe-ceek-daily`, the PC holding the lease) writes each series' sessions into a calendar of its own in your Google Calendar: **Rawe Ceek: Formula 1**, **Rawe Ceek: FIA WEC** and so on. It never writes to your primary calendar or to any calendar it did not make: the one permission it asks for, `calendar.app.created`, cannot reach them (Google: "Make secondary Google calendars, and see, create, change, and delete events on them", [Choose Google Calendar API scopes](https://developers.google.com/workspace/calendar/api/auth), updated 3 Sep 2026).
- **When:** right after each sync on that PC, and every 15 minutes; **Write now** in the app starts one at once.
- **How it keeps in step:** a session that moves moves its event (the same event, changed in place); a session gone from the data cancels its event; a second run makes no duplicates. Each event carries the same stable id as the iCalendar feed's UID.
- **What goes in:** the same as the feed: the times in UTC (Google shows them in your own time zone), the track's own time in words in the description ("Track time: Sun 6 Dec, 17:00 (Asia/Dubai)"), the place. **Never a result.**
- **What stays as it was:** the iCalendar feed and the calendar buttons in the series menu. This is a second way, for you alone, on top of them.
- **Your secrets:** three user environment variables on that PC, nothing else (no file, no key store, no git, no Firestore, no log). Without them the feature is off, the app says why, and the sync goes on as before.

About 15 minutes, once. You need the PC that runs the sync, your normal browser signed in to the Google account whose calendar should get the events, and a terminal in this repository's folder.

## Why Personal mode (Google's 7-day limit)

Google issues the long-lived refresh token the writer needs. How long it lives depends on how the Google Cloud project is set up:

| Setup | How long the access lasts | What you see when you say yes | Here |
| --- | --- | --- | --- |
| **Personal** user type (one account: the one that made it) | Until you revoke it, or it goes unused for six months. "Personal mode apps do not require OAuth app verification, are not subject to the OAuth user cap or 7-day test user token expiration, and do not display the unverified app screen." | Your account, then the access request for the calendar permission, then Continue. No warning page. | **CHOSEN** |
| **External**, publishing status **In production**, not verified | Until you revoke it, or it goes unused for six months. | First "Google hasn't verified this app": choose **Advanced**, then **Go to <your app> (unsafe)**. Then the access request as above. | **FALLBACK**, only if the Personal mode page is not offered to your account |
| **External**, publishing status **Testing** | **7 days.** "Authorizations by a test user will expire seven days from the time of consent." You would run the consent every week. | As the line above. | **NO** |

Sources: [Manage App Audience](https://support.google.com/cloud/answer/15549945) (the Personal user type, the 7 days of Testing, the unverified warning In production); [Get started with the Google Auth Platform, "Quick setup for personal use (Personal mode)"](https://support.google.com/cloud/answer/15544987#personal-mode-onboarding); [Using OAuth 2.0 to Access Google APIs, "Refresh token expiration"](https://developers.google.com/identity/protocols/oauth2#expiration) (updated 19 Nov 2026: "a refresh token expiring in 7 days" for External in Testing; a token also stops when "The refresh token has not been used for six months" or the access is revoked); [Unverified apps](https://support.google.com/cloud/answer/7454865).

> **Personal mode is a one-time choice.** Google: a Personal project "cannot be switched to External (Testing or In production) or Internal, and existing External or Internal projects cannot be switched to Personal." That is fine here: the app is for you alone. Only the Google account that made the project can say yes; any other gets the error `client_user_mismatch`. So make it while signed in as the account whose calendar should get the events.

## Before you start

- [ ] The local service runs on this PC with `rawe-ceek-daily` on, and this PC holds the lease (README, step 6). The app's Google Calendar part (step 7) tells you if another PC holds it: then do steps 2 to 6 on that PC.
- [ ] Your normal browser is signed in to the Google account whose calendar should get the events.

## 1. Make the project and the client, in Personal mode

- [ ] Open Google's Personal mode onboarding page: <https://console.cloud.google.com/auth/overview/personal>. If it asks for a project, take **Create a new project**; with none yet, it makes one by itself (named `personal-mode-app` by default).
- [ ] **Application type:** **Desktop app**. A desktop client needs no redirect address: the consent command listens on `127.0.0.1` on a free port, which Google allows for a desktop client ([OAuth 2.0 for iOS & Desktop Apps](https://developers.google.com/identity/protocols/oauth2/native-app), updated 10 Dec 2026, "Loopback IP address").
- [ ] Leave **Use this client for an AI-powered agent** unticked. Tick the **Terms of Service** box. **Continue**.
- [ ] The **OAuth client created** dialog shows the **Client ID** and the **Client secret**. **Keep the dialog open and go on with step 2 now:** Google, "after you close this dialog, the full client secret will not be visible or downloadable again". Copy them from the dialog; do not take **Download JSON** (a file with the secret, which then has to be kept safe), and never put either value in this repository.

If the page warns "Some requested APIs could not be auto-enabled", finish it anyway: step 3 enables the Calendar API. If the Personal mode page is not offered to your account, see [The fallback](#the-fallback-external-in-production) at the end, then go on with step 2.

## 2. Put the client id and the secret in two user variables

- [ ] Windows search: **Edit environment variables for your account**. Under **User variables**, **New...**: the name `RAWE_CEEK_GOOGLE_CLIENT_ID`, the value the **Client ID** from the dialog. OK.
- [ ] **New...** again: the name `RAWE_CEEK_GOOGLE_CLIENT_SECRET`, the value the **Client secret**. OK, then OK to close the window. Now you may close Google's dialog.
- [ ] Open a **new** terminal (a terminal that was open before keeps the old variables; if a new tab does not see them, close the terminal app and start it again). This prints `True` twice, never the values:

  ```powershell
  [bool]$env:RAWE_CEEK_GOOGLE_CLIENT_ID; [bool]$env:RAWE_CEEK_GOOGLE_CLIENT_SECRET
  ```

Why the window and not a `SetEnvironmentVariable` line: a value typed into PowerShell is kept in its history file (PSReadLine), so a secret pasted there stays on disk. The window keeps it out of the history. The names are fixed in `service/sync/google.mjs`; `desktop-kit.app.json` lists them as the app's secrets.

## 3. Turn on the Google Calendar API in the project

- [ ] Open [the Calendar API's enable page](https://console.cloud.google.com/apis/enableflow;apiid=calendar-json.googleapis.com), check that the project at the top is the one from step 1, and choose **Enable**. The same by hand: Menu, **APIs & Services**, **Library**, **Google Calendar API**, **Enable** ([Enable Google Workspace APIs](https://developers.google.com/workspace/guides/enable-apis), updated 10 Dec 2026). If it already shows **Manage**, it is on.

## 4. Say yes once: the consent command

- [ ] In the new terminal, in this repository's folder:

  ```powershell
  npm run google-consent
  ```

  It listens on `127.0.0.1`, opens Google's consent page in your normal browser (as a clicked link would: no debugging port, nothing attached to the browser), and prints the address too. If the browser does not open, open the printed address yourself; `npm run google-consent -- --no-browser` only prints it. It waits 5 minutes (`-- --timeout 600` for 10).
- [ ] In the browser: choose your Google account. Then Google asks for one thing (the wording is Google's and may differ a little): "<your app> wants access to your Google Account", with a ticked box "Make secondary Google calendars, and see, create, change, and delete events on them", and **Cancel** or **Continue**. Leave the box ticked and choose **Continue**. The app's own name and logo show only for a verified app ([Get started](https://support.google.com/cloud/answer/15544987)), so Google may show the project's id or a plain name instead. In Personal mode there is no warning page before it. With [the fallback](#the-fallback-external-in-production), "Google hasn't verified this app" comes first: **Advanced**, then **Go to <your app> (unsafe)**; that is your own app.
- [ ] If the page offers access **for a limited time**, do not take it: the writer would stop when it runs out. Google calls this "time-based access" and sends an end date with the token only then ([OAuth 2.0 for iOS & Desktop Apps](https://developers.google.com/identity/protocols/oauth2/native-app), "refresh_token_expires_in"); the command says so if it happened.
- [ ] The browser says the consent is done; the terminal prints the refresh token **once**. It is written nowhere else. Go on with step 5 while it is on the screen.

## 5. Put the refresh token in the third variable

- [ ] **Edit environment variables for your account**, **User variables**, **New...**: the name `RAWE_CEEK_GOOGLE_REFRESH_TOKEN`, the value the token the terminal printed. OK, OK.
- [ ] Clear the terminal so the token leaves the screen:

  ```powershell
  cls
  ```

- [ ] Optional, the same way (plain values, not secrets):
  - `RAWE_CEEK_GOOGLE_SERIES`: the series to write, such as `f1,wec`. The ids are `f1`, `f2`, `f3`, `f1academy`, `wec`, `fe`. Unset: all six, each in its own calendar.
  - `RAWE_CEEK_GOOGLE_WEC_CLASS`: `hypercar` (unset, the same as the feed's default) or `lmgt3`, the WEC class whose sessions go in.

## 6. Restart the local service

- [ ] The service reads the variables when it starts. In a **new** terminal, in the desktop-kit folder of this PC:

  ```powershell
  node bin/desktop-kit-service.mjs stop
  ```

  ```powershell
  node bin/desktop-kit-service.mjs start
  ```

  (Signing out of Windows and in again does the same: the service starts at login.)

## 7. Check it in the app

- [ ] In Rawe Ceek, on this PC (the installed app or the page in Chrome: the same page), open the series menu. Under **Your calendar**, open **Google Calendar**. It says **Google Calendar: on**, which series go in, and every 15 minutes and after each sync.
- [ ] Choose **Write now**. The first run makes the calendars and writes up to 250 events; the rest follow in the next runs, 15 minutes apart. The line under it gives the last write (such as "Last write: 17 Dec, 21:04, 250 added, 0 moved, 0 cancelled, 6 calendars made, more in the next run, by Write now.") and the last error, if any.
- [ ] In Google Calendar, under **My calendars**: **Rawe Ceek: Formula 1** and the others, with the sessions in them. Their colour and whether they show are yours to set there.

What the Google Calendar part can say instead, and what to do:

| It says | Do |
| --- | --- |
| off (RAWE_CEEK_GOOGLE_... is not set on this PC) | Steps 2 and 5, then step 6. A variable set after the service started is not seen until it restarts. |
| It runs with the sync on <another PC> (or: on the PC that holds the lease, and none holds it yet; or: the sync is not added on this PC) | The writer runs beside the sync. Set the variables on the PC that holds the lease (`node bin/desktop-kit-service.mjs lease` shows it), or move the lease here. |
| Google refused the refresh token (invalid_grant) ... | The access was revoked, went unused for six months, or was made in Testing (7 days). Step 4 again, then step 5 (replace the value) and step 6. |
| Google refused the OAuth client (invalid_client) ... | The id or the secret is wrong, or the client was deleted (see below). Check step 2; a new client needs step 4 again. |
| A 403 naming the Google Calendar API as not used or disabled | Step 3. |
| Error 400: client_user_mismatch (in the browser, step 4) | You said yes with another account than the one that made the Personal project. Choose that account. |

## What can stop it later

- **Six months unused.** A refresh token unused for six months stops working, and Google deletes an OAuth client unused for six months (with an email 30 days before; [Manage OAuth Clients](https://support.google.com/cloud/answer/15549257)). The writer uses both every 15 minutes while the PC runs, so neither happens while you use it.
- **Running the consent many times.** Google keeps at most 100 live refresh tokens per account and client and silently retires the oldest beyond that. Run step 4 only when the app asks you to.
- **You revoke it** (below), or change the client's secret in the console (then step 2 again).

## How to turn it off

- [ ] **Pause:** delete `RAWE_CEEK_GOOGLE_REFRESH_TOKEN` (or all three variables) in the same window, then step 6. The app says off and why; the calendars stay as they were.
- [ ] **Withdraw the access:** <https://myaccount.google.com/connections>, the app, **Delete all connections** (or remove its access). The writer then reports the refused token and writes nothing.
- [ ] **Remove the events:** in Google Calendar, each **Rawe Ceek: ...** calendar, Settings, **Remove calendar**, **Delete**. While the variables are still set, the writer makes a removed calendar again at its next run, so pause it first.

## The fallback: External, In production

Only if the Personal mode page is not offered to your account. In the [Google Auth Platform](https://console.cloud.google.com/auth/overview) of a new project ([Configure the OAuth consent screen](https://developers.google.com/workspace/guides/configure-oauth-consent), updated 18 Nov 2026):

- [ ] **Get started** (or **Branding**): an app name such as Rawe Ceek, your email as the support and contact email. **Audience**: **External**.
- [ ] **Audience**, Publishing status: **Publish app**, so it says **In production**. Not Testing: its tokens last 7 days. Google offers verification for a published app; you need none for yourself, you will only see the warning described in step 4.
- [ ] **Clients**, **Create client**, **Desktop app**, any name. The dialog shows the id and the secret once: step 2 now, then steps 3 to 7.

## For reference

- The code: `service/sync/google.mjs` (the writer, the consent helpers), its hook and schedule in `service/rawe-ceek-daily.mjs`, the command `scripts/google-consent.mjs`, the app's part `src/components/cal/GoogleCal.tsx`.
- The service's routes, on the PC holding the sync: `GET http://127.0.0.1:47380/services/rawe-ceek-daily/google/status` (on or off and why, the last write, the last error; never a secret) and `POST .../google/write-now` (`202` started, `409` already running, `503` off, with why).
- The calendars' ids (not secrets: an id opens nothing) are kept in Firestore at `meta/googleCalendar`, so a lease that moves to another PC finds the same calendars.
- Not built: the same for Outlook through Microsoft Graph, a possible follow-up.
